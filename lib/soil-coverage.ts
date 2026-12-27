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
    const size = Number(response.headers.get("content-length") || 0);
    if (size > 1000000) return null;
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength < 8 || bytes.byteLength > 1000000) return null;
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

export async function getSoilCoverage(lat:number, lon:number):Promise<FarmScan["soil"]> {
  const values = await Promise.all(layers.map(layer=>fetchLayer(layer,lat,lon)));
  return {ph:values[0],nitrogen:values[1],clay:values[2],sand:values[3],cec:values[4]};
}
