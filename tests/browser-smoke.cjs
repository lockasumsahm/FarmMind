// Tests the running production build. No simulated values are shipped to the app.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=process.env.BASE_URL||"http://localhost:3000";
const post=(url,body)=>fetch(base+url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(55000)});
const input={latitude:30.19,longitude:71.47,crop:"Wheat",plantingDate:"2026-11-15",areaAcres:2};
async function main(){
 const health=await fetch(base+"/api/health");assert.equal(health.status,200);const healthBody=await health.json();assert.equal(healthBody.status,"ok");assert.ok(Array.isArray(healthBody.warnings));assert.ok(["configured","degraded"].includes(healthBody.runtimeReadiness));assert.equal(healthBody.runtimeReadiness,healthBody.warnings.length?"degraded":"configured");assert.equal(typeof healthBody.capabilities.distributedRateLimiting,"boolean");assert.equal(typeof healthBody.capabilities.mandiPrices,"boolean");assert.equal(healthBody.capabilities.publicDataFeeds,"queried-on-demand");
 const mandi=await fetch(base+"/api/mandi-prices?crop=wheat&market=lahore");assert.ok([200,404,503].includes(mandi.status));if(mandi.status===503){const mandiBody=await mandi.json();assert.ok(mandiBody.setupUrl);}
 const crossOriginScan=await fetch(base+"/api/scan",{method:"POST",headers:{"Content-Type":"application/json","Origin":"https://attacker.example"},body:JSON.stringify(input)});assert.equal(crossOriginScan.status,403);
 const crossOriginImagery=await fetch(base+"/api/imagery?latitude=30.19&longitude=71.47",{headers:{Origin:"https://attacker.example"}});assert.equal(crossOriginImagery.status,403);
 const invalid=await post("/api/scan",{...input,latitude:91});assert.equal(invalid.status,400);
 assert.equal((await post("/api/scan",{...input,plantingDate:"invalid"})).status,400);
 assert.equal((await post("/api/scan",{...input,boundary:[{lat:30.19,lon:71.47},{lat:30.191,lon:71.47}]})).status,400);
 assert.equal((await fetch(base+"/api/imagery")).status,400);
 for(const query of ["NaN","Infinity","1e999","0x10","  ","91"]){
  const invalidImagery=await fetch(base+"/api/imagery?latitude="+encodeURIComponent(query)+"&longitude=74.35");
  assert.equal(invalidImagery.status,400,"Invalid imagery latitude should be rejected: "+query);
 }
 assert.equal((await fetch(base+"/api/imagery?latitude=31.52&longitude=181")).status,400);
 const bad=await fetch(base+"/api/scan",{method:"POST",headers:{"Content-Type":"application/json"},body:"{"});assert.equal(bad.status,400);
 const multanBoundary=[{lat:30.1895,lon:71.4695},{lat:30.1905,lon:71.4695},{lat:30.1905,lon:71.4705},{lat:30.1895,lon:71.4705}];
 const scanRes=await post("/api/scan",{...input,boundary:multanBoundary});assert.equal(scanRes.status,200);const scan=await scanRes.json();
 assert.equal(scan.input.latitude,input.latitude);assert.equal(scan.input.crop,input.crop);assert.equal(scan.sources.length,5);assert.equal(scan.input.boundary.length,4);
 assert.ok(scan.dataCoverage&&scan.dataCoverage.totalSources===5);
 assert.equal(scan.dataCoverage.availableSources,scan.sources.filter(s=>s.status!=="unavailable").length);
 assert.equal(scan.scores,undefined);assert.equal(scan.risks,undefined);assert.equal(scan.bulletin.method,"rules");
 assert.ok(Array.isArray(scan.climateHistory));
 if(scan.sources.find(s=>s.id==="solar").status!=="unavailable"){
  assert.ok(scan.climateHistory.length>0);
  console.log("NASA POWER HISTORY DATES",scan.climateHistory.map(d=>d.date));assert.ok(scan.climateHistory.every(d=>typeof d.date==="string"&&d.date.length===10&&!Number.isNaN(Date.parse(d.date+"T00:00:00Z"))));
  assert.ok(scan.climateHistory.every(d=>[d.meanC,d.maxC,d.minC].every(v=>v===null||(Number.isFinite(v)&&v>=-90&&v<=70))));
 }
 const ndviSource=scan.sources.find(s=>s.id==="ndvi");
 if(ndviSource.status!=="unavailable"){
  if(ndviSource.name.includes("Sentinel-2"))assert.match(ndviSource.detail,/Sentinel-2 L2A NDVI observations.*10 m.*Sen2Cor/i);
  else assert.match(ndviSource.detail,/good-quality.*pixel-reliability/i);
  assert.ok(scan.vegetation.series.every(v=>Number.isFinite(v.ndvi)&&v.ndvi>=-0.2&&v.ndvi<=1));
 }
 for(const source of scan.sources){assert.ok(["available","partial","unavailable"].includes(source.status));console.log("LIVE SOURCE",source.id,source.status,source.detail);}
 const waporSource=scan.sources.find(s=>s.id==="wapor");assert.ok(waporSource);
 if(waporSource.status!=="unavailable"){
  assert.ok(Number.isFinite(scan.wapor.relativeSoilMoistureFraction));
  assert.ok(scan.wapor.relativeSoilMoistureFraction>=0&&scan.wapor.relativeSoilMoistureFraction<=1);
  assert.ok(Math.abs(scan.wapor.relativeSoilMoisturePercent-scan.wapor.relativeSoilMoistureFraction*100)<0.0001);
  assert.ok(scan.wapor.date&&Date.parse(scan.wapor.date));
 }
 if(scan.sources.find(s=>s.id==="ndvi").status==="unavailable")assert.equal(scan.vegetation.latest,null);
 if(scan.sources.find(s=>s.id==="soil").status==="unavailable")assert.ok(Object.values(scan.soil).every(v=>v===null));
 if(scan.sources.find(s=>s.id==="weather").status==="unavailable")assert.equal(scan.weather.temperatureNowC,null);
 else assert.ok(scan.weather.forecast.length<=7);
 const oversized=await post("/api/scan",{...input,extra:"x".repeat(17*1024)});assert.equal(oversized.status,413);
 const lahoreBoundary=[{lat:31.5195,lon:74.3495},{lat:31.5205,lon:74.3495},{lat:31.5205,lon:74.3505},{lat:31.5195,lon:74.3505}];
 const lahore=await post("/api/scan",{...input,latitude:31.52,longitude:74.35,boundary:lahoreBoundary});
 assert.equal(lahore.status,200);const lahoreScan=await lahore.json();
 assert.equal(lahoreScan.input.latitude,31.52);assert.equal(lahoreScan.input.boundary.length,4);assert.ok(Array.isArray(lahoreScan.sources));assert.equal(lahoreScan.sources.length,5);
 assert.equal(lahoreScan.dataCoverage.availableSources,lahoreScan.sources.filter(s=>s.status!=="unavailable").length);
 assert.ok(lahoreScan.climateHistory.every(d=>typeof d.date==="string"&&d.date.length===10&&!Number.isNaN(Date.parse(d.date+"T00:00:00Z"))));
 // Require actual usable data, not merely HTTP success.
 const usableWeather=s=>s.sources.find(x=>x.id==="weather")?.status!=="unavailable"&&s.weather.forecast.some(d=>Number.isFinite(d.maxC)&&Number.isFinite(d.rainMm));
 const usableVegetation=s=>s.sources.find(x=>x.id==="ndvi")?.status!=="unavailable"&&Number.isFinite(s.vegetation.latest)&&!!s.vegetation.latestDate&&s.vegetation.series.length>0;
 assert.ok([scan,lahoreScan].some(usableWeather),"Live data release gate: no usable weather forecast in either representative district.");
 assert.ok([scan,lahoreScan].some(usableVegetation),"Live data release gate: no usable satellite vegetation observation in either representative district.");
 console.log("LIVE COVERAGE PASS: usable forecast and quality-screened vegetation observation across Multan and Lahore.");
 console.log("SECOND LOCATION PASS: Lahore public-provider scan returned without fabricated source values.");
 const geo=await fetch(base+"/api/geocode?q=Multan",{signal:AbortSignal.timeout(15000)});
 const places=await geo.json();if(geo.ok){assert.ok(Array.isArray(places.results));console.log("LIVE GEOCODING",places.results.length,"results");}else{assert.ok([502,504].includes(geo.status));console.log("UPSTREAM GEOCODING UNAVAILABLE",geo.status);}
 const imagery=await fetch(base+"/api/imagery?latitude=30.19&longitude=71.47",{signal:AbortSignal.timeout(22000)});
 const catalogue=await imagery.json();if(imagery.ok){assert.ok(Array.isArray(catalogue.scenes));for(const s of catalogue.scenes){assert.ok(s.id&&Date.parse(s.date)&&s.previewUrl.startsWith("https://"));}console.log("LIVE SATELLITE CATALOGUE",catalogue.scenes.length,"scenes");}else{assert.ok([502,504].includes(imagery.status));console.log("UPSTREAM SATELLITE UNAVAILABLE",imagery.status);}
 const browser=await chromium.launch({headless:true});const ctx=await browser.newContext({geolocation:{latitude:30.19,longitude:71.47},permissions:["geolocation"],acceptDownloads:true,viewport:{width:390,height:844}});
 const page=await ctx.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
 async function navigate(path,label){await page.getByRole("button",{name:"Open navigation"}).click();await page.locator("#primary-navigation").getByRole("link",{name:label,exact:true}).click();await page.waitForURL("**"+path);}
 for(const path of ["/","/scan","/report","/satellite","/crop-doctor","/crops","/crop-plan","/water","/markets","/workspace","/research","/guide","/privacy","/terms","/robots.txt","/sitemap.xml","/api/health"]){const res=await fetch(base+path);assert.equal(res.status,200,path);}

 // Block nonessential external presentation assets, not the live server data integrations.
 await page.route("**/*",route=>{const u=new URL(route.request().url());return u.origin===new URL(base).origin?route.continue():route.abort();});
 try{
 const mainResponse=await page.goto(base,{waitUntil:"domcontentloaded"});assert.match(mainResponse.headers()["content-security-policy"]||"",/default-src/);assert.ok(mainResponse.headers()["strict-transport-security"]);
  const guideResponse=await fetch(base+"/guide");assert.equal(guideResponse.status,200);const privacyResponse=await fetch(base+"/privacy");assert.equal(privacyResponse.status,200);const termsResponse=await fetch(base+"/terms");assert.equal(termsResponse.status,200);const robotsResponse=await fetch(base+"/robots.txt");assert.equal(robotsResponse.status,200);assert.match(await robotsResponse.text(),/sitemap\.xml/);const sitemapResponse=await fetch(base+"/sitemap.xml");assert.equal(sitemapResponse.status,200);const sitemapText=await sitemapResponse.text();assert.match(sitemapText,/farm-mind-two\.vercel\.app/);assert.match(sitemapText,/\/research/);const socialCard=await fetch(base+"/opengraph-image");assert.equal(socialCard.status,200);assert.match(socialCard.headers.get("content-type")||"",/image\/png/);
  await page.getByRole("button",{name:"Field tools",exact:true}).click();
  assert.equal(await page.locator(".tool-rows a").count(),4);
  await page.getByRole("button",{name:"Open navigation"}).click();
  await page.getByLabel("Find a tool or page").fill("Crop library");
  assert.equal(await page.locator("#primary-navigation").isVisible(),true);await page.locator("#primary-navigation").getByRole("link",{name:"Crop library"}).click();await page.waitForURL("**/crops");await page.getByLabel("Search crop library").waitFor();assert.equal(await page.getByRole("button",{name:"Open navigation"}).getAttribute("aria-expanded"),"false");assert.equal(await page.locator("#crop-select").count(),0);
  await page.goto(base+"/scan",{waitUntil:"domcontentloaded"});await page.locator("#crop-select").waitFor();
 await page.getByRole("button",{name:"Use my current location"}).click();
 await page.getByPlaceholder("30.19").waitFor();
 await page.waitForFunction(()=>Math.abs(Number(document.querySelector('input[placeholder="30.19"]').value)-30.19)<0.000001);
 await page.getByRole("button",{name:"Use this field pin"}).click();
 await page.locator("#crop-select").selectOption("Wheat");
 await page.getByRole("button",{name:"Personal crop profile",exact:false}).click();
 await page.locator('input[type="date"]').fill("2026-11-15");
 await page.getByPlaceholder("Enter variety if known").fill("Test variety");
 for(const [lat,lon] of [[30.19,71.47],[30.19,71.471],[30.191,71.471],[30.191,71.47]]){
  await page.getByLabel("Corner latitude").fill(String(lat));await page.getByLabel("Corner longitude").fill(String(lon));await page.getByRole("button",{name:"Add corner"}).click();
 }
 await page.getByRole("button",{name:"Save locally",exact:true}).click();await page.getByRole("button",{name:"Clear drawing"}).click();await page.getByRole("button",{name:"Load saved"}).click();
 const download=page.waitForEvent("download");await page.getByRole("button",{name:"Export GeoJSON"}).click();assert.equal((await download).suggestedFilename(),"farmmind-field.geojson");
 await page.getByRole("button",{name:"Use area in scan"}).click();
 assert.ok(Number(await page.locator('input[min="0.0001"]').inputValue())>0);
 await page.getByLabel("Name this field").fill("QA field");await page.getByRole("button",{name:"Save current field"}).click();
 await page.reload({waitUntil:"domcontentloaded"});await page.getByRole("button",{name:"Open field"}).click();
 assert.equal(await page.locator("#crop-select").inputValue(),"Wheat");
 if(await page.getByRole("button",{name:"Use this field pin"}).count())await page.getByRole("button",{name:"Use this field pin"}).click();
 // Reuse actual scan response to isolate UI workflow from a second upstream call.
 await page.route("**/api/scan",async route=>{const body=route.request().postDataJSON();await route.fulfill({json:{...scan,input:{...scan.input,...body}}});});
 await page.getByRole("button",{name:"Run deep scan"}).click();await page.locator("#scan-report").waitFor({timeout:15000});assert.equal(new URL(page.url()).pathname,"/report");assert.equal(await page.locator("#crop-select").count(),0);
 await page.getByRole("heading",{name:"What should I check today?"}).waitFor();
 if(scan.weather.forecast.length){
   await page.getByRole("button",{name:"Rain",exact:true}).click();
   assert.equal(await page.locator(".week").getAttribute("data-kind"),"rainMm");
   await page.getByRole("button",{name:"Reference ET",exact:true}).click();
   assert.equal(await page.locator(".week strong").count(),7);
 }
 const walk=page.locator(".field-walk");
 await walk.waitFor();
 assert.equal(await walk.locator(".walk-tabs button").count(),3);
 // Use the page screenshot only to exercise browser image processing.
 const sampleFile=await page.screenshot();
 for(let i=0;i<3;i++){
   await walk.locator('input[type="file"]').last().setInputFiles({name:"test.png",mimeType:"image/png",buffer:sampleFile});
   await walk.locator("img").waitFor();
   await walk.locator("select").selectOption({index:i+1});
   if(i<2)await walk.getByText(/Next stop/).click();
 }
 await page.reload({waitUntil:"domcontentloaded"});
 await walk.getByText("3 / 3 photos").waitFor();
 const sheet=page.waitForEvent("download");
 await walk.getByText("Save photo sheet").click();
 assert.ok((await sheet).suggestedFilename().endsWith(".jpg"));
 page.once("dialog",dialog=>dialog.accept());
 await walk.getByText("Clear walk").click();
 await walk.getByText("0 / 3 photos").waitFor();
 await page.reload({waitUntil:"domcontentloaded"});await page.locator("#scan-report").waitFor({timeout:15000});assert.match(await page.locator(".report-age").innerText(),/Restored from this browser tab/);
 await page.getByRole("button",{name:"Save observation",exact:true}).click();await page.getByText("Observation saved on this device.",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Save observation",exact:true}).click();await page.getByText("This observation is already saved.",{exact:true}).waitFor();
 await navigate("/history","Field history");await page.locator(".history-record").waitFor();assert.equal(await page.locator(".history-record").count(),1);
 await page.reload({waitUntil:"domcontentloaded"});await page.locator(".history-record").waitFor();const historyDownload=page.waitForEvent("download");await page.getByRole("button",{name:"Export history backup"}).click();assert.equal((await historyDownload).suggestedFilename(),"farmmind-field-history.json");
 await navigate("/report","Field report");await page.getByRole("link",{name:"Crop plan & journal"}).click();await page.waitForURL("**/crop-plan");
 await page.getByRole("tab",{name:"Growth stages"}).click();assert.ok(await page.locator(".crop-stage-detail").count()>0);
 await page.getByRole("tab",{name:"Field journal"}).click();
 await page.locator(".crop-journal-task-list input").first().check();await page.getByRole("button",{name:"Reset checklist"}).click();assert.equal(await page.locator(".crop-journal-task-list input").first().isChecked(),false);await page.locator(".crop-journal-task-list input").first().check();
 await page.locator(".crop-journal-entry textarea").fill("Automated test observation");await page.getByRole("button",{name:"Save field observation"}).click();
 await page.getByText("Automated test observation",{exact:true}).waitFor();
 await navigate("/scan","Field scan");
 await page.unroute("**/api/scan");await page.route("**/api/scan",route=>route.fulfill({status:503,json:{error:"Test provider unavailable"}}));
 await page.getByRole("button",{name:"Run deep scan"}).click();await page.getByText("Test provider unavailable",{exact:true}).waitFor();await page.getByRole("link",{name:"Open your previous dated report"}).click();await page.locator("#scan-report").waitFor();
 await page.unroute("**/api/scan");await page.route("**/api/scan",async route=>{const body=route.request().postDataJSON();await route.fulfill({json:{...scan,input:{...scan.input,...body}}});});
 await navigate("/water","Water planner");
 await page.getByLabel("Crop coefficient (Kc)").fill("1.1");
 await page.getByLabel("Effective rainfall (mm, optional)").fill("0");
 await navigate("/report","Field report");
 await page.evaluate(()=>{window.print=()=>{window.__printed=true;};});
 await page.getByRole("button",{name:"Print / save PDF"}).click();assert.equal(await page.evaluate(()=>window.__printed),true);
 await navigate("/scan","Field scan");
 await page.locator("#crop-select").selectOption("Rice");await page.locator("#scan-report").waitFor({state:"detached"});
 await navigate("/crop-plan","Crop plan");await page.getByText("Crop reference and field journal are available without a scan.",{exact:false}).waitFor();await page.getByRole("tab",{name:"Field journal"}).click();await navigate("/scan","Field scan");
 await page.getByRole("button",{name:"Open field"}).click();await page.getByRole("button",{name:"Use this field pin"}).click();await page.getByRole("button",{name:"Run deep scan"}).click();await page.locator("#scan-report").waitFor();await navigate("/crop-plan","Crop plan");await page.getByRole("tab",{name:"Field journal"}).click();await page.getByText("Automated test observation",{exact:true}).waitFor();
 await page.getByRole("button",{name:"Delete field note"}).click();await page.getByText("Automated test observation",{exact:true}).waitFor({state:"detached"});
 await navigate("/crops","Crop library");
 await page.getByLabel("Search crop library").fill("mango");await page.getByRole("button",{name:"Use Mango in field scanner"}).click();await page.waitForURL("**/scan");assert.equal(await page.locator("#crop-select").inputValue(),"Mango");
 await navigate("/satellite","Satellite imagery");await page.locator(".satellite-module").waitFor();assert.equal(await page.locator(".photo-module").count(),0);
 await navigate("/crop-doctor","Crop doctor");await page.locator(".photo-module").waitFor();assert.equal(await page.locator(".satellite-module").count(),0);
 await page.locator('.photo-module input[type="file"]').setInputFiles({name:"test.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2QAAAAASUVORK5CYII=","base64")});
 await page.getByAltText("Selected crop photograph preview").waitFor();
 await page.getByRole("button",{name:"Review crop photograph"}).click();await page.locator(".photo-error").waitFor();assert.match(await page.locator(".photo-error").innerText(),/not configured/);await page.getByLabel("Guided crop inspection",{exact:true}).waitFor();
 await navigate("/workspace","My workspace");await page.getByRole("button",{name:"Clear active field"}).click();await page.waitForURL("**/scan");assert.equal(await page.locator("#crop-select").inputValue(),"");
 assert.deepEqual(errors,[]);
 console.log("BROWSER PASS: GPS, boundaries, GeoJSON, fieldbook, scan report, crop stages, journal, water inputs, print action, crop search, photo preview and missing-key handling.");
 }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
