const {test} = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const source = fs.readFileSync("lib/farmmind.ts","utf8");
const compiled = ts.transpileModule(source, {compilerOptions:{
  module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022
}}).outputText;
const hour = 3600000;
const now = Date.parse("2027-01-02T09:32Z");
const stamp = offset => new Date(Math.floor(now/hour)*hour + offset*hour).toISOString().slice(0,16);
class Clock extends Date {
  static now(){ return now; }
  constructor(...args){ super(...(args.length ? args : [now])); }
}
function providers(data) {
  const fetch = async url => {
    if (url.includes("nasa.gov")) assert.equal(new URL(url).searchParams.get("time-standard"), "LST");
    return Response.json(data);
  };
  return new Function("require","exports","fetch","Date",
    compiled + "\nreturn {getWeather,getSolar,getSoilRest,rasterResult};")(() => ({}), {}, fetch, Clock);
}
function weather(){
  return {
    current:{time:stamp(0),temperature_2m:20,wind_speed_10m:8},
    hourly:{time:Array.from({length:49},(_,i)=>stamp(i-24)),precipitation:Array(49).fill(0)},
    daily:{time:Array.from({length:7},(_,i)=>stamp(i*24).slice(0,10)),
      precipitation_sum:Array(7).fill(1),temperature_2m_max:Array(7).fill(20),
      et0_fao_evapotranspiration:Array(7).fill(2)}
  };
}
test("rain windows split at the current whole hour, including the last forecast hour",async()=>{
  const data=weather();
  for(const [index,value] of [[0,10],[24,1],[25,2],[48,3]]) data.hourly.precipitation[index]=value;
  const r=await providers(data).getWeather(31,74);
  assert.equal(r.rainPast24hMm,1);
  assert.equal(r.rainNext24hMm,5);
  assert.equal(r.rainNext7dMm,7);
});
test("duplicate hours and dates cannot stand in for gaps",async()=>{
  const data=weather();
  data.hourly.time[5]=data.hourly.time[4];
  data.daily.time[3]=data.daily.time[2];
  const r=await providers(data).getWeather(31,74);
  assert.equal(r.rainPast24hMm,null);
  assert.equal(r.rainNext24hMm,0);
  assert.equal(r.temperatureMaxNext7dC,null);
  assert.equal(r.referenceEt0Next7dMm,null);
  assert.equal(r.rainNext7dMm,null);
});
test("stale current and out-of-range data cannot drive advice",async()=>{
  const data=weather();
  data.current.time=stamp(-3);
  data.hourly.soil_moisture_9_to_27cm=Array(49).fill(-999);
  data.daily.precipitation_sum[0]=-999;
  const r=await providers(data).getWeather(31,74);
  assert.equal(r.temperatureNowC,null);
  assert.equal(r.windKmh,null);
  assert.equal(r.soilRoot,null);
  assert.equal(r.rainNext7dMm,null);
  assert.equal(r.status.status,"partial");
});
function power(units) {
  return {header:{time_standard:"LST",fill_value:-999},
    parameters:{ALLSKY_SFC_SW_DWN:{units}},
    properties:{parameter:{ALLSKY_SFC_SW_DWN:{
      20261201:10.8,20261202:-999,20261203:0,20261231:14.4
    },T2M:{20261201:15}}}};
}
test("POWER converts MJ, preserves zero, excludes missing and out-of-window days",async()=>{
  const r=await providers(power("MJ/m^2/day")).getSolar(31,74);
  assert.equal(r.solar.daysUsed,2);
  assert.equal(r.solar.averageKwhM2Day,1.5);
  assert.equal(r.solar.endDate,"2026-12-03");
  assert.equal(r.status.status,"partial");
});
test("POWER does not double-convert or guess unrecognized units",async()=>{
  const r=await providers(power("kWh/m^2/day")).getSolar(31,74);
  assert.equal(r.solar.averageKwhM2Day,5.4);
  const bad=await providers(power("unknown")).getSolar(31,74);
  assert.equal(bad.solar.averageKwhM2Day,null);
  assert.equal(bad.history[0].meanC,15);
});
test("slow and rejected raster reads leave the other feeds usable",async()=>{
  const {rasterResult}=providers({});
  assert.equal(await rasterResult(new Promise(()=>{}),null,5),null);
  assert.equal(await rasterResult(Promise.reject(Error("offline")),null),null);
  assert.equal(await rasterResult(Promise.resolve(0),null),0);
});
test("soil fallback rejects missing-value codes and invalid pH",async()=>{
  const layer=(name,mean)=>({name,depths:[{values:{mean}}],unit_measure:{d_factor:10}});
  const data={properties:{layers:[layer("clay",-999),layer("phh2o",150),layer("sand",250)]}};
  const r=await providers(data).getSoilRest(31,74);
  assert.equal(r.soil.clay,null);
  assert.equal(r.soil.ph,null);
  assert.equal(r.soil.sand.value,25);
});
