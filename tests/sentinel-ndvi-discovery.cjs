async function main(){
 const endpoint="https://earth-search.aws.element84.com/v1/search";
 const body={
  collections:["sentinel-2-l2a"],
  intersects:{type:"Point",coordinates:[71.47,30.19]},
  datetime:new Date(Date.now()-180*86400000).toISOString()+"/"+new Date().toISOString(),
  limit:20,
  query:{"eo:cloud_cover":{"lt":80}}
 };
 const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/geo+json"},body:JSON.stringify(body),signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw new Error("Earth Search HTTP "+response.status);
 const payload=await response.json();
 const features=(payload.features??[]).sort((a,b)=>Date.parse(b.properties?.datetime??"")-Date.parse(a.properties?.datetime??""));
 console.log("SENTINEL STAC RESULTS",features.length);
 for(const feature of features.slice(0,4)){
  const assets=feature.assets??{};
  console.log("SENTINEL ITEM",JSON.stringify({
   id:feature.id,date:feature.properties?.datetime,cloud:feature.properties?.["eo:cloud_cover"],
   epsg:feature.properties?.["proj:epsg"],bbox:feature.bbox,
   assets:Object.fromEntries(Object.entries(assets).filter(([key])=>["red","nir","scl","red-jp2","nir-jp2","scl-jp2"].includes(key)).map(([key,value])=>[key,{href:value.href,type:value.type,roles:value.roles,rasterBands:value["raster:bands"],projEpsg:value["proj:epsg"],projShape:value["proj:shape"],projTransform:value["proj:transform"]}]))
  }));
 }
 const candidate=features.find(f=>f.assets?.red?.href&&f.assets?.nir?.href&&f.assets?.scl?.href&&f.properties?.["proj:epsg"]);
 if(!candidate)throw new Error("No recent Sentinel-2 scene with red/nir/scl COG assets and projection metadata.");
 for(const key of ["red","nir","scl"]){
  const href=candidate.assets[key].href;
  const h=await fetch(href,{method:"HEAD",signal:AbortSignal.timeout(12000)});
  console.log("SENTINEL ASSET HEAD",key,{status:h.status,acceptRanges:h.headers.get("accept-ranges"),length:h.headers.get("content-length"),type:h.headers.get("content-type")});
 }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
