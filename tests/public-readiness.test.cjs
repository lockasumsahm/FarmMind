// FarmMind's 30-point public-readiness gate.
// Run with: node --test tests/public-readiness.test.cjs
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const ts=require("typescript");
function read(file){return fs.readFileSync(path.join(__dirname,"..",file),"utf8");}
function load(relative){
  const source=read(relative);
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const mod={exports:{}};
  new Function("require","module","exports",compiled)(require,mod,mod.exports);
  return mod.exports;
}
const planning=load("lib/field-planning.ts");
const crops=load("lib/crop-intelligence.ts");
const records=load("lib/cloud-records.ts");
const security=load("lib/http-security.ts");
const modis=load("lib/modis-quality.ts");
const scanRoute=read("app/api/scan/route.ts");
const farmmind=read("lib/farmmind.ts");
const soilCoverage=read("lib/soil-coverage.ts");
const imageryRoute=read("app/api/imagery/route.ts");
const photoRoute=read("app/api/photo-review/route.ts");
const mandiRoute=read("app/api/mandi-prices/route.ts");
const accountRoute=read("app/api/account-config/route.ts");
const healthRoute=read("app/api/health/route.ts");
const cloudWorkspace=read("components/cloud-workspace.tsx");
const layout=read("app/layout.tsx");
const robots=read("app/robots.ts");
const sitemap=read("app/sitemap.ts");
const nextConfig=read("next.config.ts");
const privacyPage=read("app/privacy/page.tsx");
const termsPage=read("app/terms/page.tsx");
const guidePage=read("app/guide/page.tsx");
const errorPage=read("app/error.tsx");
const loadingPage=read("app/loading.tsx");
const httpSecuritySource=read("lib/http-security.ts");
const cloudConfig=read("lib/cloud-config.ts");
const cloudSql=read("database/farmmind-cloud.sql");

test("01 · scan coordinates enforce the supported latitude range",()=>{
  assert.match(scanRoute,/latitude:\s*z\.number\(\)\.finite\(\)\.min\(-90\)\.max\(90\)/);
});
test("02 · scan coordinates enforce longitude bounds",()=>{
  assert.match(scanRoute,/longitude:\s*z\.number\(\)\.finite\(\)\.min\(-180\)\.max\(180\)/);
});
test("03 · crop name and planting date are validated",()=>{
  assert.match(scanRoute,/crop:\s*z\.string\(\)\.trim\(\)\.min\(1\)\.max\(40\)/);
  assert.match(scanRoute,/plantingDate:\s*z\.string\(\)\.date\(\)/);
});
test("04 · field area must be finite, positive and capped",()=>{
  assert.match(scanRoute,/areaAcres:\s*z\.number\(\)\.finite\(\)\.positive\(\)\.max\(100000\)/);
});
test("05 · field boundaries require 3–100 valid vertices",()=>{
  assert.match(scanRoute,/boundary:\s*z\.array\([\s\S]*?\)\.min\(3\)\.max\(100\)/);
});
test("06 · self-crossing field boundaries are rejected",()=>{
  const a={lat:0,lon:0},b={lat:.001,lon:.001},c={lat:0,lon:.001},d={lat:.001,lon:0};
  assert.equal(planning.measureBoundary([a,b,c,d]),null);
});
test("07 · duplicate and zero-length boundary edges are rejected",()=>{
  const a={lat:30,lon:71},b={lat:30.001,lon:71},c={lat:30,lon:71.001};
  assert.equal(planning.measureBoundary([a,a,b,c]),null);
});
test("08 · field area calculation is within a known tolerance",()=>{
  const d=100/6371008.8*180/Math.PI;
  const result=planning.measureBoundary([{lat:0,lon:0},{lat:0,lon:d},{lat:d,lon:d},{lat:d,lon:0}]);
  assert.ok(result);
  assert.ok(Math.abs(result.m2-10000)<1);
  assert.ok(Math.abs(result.perimeter-400)<1);
});
test("09 · crop evapotranspiration uses ET0 multiplied by Kc",()=>{
  const result=planning.waterScenario(20,1.1,0,1);
  assert.ok(result);
  assert.equal(result.etc,22);
});
test("10 · missing ET0 or Kc never creates a water estimate",()=>{
  assert.equal(planning.waterScenario(null,1.1,0,1),null);
  assert.equal(planning.waterScenario(20,null,0,1),null);
});
test("11 · effective rainfall cannot create negative irrigation demand",()=>{
  const result=planning.waterScenario(20,1,40,1);
  assert.ok(result);
  assert.equal(result.difference,0);
});
test("12 · crop coefficient values above the supported range are rejected",()=>{
  assert.equal(planning.waterScenario(20,2.01,0,1),null);
});
test("13 · crop library covers all nine named crop choices",()=>{
  const names=["Wheat","Rice","Cotton","Maize","Sugarcane","Potato","Tomato","Citrus","Mango"];
  for(const name of names)assert.ok(crops.getCropProfile(name),name+" profile missing");
  assert.equal(crops.cropProfiles.length,9);
});
test("14 · every crop profile has growth stages and field checks",()=>{
  for(const profile of crops.cropProfiles){
    assert.ok(profile.stages.length>=3,profile.name+" needs more stage guidance");
    assert.ok(profile.stages.every(stage=>stage.name&&stage.focus&&stage.checks.length>0),profile.name+" has an incomplete stage");
  }
});
test("15 · crop issue guidance separates signs, field checks and prevention",()=>{
  for(const profile of crops.cropProfiles){
    assert.ok(profile.issues.length>0,profile.name+" has no issue guide");
    for(const issue of profile.issues){
      assert.ok(issue.name&&issue.visibleSigns&&issue.fieldCheck&&issue.prevention,profile.name+" has an incomplete issue entry");
    }
  }
});
test("16 · non-orchard stage estimates ask for a planting date",()=>{
  const result=crops.estimateCropStage(crops.getCropProfile("wheat"),null,new Date("2026-12-27T00:00:00Z"));
  assert.equal(result.status,"needs-date");
  assert.equal(result.stage,null);
});
test("17 · future planting dates are not shown as current crop stages",()=>{
  const result=crops.estimateCropStage(crops.getCropProfile("wheat"),"2027-01-10",new Date("2026-12-27T00:00:00Z"));
  assert.equal(result.status,"future-date");
  assert.equal(result.stage,null);
});
test("18 · orchard stage is confirmed by observation, not tree planting age",()=>{
  const result=crops.estimateCropStage(crops.getCropProfile("mango"),"2018-01-01",new Date("2026-12-27T00:00:00Z"));
  assert.equal(result.status,"perennial");
  assert.equal(result.stage,null);
});
test("19 · missing mapped soil chemistry points farmers to laboratory testing",()=>{
  const profile=crops.getCropProfile("wheat");
  const insights=crops.buildCropFieldInsights({profile,plantingDate:null,region:"Punjab, Pakistan",weather:{temperatureMaxNext7dC:null,rainNext7dMm:null,referenceEt0Next7dMm:null,soilRoot:null},soil:{ph:null,nitrogen:null},vegetationTrend:"unknown"});
  assert.ok(insights.some(item=>/laboratory soil test/i.test(item.detail)));
});
test("20 · falling satellite greenness prompts field inspection, not diagnosis",()=>{
  const profile=crops.getCropProfile("wheat");
  const insights=crops.buildCropFieldInsights({profile,plantingDate:null,region:"Punjab, Pakistan",weather:{temperatureMaxNext7dC:null,rainNext7dMm:null,referenceEt0Next7dMm:null,soilRoot:null},soil:{ph:null,nitrogen:null},vegetationTrend:"falling"});
  const item=insights.find(value=>value.title==="Vegetation index is falling");
  assert.ok(item);
  assert.match(item.detail,/Walk the field/);
  assert.match(item.detail,/non-crop causes/);
});
test("21 · crop references point to secure public source pages",()=>{
  assert.ok(crops.cropKnowledgeSources.length>=4);
  for(const source of crops.cropKnowledgeSources)assert.ok(source.url.startsWith("https://"),source.label);
});
test("22 · MODIS observations without matching quality metadata are omitted",()=>{
  const result=modis.qualityScreenModisNdvi([{calendar_date:"2026-01-01",band:"250m_16_days_NDVI",data:[5000]}],[],0.0001);
  assert.equal(result.series.length,0);
  assert.equal(result.missingQuality,1);
});
test("23 · marginal, cloudy and snow MODIS quality classes are rejected",()=>{
  const dates=["2026-01-01","2026-01-17","2026-02-02"];
  const ndvi=dates.map(date=>({calendar_date:date,band:"250m_16_days_NDVI",data:[5000]}));
  const qa=dates.map((date,i)=>({calendar_date:date,band:"250m_16_days_pixel_reliability",data:[i]}));
  const result=modis.qualityScreenModisNdvi(ndvi,qa,0.0001);
  assert.deepEqual(result.series.map(item=>item.date),["2026-01-01"]);
  assert.equal(result.rejected,2);
});
test("24 · invalid NDVI values are never passed into reports",()=>{
  const result=modis.qualityScreenModisNdvi([{calendar_date:"2026-01-01",data:[15000]}],[{calendar_date:"2026-01-01",data:[0]}],0.0001);
  assert.equal(result.series.length,0);
  assert.equal(result.rejected,1);
});
test("25 · local backups exclude login tokens and unrelated browser storage",()=>{
  const values={"farmmind-auth-v1":"secret","farmmind.saved-fields.v1":"[]","farmmind.boundary:30,71":"[]","other-app":"private"};
  const keys=Object.keys(values);
  const snapshot=records.snapshotRecords({length:keys.length,key:i=>keys[i],getItem:key=>values[key]??null});
  assert.deepEqual(Object.keys(snapshot.records),["farmmind.saved-fields.v1","farmmind.boundary:30,71"]);
});
test("26 · backup import rejects malformed records and unknown keys",()=>{
  assert.equal(records.validateSnapshot({version:1,records:{"farmmind-auth-v1":"[]"}}),null);
  assert.equal(records.validateSnapshot({version:1,records:{"farmmind.saved-fields.v1":"not-json"}}),null);
  assert.equal(records.validateSnapshot({version:1,records:{"farmmind.saved-fields.v1":JSON.stringify([{id:"x",name:"Bad",crop:"Wheat",latitude:91,longitude:71,savedAt:"2026-12-27"}])}}),null);
});
test("27 · failed local restore rolls back earlier writes",()=>{
  const data=new Map([["farmmind.saved-fields.v1","[]"],["other","keep"]]);
  const storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>{if(key.startsWith("farmmind.boundary:"))throw Error("quota");data.set(key,value);},removeItem:key=>data.delete(key)};
  const snapshot={version:1,records:{"farmmind.saved-fields.v1":JSON.stringify([{id:"1",name:"Test",crop:"Wheat",latitude:30,longitude:71,savedAt:"2026-12-27T00:00:00Z"}]),"farmmind.boundary:30,71":"[]"}};
  assert.throws(()=>records.restoreSnapshot(storage,snapshot),/preserved/);
  assert.equal(data.get("farmmind.saved-fields.v1"),"[]");
  assert.equal(data.get("other"),"keep");
});
test("28 · request limits isolate users and reset after the configured window",()=>{
  const policy={bucket:"public-readiness",limit:1,windowMs:1000};
  assert.equal(security.consumeMemoryRateLimit("farmer-a",policy,1000).allowed,true);
  assert.equal(security.consumeMemoryRateLimit("farmer-a",policy,1001).allowed,false);
  assert.equal(security.consumeMemoryRateLimit("farmer-b",policy,1001).allowed,true);
  assert.equal(security.consumeMemoryRateLimit("farmer-a",policy,2000).allowed,true);
});
test("29 · oversized request bodies are rejected before parsing",async()=>{
  const small=new Request("https://farmmind.test",{method:"POST",body:"{\"ok\":true}"});
  assert.equal(new TextDecoder().decode(await security.readRequestBytes(small,32)),"{\"ok\":true}");
  const large=new Request("https://farmmind.test",{method:"POST",body:"x".repeat(128)});
  assert.equal(await security.readRequestBytes(large,32),null);
});
test("30 · public integrations, release metadata and browser security are ready",()=>{
  assert.match(photoRoute,/image\/jpeg/);
  assert.match(photoRoute,/image\/png/);
  assert.match(photoRoute,/image\/webp/);
  assert.match(photoRoute,/actualType !== image\.type/);
  assert.match(photoRoute,/Do not claim a definitive disease/);
  assert.match(photoRoute,/Never prescribe pesticides/);
  assert.match(photoRoute,/stored:\s*false/);
  assert.match(mandiRoute,/!process\.env\.PAKDATAHUB_API_KEY/);
  assert.match(mandiRoute,/status:503/);
  assert.match(mandiRoute,/number>0/);
  assert.match(mandiRoute,/\\d\{4\}-\\d\{2\}-\\d\{2\}/);
  assert.match(imageryRoute,/url\.protocol === "https:"/);
  assert.match(imageryRoute,/bucket:"imagery",limit:20,windowMs:10\*60_000/);
  assert.match(accountRoute,/authEmailsEnabled/);
  assert.match(cloudWorkspace,/authEmailsEnabled/);
  assert.match(cloudWorkspace,/production email delivery is verified/);
  assert.match(healthRoute,/publicDataFeeds: "queried-on-demand"/);
  assert.doesNotMatch(healthRoute,/publicDataFeeds:\s*true/);
  assert.match(layout,/twitter:/);
  assert.match(layout,/opengraph-image/);
  assert.match(robots,/disallow: \["\/api\/"/);
  assert.match(sitemap,/["']\/privacy["']/);
  assert.match(sitemap,/["']\/terms["']/);
  assert.match(nextConfig,/Content-Security-Policy/);
  assert.match(nextConfig,/Strict-Transport-Security/);
  assert.match(privacyPage,/local storage/);
  assert.match(privacyPage,/OpenAI API/);
  assert.match(termsPage,/not a substitute for a farm visit/);
  assert.match(guidePage,/dir="rtl"/);
  assert.match(guidePage,/Walk the field/);
  assert.match(errorPage,/Try again/);
  assert.match(loadingPage,/aria-busy="true"/);
  assert.match(accountRoute,/Cache-Control/);
  assert.match(cloudConfig,/sb_publishable_/);
  assert.doesNotMatch(cloudConfig,/service_role|SUPABASE_SERVICE_ROLE_KEY/i);
});

test("field bulletin does not describe modelled or gridded values as verified observations",()=>{
  assert.doesNotMatch(farmmind,/Verified observations are ready/);
  assert.match(farmmind,/Source data is ready for field review/);
  assert.match(farmmind,/These are remote-sensing and modelled indicators, not direct field measurements/);
});

test("SoilGrids raster downloads are bounded before GeoTIFF parsing and incomplete values can be retried",()=>{
  assert.match(soilCoverage,/readLimitedArrayBuffer\(response,1000000\)/);
  assert.match(soilCoverage,/total>maxBytes/);
  assert.match(soilCoverage,/cache:"no-store"/);
  assert.doesNotMatch(soilCoverage,/revalidate:2592000/);
  assert.match(soilCoverage,/complete\?SOIL_CACHE_TTL:10\*60\*1000/);
});
test("satellite catalogue accepts valid decimal coordinates and rejects out-of-range values",()=>{
  assert.match(imageryRoute,/\.transform\(Number\)/);
  assert.match(imageryRoute,/value>=min&&value<=max/);
});

test("cloud archive SQL enforces account-scoped row-level security",()=>{
  assert.match(cloudSql,/enable row level security/i);
  assert.match(cloudSql,/revoke all on public\.farmmind_records from public, anon, authenticated/i);
  assert.match(cloudSql,/using \(\(select auth\.uid\(\)\) = user_id\)/i);
  assert.match(cloudSql,/with check \(\(select auth\.uid\(\)\) = user_id\)/i);
  assert.match(cloudSql,/payload jsonb not null check/i);
  assert.doesNotMatch(cloudSql,/grant[^;]*update/i);
});
