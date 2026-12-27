const {test}=require("node:test");
const assert=require("node:assert/strict");
const ts=require("typescript");
const fs=require("node:fs");
const path=require("node:path");
function load(relative){
 const source=fs.readFileSync(path.join(__dirname,"..",relative),"utf8");
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};
 new Function("module","exports",compiled)(mod,mod.exports);
 return mod.exports;
}
const {measureBoundary,waterScenario}=load("lib/field-planning.ts");
test("small square returns approximate area and perimeter",()=>{
 const d=100/6371008.8*180/Math.PI;
 const result=measureBoundary([{lat:0,lon:0},{lat:0,lon:d},{lat:d,lon:d},{lat:d,lon:0}]);
 assert.ok(result);assert.ok(Math.abs(result.m2-10000)<1);assert.ok(Math.abs(result.perimeter-400)<1);
 assert.ok(Math.abs(result.hectares-1)<0.001);
});
test("reject incomplete, crossed, duplicate and oversized boundaries",()=>{
 const a={lat:0,lon:0},b={lat:0.001,lon:0.001},c={lat:0,lon:0.001},d={lat:0.001,lon:0};
 for(const p of [[a,b],[a,b,c,d],[a,a,b],[a,{lat:1,lon:0},b]]) assert.equal(measureBoundary(p),null);
});
test("water scenario never invents missing data",()=>{
 assert.equal(waterScenario(null,1,0,1),null);
 assert.equal(waterScenario(20,null,0,1),null);
 assert.equal(waterScenario(20,0,0,1),null);
 const r=waterScenario(20,1.1,null,null);
 assert.ok(Math.abs(r.etc-22)<1e-8);assert.equal(r.difference,null);assert.equal(r.volumeM3,null);
});
test("crop ET and rainfall scenario arithmetic",()=>{
 const r=waterScenario(20,1,5,1);
 assert.equal(r.etc,20);assert.equal(r.difference,15);
 assert.ok(Math.abs(r.volumeM3-80.937128448)<1e-7);
 assert.equal(waterScenario(20,1,30,1).difference,0);
});
