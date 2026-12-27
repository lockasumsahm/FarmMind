const base="https://modis.ornl.gov/rst/api/v1/MOD13Q1";
async function get(url){const r=await fetch(url,{signal:AbortSignal.timeout(35000),headers:{Accept:"application/json"}});if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}
async function main(){
 try{
  const bands=await get(base+"/bands");
  const listed=(bands.bands??bands);
  console.log("MODIS BAND NAMES",listed.filter(x=>/NDVI|pixel_reliability/i.test((x.band||"")+" "+(x.description||""))));
  const dates=await get(base+"/dates?latitude=30.19&longitude=71.47");
  const available=(dates.dates??[]).filter(x=>x.modis_date&&x.calendar_date).sort((a,b)=>a.calendar_date.localeCompare(b.calendar_date)).slice(-3);
  if(!available.length)throw new Error("No MODIS dates published for test point.");
  const common=new URLSearchParams({latitude:"30.19",longitude:"71.47",startDate:available[0].modis_date,endDate:available.at(-1).modis_date,kmAboveBelow:"0",kmLeftRight:"0"});
  const all=await get(base+"/subset?"+common.toString());
  const rows=all.subset??[];
  const ndvi=rows.filter(x=>x.band==="250m_16_days_NDVI");
  const qa=rows.filter(x=>x.band==="250m_16_days_pixel_reliability");
  const qaDates=new Set(qa.map(x=>x.calendar_date));
  console.log("MODIS ALL-BAND QUALITY CHECK",JSON.stringify({rowCount:rows.length,ndviCount:ndvi.length,qaCount:qa.length,ndvi:ndvi.map(x=>({date:x.calendar_date,raw:x.data?.[0]})),reliability:qa.map(x=>({date:x.calendar_date,raw:x.data?.[0]})),matchedDates:ndvi.filter(x=>qaDates.has(x.calendar_date)).length}));
  if(!ndvi.length||!qa.length||ndvi.some(x=>!qaDates.has(x.calendar_date)))throw new Error("All-band response did not include paired NDVI and pixel-reliability rows.");
 }catch(e){console.log("MODIS DISCOVERY UNAVAILABLE",String(e));}
}
main();
