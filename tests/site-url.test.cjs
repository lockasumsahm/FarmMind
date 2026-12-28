const {test}=require("node:test");
const assert=require("node:assert/strict");
const ts=require("typescript");
const fs=require("node:fs");
const path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"..","lib/site-url.ts"),"utf8");
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};
new Function("require","module","exports",compiled)(require,mod,mod.exports);
const {getSiteUrl}=mod.exports;
function withEnv(values,fn){
 const keys=["NEXT_PUBLIC_SITE_URL","VERCEL_PROJECT_PRODUCTION_URL","NODE_ENV"];
 const old=Object.fromEntries(keys.map(key=>[key,process.env[key]]));
 try{for(const key of keys){if(Object.prototype.hasOwnProperty.call(values,key))process.env[key]=values[key];else delete process.env[key];}return fn();}
 finally{for(const key of keys){if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key];}}
}
test("explicit canonical URL takes precedence",()=>{
 withEnv({NEXT_PUBLIC_SITE_URL:"https://research.example.org",VERCEL_PROJECT_PRODUCTION_URL:"farm-mind-two.vercel.app",NODE_ENV:"production"},()=>{
  assert.equal(getSiteUrl().toString(),"https://research.example.org/");
 });
});
test("Vercel production hostname is used when no explicit URL is set",()=>{
 withEnv({VERCEL_PROJECT_PRODUCTION_URL:"farm-mind-two.vercel.app",NODE_ENV:"production"},()=>{
  assert.equal(getSiteUrl().toString(),"https://farm-mind-two.vercel.app/");
 });
});
test("repository homepage fallback keeps sitemap and canonical metadata available",()=>{
 withEnv({NODE_ENV:"production"},()=>{
  assert.equal(getSiteUrl().toString(),"https://farm-mind-two.vercel.app/");
 });
});
test("invalid explicit canonical URL fails closed instead of silently choosing another host",()=>{
 withEnv({NEXT_PUBLIC_SITE_URL:"http://bad.example",VERCEL_PROJECT_PRODUCTION_URL:"farm-mind-two.vercel.app",NODE_ENV:"production"},()=>{
  assert.equal(getSiteUrl(),null);
 });
});
