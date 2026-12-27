const base="https://data.apps.fao.org/gismgr/api/v2/catalog/workspaces/WAPOR-3/mapsets";
async function get(url,options={}){const r=await fetch(url,{...options,signal:AbortSignal.timeout(12000)});if(!r.ok)throw new Error("HTTP "+r.status+" for "+url);return r.json();}
async function main(){
 try{
  const catalog=await get(base);const response=catalog.response??catalog;const items=response.items??[];
  console.log("WAPOR MAPSET FIELDS",Object.keys(items[0]||{}));console.log("WAPOR MAPSETS SAMPLE",items.slice(0,12));
  for(const code of ["L1-AETI-D","L1-RSM-D"]){
   const data=await get(base+"/"+code+"/rasters");const body=data.response??data;const rasters=body.items??[];
   console.log("WAPOR RASTER META",code,{count:rasters.length,keys:Object.keys(rasters[0]||{}),latest:rasters.slice(-2).map(x=>({code:x.code,downloadUrl:x.downloadUrl,measureCaption:x.measureCaption,measureUnit:x.measureUnit,scale:x.scale,offset:x.offset,srs:x.srs,extent:x.extent,affineTransform:x.affineTransform,width:x.width,height:x.height,noDataValue:x.noDataValue,created:x.created,updated:x.updated}))});
   const latest=rasters.slice().sort((a,b)=>String(a.code).localeCompare(String(b.code))).at(-1);
   if(latest?.downloadUrl){
    const h=await fetch(latest.downloadUrl,{method:"HEAD",signal:AbortSignal.timeout(12000)});
    console.log("WAPOR RASTER HEAD",code,{status:h.status,type:h.headers.get("content-type"),length:h.headers.get("content-length"),ranges:h.headers.get("accept-ranges")});
   }
  }
 }catch(e){console.log("WAPOR DISCOVERY UNAVAILABLE",String(e));}
}
main();
