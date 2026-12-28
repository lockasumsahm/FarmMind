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
const {wgs84ToUtm,calculateNdvi,getFieldSamplePoints}=load("lib/sentinel-ndvi.ts");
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

test("field polygons produce up to five in-boundary satellite sample points",()=>{
 const polygon=[
  {lat:30.1800,lon:71.4600},
  {lat:30.2000,lon:71.4600},
  {lat:30.2000,lon:71.4800},
  {lat:30.1800,lon:71.4800}
 ];
 const points=getFieldSamplePoints(30.19,71.47,polygon);
 assert.equal(points.length,5);
 for(const point of points){
  assert.ok(point.lat>30.18&&point.lat<30.20);
  assert.ok(point.lon>71.46&&point.lon<71.48);
 }
});
test("point scans remain single-point when no valid polygon is supplied",()=>{
 assert.deepEqual(getFieldSamplePoints(30.19,71.47,null),[{lat:30.19,lon:71.47}]);
 assert.deepEqual(getFieldSamplePoints(30.19,71.47,[{lat:30.19,lon:71.47}]),[{lat:30.19,lon:71.47}]);
});

const {stacSearchGeometry}=load("lib/sentinel-ndvi.ts");
test("Sentinel STAC search uses a closed, counter-clockwise polygon for field scans",()=>{
 const polygon=[{lat:30.18,lon:71.46},{lat:30.20,lon:71.46},{lat:30.20,lon:71.48},{lat:30.18,lon:71.48}];
 const geometry=stacSearchGeometry(30.19,71.47,polygon);
 assert.equal(geometry.type,"Polygon");
 const ring=geometry.coordinates[0];
 assert.equal(ring.length,5);
 assert.deepEqual(ring[0],ring[ring.length-1]);
 let area=0;for(let i=0;i<ring.length-1;i++)area+=ring[i][0]*ring[i+1][1]-ring[i+1][0]*ring[i][1];
 assert.ok(area>0,"GeoJSON exterior ring must be counter-clockwise");
});
test("Sentinel point scans retain a point geometry when no field polygon is supplied",()=>{
 assert.deepEqual(stacSearchGeometry(30.19,71.47,null),{type:"Point",coordinates:[71.47,30.19]});
});
