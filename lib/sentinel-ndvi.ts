import { fromUrl } from "geotiff";

export type Pixel = FieldPoint & {ndvi:number};
export type SentinelNdviResult = {
  pixels?: Pixel[];
  series: Array<{date:string;ndvi:number}>;
  latestDate: string | null;
  status: "available" | "partial" | "unavailable";
  detail: string;
};

type RasterBand = {scale?:number;offset?:number;nodata?:number};
type Asset = {href?:string;"raster:bands"?:RasterBand[]};
type StacFeature = {
  id?:string;
  properties?: {
    datetime?:string;
    "eo:cloud_cover"?:number;
    "proj:epsg"?:number;
    platform?:string;
  };
  assets?:Record<string,Asset>;
};

const STAC_SEARCH="https://earth-search.aws.element84.com/v1/search";
const ALLOWED_COG_HOST="sentinel-cogs.s3.us-west-2.amazonaws.com";
const DAY=86_400_000;
const cache=new Map<string,{expiresAt:number;value:SentinelNdviResult}>();
const pending=new Map<string,Promise<SentinelNdviResult>>();

function unavailable(detail:string):SentinelNdviResult {
  return {series:[],latestDate:null,status:"unavailable",detail};
}

function safeCogUrl(value:unknown):string|null {
  if(typeof value!=="string")return null;
  try {
    const url=new URL(value);
    if(url.protocol!=="https:"||url.hostname!==ALLOWED_COG_HOST||!url.pathname.startsWith("/sentinel-s2-l2a-cogs/"))return null;
    return url.toString();
  } catch { return null; }
}

export function wgs84ToUtm(latitude:number,longitude:number,epsg:number):{x:number;y:number}|null {
  if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||latitude>84||latitude< -80||longitude< -180||longitude>180)return null;
  const northern=epsg>=32601&&epsg<=32660;
  const southern=epsg>=32701&&epsg<=32760;
  if(!northern&&!southern)return null;
  const zone=epsg%100;
  const expectedZone=Math.min(60,Math.max(1,Math.floor((longitude+180)/6)+1));
  if(zone!==expectedZone)return null;

  const a=6378137;
  const eccentricitySquared=0.0066943799901413165;
  const eccentricityPrimeSquared=eccentricitySquared/(1-eccentricitySquared);
  const k0=0.9996;
  const lat=latitude*Math.PI/180;
  const lon=longitude*Math.PI/180;
  const lonOrigin=((zone-1)*6-180+3)*Math.PI/180;
  const sinLat=Math.sin(lat),cosLat=Math.cos(lat),tanLat=Math.tan(lat);
  const n=a/Math.sqrt(1-eccentricitySquared*sinLat*sinLat);
  const t=tanLat*tanLat;
  const c=eccentricityPrimeSquared*cosLat*cosLat;
  const aa=cosLat*(lon-lonOrigin);
  const e2=eccentricitySquared,e4=e2*e2,e6=e4*e2;
  const m=a*((1-e2/4-3*e4/64-5*e6/256)*lat
    -(3*e2/8+3*e4/32+45*e6/1024)*Math.sin(2*lat)
    +(15*e4/256+45*e6/1024)*Math.sin(4*lat)
    -(35*e6/3072)*Math.sin(6*lat));
  const x=k0*n*(aa+(1-t+c)*Math.pow(aa,3)/6
    +(5-18*t+t*t+72*c-58*eccentricityPrimeSquared)*Math.pow(aa,5)/120)+500000;
  let y=k0*(m+n*tanLat*(aa*aa/2
    +(5-t+9*c+4*c*c)*Math.pow(aa,4)/24
    +(61-58*t+t*t+600*c-330*eccentricityPrimeSquared)*Math.pow(aa,6)/720));
  if(southern)y+=10_000_000;
  return Number.isFinite(x)&&Number.isFinite(y)?{x,y}:null;
}

export function calculateNdvi(red:number,nir:number):number|null {
  if(!Number.isFinite(red)||!Number.isFinite(nir)||red<0||nir<0)return null;
  const denominator=nir+red;
  if(denominator<=0.0001)return null;
  const value=(nir-red)/denominator;
  return Number.isFinite(value)&&value>=-1&&value<=1?value:null;
}

export type FieldPoint = {lat:number;lon:number};

export function stacSearchGeometry(latitude:number,longitude:number,boundary?:FieldPoint[]|null):{type:"Point";coordinates:[number,number]}|{type:"Polygon";coordinates:Array<Array<[number,number]>>}{
  if(!boundary||boundary.length<3)return {type:"Point",coordinates:[longitude,latitude]};
  const ring:Array<[number,number]>=boundary.map(point=>[point.lon,point.lat]);
  const signedArea=ring.reduce((sum,point,index)=>{
    const next=ring[(index+1)%ring.length];
    return sum+point[0]*next[1]-next[0]*point[1];
  },0)/2;
  // GeoJSON's right-hand rule: the exterior ring is counter-clockwise.
  if(signedArea<0)ring.reverse();
  ring.push([ring[0][0],ring[0][1]]);
  return {type:"Polygon",coordinates:[ring]};
}

function pointInPolygon(point:FieldPoint,polygon:FieldPoint[]):boolean {
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const xi=polygon[i].lon,yi=polygon[i].lat;
    const xj=polygon[j].lon,yj=polygon[j].lat;
    const crosses=(yi>point.lat)!==(yj>point.lat)
      &&point.lon<(xj-xi)*(point.lat-yi)/(yj-yi)+xi;
    if(crosses)inside=!inside;
  }
  return inside;
}

export function getFieldSamplePoints(
  latitude:number,
  longitude:number,
  boundary?:FieldPoint[]|null
):FieldPoint[] {
  if(!boundary||boundary.length<3)return [{lat:latitude,lon:longitude}];
  const minLat=Math.min(...boundary.map(point=>point.lat));
  const maxLat=Math.max(...boundary.map(point=>point.lat));
  const minLon=Math.min(...boundary.map(point=>point.lon));
  const maxLon=Math.max(...boundary.map(point=>point.lon));
  const fractions=[0.2,0.5,0.8];
  const candidates:FieldPoint[]=[];
  for(const latFraction of fractions){
    for(const lonFraction of fractions){
      const point={lat:minLat+(maxLat-minLat)*latFraction,lon:minLon+(maxLon-minLon)*lonFraction};
      if(pointInPolygon(point,boundary))candidates.push(point);
    }
  }
  if(!candidates.length){
    const average={lat:boundary.reduce((sum,p)=>sum+p.lat,0)/boundary.length,lon:boundary.reduce((sum,p)=>sum+p.lon,0)/boundary.length};
    if(pointInPolygon(average,boundary))return [average];
    // A thin concave field may miss the grid. Never claim a vertex is an interior point.
    for(let i=1;i<40;i++)for(let j=1;j<40;j++){
      const p={lat:minLat+(maxLat-minLat)*i/40,lon:minLon+(maxLon-minLon)*j/40};
      if(pointInPolygon(p,boundary))return [p];
    }
    return [];
  }
  if(candidates.length<=5)return candidates;
  return [0,2,4,6,8].map(index=>candidates[Math.min(candidates.length-1,Math.round(index*(candidates.length-1)/8))]);
}

async function readPixels(
  href:string,
  coordinates:Array<{x:number;y:number}>,
  scale:number,
  offset:number,
  nodata:number|null
):Promise<Array<number|null>> {
  const signal=AbortSignal.timeout(12_000);
  const tiff=await fromUrl(href,{maxRanges:4},signal);
  const image=await tiff.getImage();
  const bbox=image.getBoundingBox();
  if(!bbox||bbox.length!==4)return coordinates.map(()=>null);
  const [west,south,east,north]=bbox;
  const width=image.getWidth(),height=image.getHeight();
  if(width<1||height<1||!(west<east&&south<north))return coordinates.map(()=>null);
  const values:Array<number|null>=[];
  for(const coordinate of coordinates){
    if(!(west<=coordinate.x&&coordinate.x<east&&south<coordinate.y&&coordinate.y<=north)){
      values.push(null);continue;
    }
    const x=Math.min(width-1,Math.floor((coordinate.x-west)/(east-west)*width));
    const y=Math.min(height-1,Math.floor((north-coordinate.y)/(north-south)*height));
    const raster=await image.readRasters({signal,window:[x,y,x+1,y+1],samples:[0],interleave:true});
    const raw=Number(raster[0]);
    const missing=nodata??image.getGDALNoData();
    if(!Number.isFinite(raw)||(missing!==null&&missing!==undefined&&raw===missing)){
      values.push(null);continue;
    }
    const value=raw*scale+offset;
    values.push(Number.isFinite(value)?value:null);
  }
  return values;
}

async function sampleScene(
  feature:StacFeature,
  samplePoints:FieldPoint[]
):Promise<{date:string;ndvi:number;samples:number;pixels:Pixel[]}|null> {
  const properties=feature.properties??{};
  const date=properties.datetime;
  const epsg=properties["proj:epsg"];
  const assets=feature.assets??{};
  if(!date||!Number.isFinite(Date.parse(date))||typeof epsg!=="number")return null;
  const projected=samplePoints.map(point=>wgs84ToUtm(point.lat,point.lon,epsg));
  if(projected.some(point=>point===null))return null;
  const coordinates=projected as Array<{x:number;y:number}>;

  const red=assets.red,nir=assets.nir,scl=assets.scl;
  const redUrl=safeCogUrl(red?.href),nirUrl=safeCogUrl(nir?.href),sclUrl=safeCogUrl(scl?.href);
  if(!redUrl||!nirUrl||!sclUrl)return null;
  const redBand=red?.["raster:bands"]?.[0],nirBand=nir?.["raster:bands"]?.[0],sclBand=scl?.["raster:bands"]?.[0];
  if(!redBand||!nirBand||typeof redBand.scale!=="number"||typeof nirBand.scale!=="number"
    ||!Number.isFinite(redBand.scale)||!Number.isFinite(nirBand.scale)
    ||!Number.isFinite(redBand.offset??0)||!Number.isFinite(nirBand.offset??0))return null;

  try {
    const [redValues,nirValues,sclValues]=await Promise.all([
      readPixels(redUrl,coordinates,redBand.scale,redBand.offset??0,redBand.nodata??null),
      readPixels(nirUrl,coordinates,nirBand.scale,nirBand.offset??0,nirBand.nodata??null),
      readPixels(sclUrl,coordinates,1,0,sclBand?.nodata??0)
    ]);
    const valid:number[]=[];
    const pixels:Pixel[]=[];
    for(let index=0;index<coordinates.length;index++){
      // Sen2Cor classes 4 (vegetation) and 5 (not vegetated) are clear land.
      // Water, shadows, cloud classes, snow/ice and no-data are excluded.
      if(sclValues[index]!==4&&sclValues[index]!==5)continue;
      const redValue=redValues[index],nirValue=nirValues[index];
      if(redValue===null||nirValue===null)continue;
      const ndvi=calculateNdvi(redValue,nirValue);
      if(ndvi!==null){valid.push(ndvi);pixels.push({...samplePoints[index],ndvi:Number(ndvi.toFixed(4))});}
    }
    if(!valid.length)return null;
    valid.sort((a,b)=>a-b);
    const middle=Math.floor(valid.length/2);
    const median=valid.length%2?valid[middle]:(valid[middle-1]+valid[middle])/2;
    return {date:date.slice(0,10),ndvi:Number(median.toFixed(4)),samples:valid.length,pixels};
  } catch { return null; }
}

async function load(latitude:number,longitude:number,boundary?:FieldPoint[]|null):Promise<SentinelNdviResult> {
  const samplePoints=getFieldSamplePoints(latitude,longitude,boundary);
  if(!samplePoints.length)return unavailable("No interior sampling point could be located in this boundary.");
  try {
    const now=new Date();
    const start=new Date(now.getTime()-120*DAY);
    const response=await fetch(STAC_SEARCH,{
      method:"POST",
      headers:{"Content-Type":"application/json",Accept:"application/geo+json"},
      body:JSON.stringify({
        collections:["sentinel-2-l2a"],
        intersects:stacSearchGeometry(latitude,longitude,boundary),
        datetime:start.toISOString()+"/"+now.toISOString(),
        limit:40,
        query:{"eo:cloud_cover":{"lt":90}}
      }),
      signal:AbortSignal.timeout(12_000),
      cache:"no-store"
    });
    if(!response.ok)return unavailable("Earth Search returned HTTP "+response.status+".");
    const payload=await response.json() as {features?:StacFeature[]};
    const features=(payload.features??[])
      .filter(feature=>{
        const date=feature.properties?.datetime;
        const cloud=feature.properties?.["eo:cloud_cover"];
        return typeof date==="string"&&Date.parse(date)>=start.getTime()&&Date.parse(date)<=now.getTime()
          &&typeof cloud==="number"&&Number.isFinite(cloud)&&cloud>=0&&cloud<90
          &&Boolean(feature.assets?.red?.href&&feature.assets?.nir?.href&&feature.assets?.scl?.href);
      })
      .sort((a,b)=>Date.parse(b.properties?.datetime??"")-Date.parse(a.properties?.datetime??""))
      .slice(0,5);
    if(!features.length)return unavailable("No recent Sentinel-2 L2A scenes with red, near-infrared and scene-classification COGs were returned.");

    const sampled=await Promise.all(features.map(feature=>sampleScene(feature,samplePoints)));
    const byDate=new Map<string,{ndvi:number;samples:number;pixels:Pixel[]}>();
    for(const item of sampled){
      if(!item)continue;
      const existing=byDate.get(item.date);
      if(!existing || item.samples>existing.samples)byDate.set(item.date,item);
    }
    const series=[...byDate.entries()].map(([date,value])=>({date,ndvi:value.ndvi,samples:value.samples})).sort((a,b)=>a.date.localeCompare(b.date));
    if(!series.length)return unavailable("No usable clear-land sample was obtained. Cloud, snow, water, missing coverage or a failed raster request can cause this.");
    const latestDate=series[series.length-1].date;
    const ageDays=(Date.now()-Date.parse(latestDate+"T00:00:00Z"))/DAY;
    const status:SentinelNdviResult["status"]=series.length>=2&&ageDays<=30?"available":"partial";
    return {
      series,
      pixels:byDate.get(latestDate)?.pixels,
      latestDate,
      status,
      detail:series.length+" Sentinel-2 L2A NDVI observations sampled from 10 m red and near-infrared COGs. Each acquisition uses the median of up to "+samplePoints.length+" "+(boundary&&boundary.length>=3?"points inside the supplied field boundary":"selected coordinate sample")+"; the 20 m Sen2Cor scene-classification layer retains only clear vegetation/bare-soil pixels. Cloud, shadow, water, snow and no-data pixels are excluded. Latest observation is "+Math.floor(ageDays)+" days old."
    };
  } catch(error) {
    return unavailable(error instanceof Error?"Sentinel-2 point sampling failed: "+error.message:"Sentinel-2 point sampling failed.");
  }
}

export async function getSentinelNdvi(latitude:number,longitude:number,boundary?:FieldPoint[]|null):Promise<SentinelNdviResult> {
  const boundaryKey=JSON.stringify(boundary??null);
  const key=latitude+","+longitude+":"+boundaryKey;
  const cached=cache.get(key);
  if(cached&&cached.expiresAt>Date.now())return cached.value;
  const running=pending.get(key);
  if(running)return running;
  const task=load(latitude,longitude,boundary);
  pending.set(key,task);
  try {
    const value=await task;
    if(cache.size>=250)cache.delete(cache.keys().next().value as string);
    cache.set(key,{expiresAt:Date.now()+(value.status==="unavailable"?15*60_000:6*60*60_000),value});
    return value;
  } finally {pending.delete(key);}
}
