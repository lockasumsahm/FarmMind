const {test}=require("node:test");
const assert=require("node:assert/strict");
const ts=require("typescript");
const fs=require("node:fs");
const path=require("node:path");
const mod={exports:{}};
new Function("require","module","exports",ts.transpileModule(fs.readFileSync(path.join(__dirname,"../lib/scan-session.ts"),"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(require,mod,mod.exports);
const {parseScan,readSession,sameScanInput,signatureForScan,MAX_AGE}=mod.exports;
const input={latitude:30.19,longitude:71.47,crop:"Wheat",plantingDate:null,areaAcres:null,variety:null,soilTexture:null,irrigationMethod:null,boundary:null};
// Synthetic empty response is a unit-test fixture only; never provided to farmers.
const now=Date.parse("2026-12-27T00:00:00Z");
const scan={aiStatus:"not-configured",input,vegetation:{latest:null,previous:null,trend:"unknown",latestDate:null,series:[]},weather:{temperatureNowC:null,temperatureMaxNext7dC:null,rainPast24hMm:null,rainNext24hMm:null,rainNext7dMm:null,referenceEt0Next7dMm:null,vpdKpa:null,windKmh:null,soilSurface:null,soilRoot:null,heatwaveDaysNext7d:null,forecast:[],observedAt:null},soil:{ph:null,nitrogen:null,clay:null,sand:null,cec:null},solar:{averageKwhM2Day:null,startDate:null,endDate:null,daysUsed:0},climateHistory:[],wapor:{relativeSoilMoistureFraction:null,relativeSoilMoisturePercent:null,date:null,updatedAt:null,resolutionM:300},dataCoverage:{availableSources:0,totalSources:5,percent:0},bulletin:{headline:"Unavailable",diagnosis:"No data",actionsToday:[],actionsThisWeek:[],yieldNote:"No yield estimate",method:"rules"},sources:["ndvi","weather","soil","solar","wapor"].map(id=>({id,name:id,status:"unavailable",detail:"Unavailable",dataAsOf:null,url:"https://example.test/"})),generatedAt:new Date(now).toISOString()};
const serialize=(s=scan)=>JSON.stringify({version:1,place:"Test field",scan:s});
test("complete no-data scan preserves null values",()=>{assert.equal(parseScan(scan).weather.temperatureNowC,null);assert.equal(readSession(serialize(),now).scan.dataCoverage.percent,0);});
test("reject malformed, duplicate-source and inconsistent-coverage reports",()=>{assert.equal(parseScan({input}),null);assert.equal(parseScan({...scan,sources:Array(5).fill(scan.sources[0])}),null);assert.equal(parseScan({...scan,dataCoverage:{availableSources:5,totalSources:5,percent:100}}),null);});
test("reject unsafe URLs and malformed dates and history",()=>{assert.equal(parseScan({...scan,sources:scan.sources.map(s=>({...s,url:"javascript:alert(1)"}))}),null);assert.equal(parseScan({...scan,generatedAt:"yesterday"}),null);assert.equal(parseScan({...scan,climateHistory:[{}]}),null);});
test("session rejects expired, future, corrupt and oversized data",()=>{assert.equal(readSession(serialize(),now+MAX_AGE+1),null);assert.equal(readSession(serialize(),now-120000),null);assert.equal(readSession("{",now),null);assert.equal(readSession("x".repeat(500001),now),null);});
test("response must match field and crop parameters",()=>{assert.ok(sameScanInput(input,{...input}));assert.equal(sameScanInput(input,{...input,crop:"Rice"}),false);assert.equal(sameScanInput(input,{...input,latitude:31}),false);assert.equal(sameScanInput(input,{...input,boundary:[{lat:30,lon:71}]}),false);});
test("restore signature preserves field data",()=>{assert.equal(signatureForScan(scan),JSON.stringify(["30.19","71.47","Wheat","","","","","",[]]));});
test("saved reports preserve the NASA local solar day convention",()=>{
  const report={...scan,solar:{...scan.solar,timeStandard:"LST"}};
  assert.equal(readSession(serialize(report),now).scan.solar.timeStandard,"LST");
  assert.equal(parseScan(scan).solar.timeStandard,undefined);
});
