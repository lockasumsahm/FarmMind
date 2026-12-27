const {test}=require("node:test");
const assert=require("node:assert/strict");
const ts=require("typescript");
const fs=require("node:fs");
const path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"..","lib","modis-quality.ts"),"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
const mod={exports:{}};new Function("module","exports",compiled)(mod,mod.exports);
const {qualityScreenModisNdvi}=mod.exports;
test("only good MODIS pixel-reliability observations are retained",()=>{
 const ndvi=[
  {calendar_date:"2026-01-01",data:["5000"]},
  {calendar_date:"2026-01-17",data:[6000]},
  {calendar_date:"2026-02-02",data:[7000]},
  {calendar_date:"2026-02-18",data:[-3000]},
  {calendar_date:"bad-date",data:[5000]}
 ];
 const qa=[
  {calendar_date:"2026-01-01",data:[0]},
  {calendar_date:"2026-01-17",data:["1"]},
  {calendar_date:"2026-02-02",data:[3]},
  {calendar_date:"2026-02-18",data:[0]}
 ];
 const result=qualityScreenModisNdvi(ndvi,qa);
 assert.deepEqual(result.series,[{date:"2026-01-01",ndvi:0.5}]);
 assert.equal(result.rejected,3);
 assert.equal(result.missingQuality,0);
});
test("missing QA never becomes an unfiltered vegetation observation",()=>{
 const result=qualityScreenModisNdvi([{calendar_date:"2026-01-01",data:[8000]}],[]);
 assert.deepEqual(result.series,[]);
 assert.equal(result.missingQuality,1);
});
test("the documented MOD13Q1 scale is applied and invalid values are rejected",()=>{
 const result=qualityScreenModisNdvi([
  {calendar_date:"2026-01-01",data:[10000]},
  {calendar_date:"2026-01-17",data:[10001]}
 ],[
  {calendar_date:"2026-01-01",data:[0]},
  {calendar_date:"2026-01-17",data:[0]}
 ]);
 assert.equal(result.series[0].ndvi,1);
 assert.equal(result.rejected,1);
});
