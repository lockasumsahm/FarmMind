const {fromUrl}=require("geotiff");
const base="https://data.apps.fao.org/gismgr/api/v2/catalog/workspaces/WAPOR-3/mapsets";
async function get(url){const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error("HTTP "+r.status+" for "+url);return r.json();}
async function main(){
 try{
  const data=await get(base+"/L1-RSM-D/rasters");const items=(data.response??data).items??[];
  const latest=items.slice().sort((a,b)=>String(a.code).localeCompare(String(b.code))).at(-1);
  if(!latest?.downloadUrl)throw new Error("No public RSM raster URL returned.");
  console.log("WAPOR RSM METADATA",JSON.stringify({code:latest.code,measureCaption:latest.measureCaption,measureUnit:latest.measureUnit,scale:latest.scale,offset:latest.offset,srs:latest.srs,extent:latest.extent,affineTransform:latest.affineTransform,width:latest.width,height:latest.height,noDataValue:latest.noDataValue,updated:latest.updated}));
  const tiff=await fromUrl(latest.downloadUrl);
  const image=await tiff.getImage();
  const bbox=image.getBoundingBox(),keys=image.getGeoKeys();
  console.log("WAPOR TIFF GEOMETRY",JSON.stringify({bbox,keys,width:image.getWidth(),height:image.getHeight(),directory:{scale:image.getFileDirectory().ModelPixelScale, tiepoint:image.getFileDirectory().ModelTiepoint, transform:image.getFileDirectory().ModelTransformation}}));
  const lat=30.19,lon=71.47;
  if(!(bbox[0]<=lon&&lon<bbox[2]&&bbox[1]<=lat&&lat<=bbox[3]))throw new Error("The WAPOR raster does not cover the Multan test coordinate.");
  const width=image.getWidth(),height=image.getHeight();
  const x=Math.min(width-1,Math.floor((lon-bbox[0])/(bbox[2]-bbox[0])*width));
  const y=Math.min(height-1,Math.floor((bbox[3]-lat)/(bbox[3]-bbox[1])*height));
  const raster=await image.readRasters({window:[x,y,x+1,y+1],samples:[0],interleave:true});
  const raw=Number(raster[0]),value=raw*Number(latest.scale??1)+Number(latest.offset??0);
  console.log("WAPOR RSM SAMPLE",JSON.stringify({date:latest.code,latitude:lat,longitude:lon,pixel:{x,y},raw,value,unit:latest.measureUnit,noDataValue:latest.noDataValue}));
 }catch(error){console.log("WAPOR POINT SAMPLE UNAVAILABLE",String(error));}
}
main();
