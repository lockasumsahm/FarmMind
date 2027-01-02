const test=require("node:test");
const assert=require("node:assert/strict");
const ts=require("typescript");
const source=require("fs").readFileSync("lib/field-finder.ts","utf8");
const mod={};
new Function("exports",ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText)(mod);
const {windowFor,cell,suggest,distance}=mod;
test("WorldCover tile naming and pixel bounds work in both hemispheres",()=>{
  for(const [lat,lon,tile] of [[31.52,74.35,"N30E072"],[-15.84,-47.57,"S18W048"],[0,0,"N00E000"],[-.1,35.1,"S03E033"]]){
    const p={lat,lon},g=windowFor(p);
    assert.equal(g.tile,tile);
    assert.ok(g.x>=0&&g.y>=0&&g.y+g.size<=36000&&g.x+g.size<=36000);
    assert.ok(cell(g,p)>=0);
    assert.equal(cell(g,{lat:lat+1,lon}),-1);
  }
});
const pin={lat:31.52,lon:74.35},grid=windowFor(pin);
test("built-up areas, water, missing data and isolated crop pixels never produce a suggestion",()=>{
  for(const label of [0,50,80,10]){
    const data=new Uint8Array(grid.size**2).fill(label);
    data[cell(grid,pin)]=40;
    assert.deepEqual(suggest(grid,data,pin),[]);
  }
});
test("nearby patches are separated, mapped cropland and avoid a built-up centre",()=>{
  const data=new Uint8Array(grid.size**2).fill(40);
  data[cell(grid,pin)]=50;
  const spots=suggest(grid,data,pin);
  assert.equal(spots.length,3);
  for(const p of spots){
    assert.equal(data[cell(grid,p)],40);
    assert.ok(distance(pin,p)>10);
    for(const q of spots)if(p!==q)assert.ok(distance(p,q)>=350);
  }
});
