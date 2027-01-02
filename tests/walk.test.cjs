const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const ts=require("typescript");
const mod={exports:{}};
new Function("exports",ts.transpileModule(fs.readFileSync("lib/walk.ts","utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText)(mod.exports);
const {planWalk,metres}=mod.exports;
const points=[0,1,2,3,4].map(i=>({lat:61,lon:23+i*.001}));
const samples=points.map((p,i)=>({...p,ndvi:[.4,.1,.2,.5,.3][i]}));
const now=Date.parse("2027-01-02T00:00:00Z");
test("three separated stops compare actual lower and higher observations",()=>{
  const stops=planWalk(points,samples,"2027-01-01",now);
  assert.equal(stops.length,3);
  assert.deepEqual(stops.slice(0,2).map(s=>s.ndvi),[.1,.5]);
  for(const p of stops)for(const q of stops)if(p!==q)assert.ok(metres(p,q)>=20);
});
test("no imagery, stale or future readings leave only unranked stops",()=>{
  for(const day of [null,"2026-11-15","2027-01-03"]){
    const stops=planWalk(points,samples,day,now);
    assert.equal(stops.length,3);
    assert.ok(stops.every(p=>p.ndvi===null&&p.date===null));
  }
});
test("off-field and invalid samples do not appear in the walk",()=>{
  const stops=planWalk(points,[{...points[1],ndvi:2},{lat:10,lon:12,ndvi:.1}],"2027-01-01",now);
  assert.ok(stops.every(p=>p.ndvi===null));
});
test("a small field does not duplicate nearby targets",()=>{
  assert.equal(planWalk([points[0],{lat:61,lon:23.00001}],[],null).length,1);
  assert.deepEqual(planWalk([],[],null),[]);
});
test("distance is consistent across the date line",()=>{
  const m=metres({lat:0,lon:179.999},{lat:0,lon:-179.999});
  assert.ok(m>220&&m<224);
});
