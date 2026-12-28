import { fromArrayBuffer } from "geotiff";
import type { FarmScan, SoilValue } from "@/lib/farmmind";

// ISRIC SoilGrids 2.0 published scaling factors and conventional units.
// https://docs.isric.org/globaldata/soilgrids/SoilGrids_faqs_01.html
const layers = [
  { key: "ph", property: "phh2o", factor: 10, unit: "pH", min: 0, max: 14 },
  { key: "nitrogen", property: "nitrogen", factor: 100, unit: "g/kg", min: 0, max: 100 },
  { key: "clay", property: "clay", factor: 10, unit: "%", min: 0, max: 100 },
  { key: "sand", property: "sand", factor: 10, unit: "%", min: 0, max: 100 },
  { key: "cec", property: "cec", factor: 10, unit: "cmol(c)/kg", min: 0, max: 200 }
] as const;

async function readLimitedArrayBuffer(response:Response,maxBytes:number):Promise<ArrayBuffer|null>{
  const declared=Number(response.headers.get("content-length")??0);
  if(Number.isFinite(declared)&&declared>maxBytes)return null;
  if(!response.body)return null;
  const reader=response.body.getReader();
  const chunks:Uint8Array[]=[];
  let total=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      if(!value)continue;
      total+=value.byteLength;
      if(total>maxBytes){await reader.cancel().catch(()=>undefined);return null;}
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  const output=new Uint8Array(total);
  let offset=0;
  for(const chunk of chunks){output.set(chunk,offset);offset+=chunk.byteLength;}
  return output.buffer;
}

async function fetchLayer(layer: typeof layers[number], lat: number, lon: number): Promise<SoilValue | null> {
  try {
    const delta = 0.004;
    const crs = "http://www.opengis.net/def/crs/EPSG/0/4326";
    const p = new URLSearchParams({
      map: "/map/" + layer.property + ".map", SERVICE: "WCS", VERSION: "2.0.1",
      REQUEST: "GetCoverage", COVERAGEID: layer.property + "_0-5cm_mean",
      FORMAT: "GEOTIFF_INT16", SUBSETTINGCRS: crs, OUTPUTCRS: crs
    });
    p.append("SUBSET", "long(" + (lon-delta) + "," + (lon+delta) + ")");
    p.append("SUBSET", "lat(" + (lat-delta) + "," + (lat+delta) + ")");
    const response = await fetch("https://maps.isric.org/mapserv?" + p.toString(), {signal: AbortSignal.timeout(12000), cache:"no-store"});
    if (!response.ok) return null;
    const bytes = await readLimitedArrayBuffer(response,1000000);
    if (!bytes || bytes.byteLength < 8) return null;
    const tiff = await fromArrayBuffer(bytes);
    const image = await tiff.getImage();
    const [west,south,east,north] = image.getBoundingBox();
    const keys = image.getGeoKeys();
    const width = image.getWidth(), height = image.getHeight();
    if (keys?.GeographicTypeGeoKey !== 4326 || keys?.ProjectedCSTypeGeoKey || width < 1 || height < 1 || width*height > 10000 || !(west <= lon && lon < east && south < lat && lat <= north)) return null;
    const x = Math.min(width-1, Math.floor((lon-west)/(east-west)*width));
    const y = Math.min(height-1, Math.floor((north-lat)/(north-south)*height));
    const raster = await image.readRasters({window:[x,y,x+1,y+1], samples:[0], interleave:true});
    const raw = Number(raster[0]);
    const nodata = image.getGDALNoData();
    const value = raw/layer.factor;
    if (!Number.isFinite(value) || (nodata !== null && raw === nodata) || value < layer.min || value > layer.max || (layer.key === "ph" && value === 0)) return null;
    return {value, unit:layer.unit};
  } catch { return null; }
}

const soilCache = new Map<string,{expiresAt:number;value:FarmScan["soil"]}>();
const soilInFlight = new Map<string,Promise<FarmScan["soil"]>>();
const SOIL_CACHE_TTL = 30 * 24 * 60 * 60 * 1000;

export async function getSoilCoverage(lat:number, lon:number):Promise<FarmScan["soil"]> {
  const key=lat.toFixed(6)+","+lon.toFixed(6);
  const cached=soilCache.get(key);
  if(cached&&cached.expiresAt>Date.now()) return cached.value;
  const existing=soilInFlight.get(key);
  if(existing) return existing;
  const task=(async()=>{
    const values=await Promise.all(layers.map(layer=>fetchLayer(layer,lat,lon)));
    const value={ph:values[0],nitrogen:values[1],clay:values[2],sand:values[3],cec:values[4]};
    if(soilCache.size>=250) soilCache.delete(soilCache.keys().next().value as string);
    const complete=Object.values(value).every(item=>item!==null);
    soilCache.set(key,{expiresAt:Date.now()+(complete?SOIL_CACHE_TTL:10*60*1000),value});
    return value;
  })();
  soilInFlight.set(key,task);
  try{return await task;}finally{soilInFlight.delete(key);}
}
