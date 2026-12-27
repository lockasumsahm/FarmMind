const assert=require("node:assert/strict");
const base=process.env.BASE_URL||"http://127.0.0.1:3000";
async function main(){
 const response=await fetch(base+"/api/account-config");
 assert.equal(response.status,200);
 const config=await response.json();
 assert.equal(config.configured,true);
 assert.ok(config.key.startsWith("sb_publishable_"));
 assert.ok(config.url.startsWith("https://"));
 assert.equal(config.authEmailsEnabled,true,"CI build must exercise account email flows with the explicit test flag.");
 const anonymous=await fetch(config.url+"/rest/v1/farmmind_records?select=id",{headers:{apikey:config.key},signal:AbortSignal.timeout(12000)});
 assert.ok([401,403].includes(anonymous.status),"Anonymous access must be rejected, got "+anonymous.status);
 console.log("CLOUD SECURITY PASS: public configuration resolves and anonymous data access is denied.");
 const {chromium}=require("playwright");
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(base+"/#workspace",{waitUntil:"domcontentloaded"});
  const section=page.locator("#workspace");
  await section.getByRole("heading",{name:"Sign in to FarmMind"}).waitFor({timeout:20000});
  await section.getByRole("button",{name:"Create an account"}).click();
  await section.getByRole("heading",{name:"Create your account"}).waitFor();
  await section.getByRole("button",{name:"Back to sign in"}).click();
  await section.getByRole("button",{name:"Forgot password?"}).click();
  await section.getByRole("heading",{name:"Reset your password"}).waitFor();
  await page.evaluate(()=>localStorage.setItem("farmmind.saved-fields.v1","[]"));
  const downloading=page.waitForEvent("download");
  await section.getByRole("button",{name:"Export local backup"}).click();
  const file=await downloading;
  assert.ok(file.suggestedFilename().startsWith("farmmind-workspace-"));
  page.once("dialog",dialog=>dialog.accept());
  const reloaded=page.waitForNavigation({waitUntil:"domcontentloaded"});
  await section.getByLabel("Import local backup").setInputFiles({name:"farmmind-backup.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({version:1,records:{"farmmind.saved-fields.v1":JSON.stringify([{id:"backup-test",name:"Restored test field",crop:"Wheat",latitude:30.19,longitude:71.47,savedAt:"2026-12-27T00:00:00Z"}])}}))});
  await reloaded;
  await page.getByText("Restored test field",{exact:true}).waitFor();
  console.log("LOCAL BACKUP PASS: unauthenticated workspace exports and restores valid local fields.");
  console.log("ACCOUNT UI PASS: sign-in, registration and password reset forms render and navigate.");
 }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
