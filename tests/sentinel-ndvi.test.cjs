const {test}=require("node:test");
const assert=require("node:assert/strict");
const ts=require("typescript");
const fs=require("node:fs");
const path=require("node:path");
function load(relative){
 const source=fs.readFileSync(path.join(__dirname,"..",relative),"utf8");
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const mod={exports:{}};
 new Function("require","module","exports",compiled)(require,mod,mod.exports);
 return mod.exports;
}
const {wgs84ToUtm,calculateNdvi}=load("lib/sentinel-ndvi.ts");
test("Multan WGS84 coordinates project into the expected Sentinel-2 UTM tile",()=>{
 const point=wgs84ToUtm(30.19,71.47,32642);
 assert.ok(point);
 assert.ok(point.x>699960&&point.x<809760);
 assert.ok(point.y>3290220&&point.y<3400020);
});
test("UTM projection rejects the wrong zone and unsupported latitudes",()=>{
 assert.equal(wgs84ToUtm(30.19,71.47,32643),null);
 assert.equal(wgs84ToUtm(85,71.47,32642),null);
 assert.equal(wgs84ToUtm(-81,71.47,32742),null);
});
test("NDVI uses reflectance and safely rejects invalid denominators",()=>{
 assert.ok(Math.abs(calculateNdvi(0.1,0.3)-0.5)<1e-12);
 assert.equal(calculateNdvi(0.2,0.2),0);
 assert.equal(calculateNdvi(0,0),null);
 assert.equal(calculateNdvi(-0.1,0.3),null);
 assert.equal(calculateNdvi(1,NaN),null);
});
