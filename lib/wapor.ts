import { fromUrl } from "geotiff";

type RasterRecord = {
  code?: string;
  downloadUrl?: string;
  measureCaption?: string;
  measureUnit?: string;
  scale?: number;
  offset?: number;
  noDataValue?: number;
  srs?: {epsg?:string;proj4?:string};
  extent?: {wgs84?:number[]};
  updated?: string;
};

export type WaporRsmResult = {
  fraction:number|null;
  percent:number|null;
  date:string|null;
  updatedAt:string|null;
  status:"available"|"partial"|"unavailable";
  detail:string;
};

const API="https://data.apps.fao.org/gismgr/api/v2/catalog/workspaces/WAPOR-3/mapsets/L1-RSM-D/rasters";
const DATA_URL="https://storage.googleapis.com/fao-gismgr-wapor-3-data/DATA/WAPOR-3/MAPSET/L1-RSM-D/";
const cache=new Map<string,{expiresAt:number;value:WaporRsmResult}>();
const pending=new Map<string,Promise<WaporRsmResult>>();

function unavailable(detail:string):WaporRsmResult {
  return {fraction:null,percent:null,date:null,updatedAt:null,status:"unavailable",detail};
}
function parseRasterDate(code:string|undefined):string|null {
  const match=code?.match(/\.L1-RSM-D\.(\d{4})-(\d{2})-D([123])$/);
  if(!match)return null;
  const day=match[3]==="1"?"01":match[3]==="2"?"11":"21";
  return match[1]+"-"+match[2]+"-"+day;
}

async function sample(lat:number,lon:number):Promise<WaporRsmResult> {
  try {
    const response=await fetch(API,{signal:AbortSignal.timeout(9000),headers:{Accept:"application/json"},next:{revalidate:21600}});
    if(!response.ok) return unavailable("FAO WaPOR catalogue returned HTTP "+response.status+".");
    const payload=await response.json() as {response?:{items?:RasterRecord[]};items?:RasterRecord[]};
    const rasters=payload.response?.items??payload.items??[];
    const latest=rasters.filter(item=>typeof item.code==="string"&&typeof item.downloadUrl==="string")
      .sort((a,b)=>String(a.code).localeCompare(String(b.code))).at(-1);
    if(!latest?.downloadUrl||!latest.code) return unavailable("FAO WaPOR has no published L1 relative-soil-moisture raster.");
    const date=parseRasterDate(latest.code);
    const scale=latest.scale,offset=latest.offset??0;
    if(!date||latest.measureUnit!=="%"||typeof scale!=="number"||!Number.isFinite(scale)||scale<=0||!Number.isFinite(offset)) {
      return unavailable("FAO WaPOR raster metadata is incomplete or has an unexpected unit.");
    }
    const file=new URL(latest.downloadUrl);
    if(file.protocol!=="https:"||file.hostname!=="storage.googleapis.com"||!file.toString().startsWith(DATA_URL)) {
      return unavailable("FAO WaPOR returned an untrusted raster URL.");
    }
    const extent=latest.extent?.wgs84;
    if(Array.isArray(extent)&&extent.length===4&&(lon<extent[0]||lon>extent[2]||lat<extent[1]||lat>extent[3])) {
      return unavailable("The selected coordinate is outside the published WaPOR raster extent.");
    }
    const head=await fetch(file.toString(),{method:"HEAD",signal:AbortSignal.timeout(6000),cache:"no-store"});
    if(!head.ok||!head.headers.get("accept-ranges")?.toLowerCase().includes("bytes")) {
      return unavailable("The WaPOR raster server did not confirm byte-range access; the large file was not downloaded.");
    }
    const length=Number(head.headers.get("content-length")??0);
    if(!Number.isFinite(length)||length<=0||length>5_000_000_000) {
      return unavailable("The WaPOR raster size could not be safely verified.");
    }
    const signal=AbortSignal.timeout(18000);
    const tiff=await fromUrl(file.toString(),{maxRanges:4},signal);
    const image=await tiff.getImage();
    const keys=image.getGeoKeys();
    const bbox=image.getBoundingBox();
    if(keys?.GeographicTypeGeoKey!==4326||!bbox||bbox.length!==4||!(bbox[0]<=lon&&lon<bbox[2]&&bbox[1]<=lat&&lat<=bbox[3])) {
      return unavailable("The WaPOR raster is not a compatible WGS84 grid for this coordinate.");
    }
    const width=image.getWidth(),height=image.getHeight();
    if(width<1||height<1||width*height>10_000_000_000) return unavailable("The WaPOR raster dimensions failed validation.");
    const x=Math.min(width-1,Math.floor((lon-bbox[0])/(bbox[2]-bbox[0])*width));
    const y=Math.min(height-1,Math.floor((bbox[3]-lat)/(bbox[3]-bbox[1])*height));
    const values=await image.readRasters({signal,window:[x,y,x+1,y+1],samples:[0],interleave:true});
    const raw=Number(values[0]),nodata=latest.noDataValue??image.getGDALNoData();
    if(!Number.isFinite(raw)||(nodata!==null&&nodata!==undefined&&raw===nodata)) {
      return unavailable("FAO WaPOR has no valid relative-soil-moisture pixel at this coordinate.");
    }
    const fraction=raw*scale+offset;
    if(!Number.isFinite(fraction)||fraction<0||fraction>1) {
      return unavailable("The WaPOR pixel was outside its documented 0–1 relative-moisture range.");
    }
    const age=(Date.now()-Date.parse(date+"T00:00:00Z"))/86_400_000;
    const status:WaporRsmResult["status"]=age>45?"partial":"available";
    return {
      fraction,percent:fraction*100,date,updatedAt:latest.updated??null,status,
      detail:"FAO WaPOR v3 L1 relative root-zone soil moisture beta product: "+(fraction*100).toFixed(1)+"% of the modelled wilting-point-to-field-capacity interval. Global 300 m, dekadal product; raster period "+date+"; catalogue updated "+(latest.updated??"date not supplied")+". This is a modelled remote-sensing indicator, not volumetric water content or a field sensor reading."
    };
  } catch(error) {
    return unavailable(error instanceof Error?"FAO WaPOR could not be sampled: "+error.message:"FAO WaPOR could not be sampled.");
  }
}

export async function getWaporRsm(lat:number,lon:number):Promise<WaporRsmResult> {
  const key=lat.toFixed(6)+","+lon.toFixed(6);
  const existing=cache.get(key);
  if(existing&&existing.expiresAt>Date.now())return existing.value;
  const running=pending.get(key);
  if(running)return running;
  const task=sample(lat,lon);
  pending.set(key,task);
  try{
    const value=await task;
    if(cache.size>=250)cache.delete(cache.keys().next().value as string);
    cache.set(key,{expiresAt:Date.now()+(value.status==="unavailable"?10*60_000:7*86_400_000),value});
    return value;
  }finally{pending.delete(key);}
}
