const base="https://modis.ornl.gov/rst/api/v1/MOD13Q1";
async function get(url){const r=await fetch(url,{signal:AbortSignal.timeout(25000),headers:{Accept:"application/json"}});if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}
async function main(){
 try{
  const bands=await get(base+"/bands");
  console.log("MODIS BAND NAMES",(bands.bands??bands).map(x=>({band:x.band,description:x.description,scale_factor:x.scale_factor,fill_value:x.fill_value,valid_range:x.valid_range})).filter(x=>/NDVI|reliability|quality/i.test((x.band||"")+" "+(x.description||""))));
  const dates=await get(base+"/dates?latitude=30.19&longitude=71.47");
  const all=(dates.dates??[]).filter(x=>x.modis_date&&x.calendar_date).sort((a,b)=>a.calendar_date.localeCompare(b.calendar_date)).slice(-3);
  if(!all.length)throw new Error("No MODIS dates published for test point.");
  const common=new URLSearchParams({latitude:"30.19",longitude:"71.47",startDate:all[0].modis_date,endDate:all.at(-1).modis_date,kmAboveBelow:"0",kmLeftRight:"0"});
  const requests=await Promise.allSettled([
   get(base+"/subset?"+common.toString()),
   get(base+"/subset?"+common.toString()+"&band=250m_16_days_NDVI"),
   get(base+"/subset?"+common.toString()+"&band=250m_16_days_pixel_reliability")
  ]);
  for(let i=0;i<requests.length;i++){
   const item=requests[i];
   if(item.status==="rejected"){console.log("MODIS REQUEST",i,"FAILED",String(item.reason));continue;}
   const v=item.value;console.log("MODIS RESPONSE",i,JSON.stringify({band:v.band,scale:v.scale,units:v.units,subsetCount:v.subset?.length,first:v.subset?.[0],keys:Object.keys(v)}));
  }
 }catch(e){console.log("MODIS DISCOVERY UNAVAILABLE",String(e));}
}
main();
