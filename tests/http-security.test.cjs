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
const {consumeMemoryRateLimit,readRequestBytes}=load("lib/http-security.ts");
test("rate limits are isolated by identity and reset at the window boundary",()=>{
 const policy={bucket:"unit",limit:2,windowMs:1000};
 assert.equal(consumeMemoryRateLimit("user-a",policy,1000).allowed,true);
 assert.equal(consumeMemoryRateLimit("user-a",policy,1001).allowed,true);
 const blocked=consumeMemoryRateLimit("user-a",policy,1002);
 assert.equal(blocked.allowed,false);assert.equal(blocked.remaining,0);
 assert.equal(consumeMemoryRateLimit("user-b",policy,1002).allowed,true);
 assert.equal(consumeMemoryRateLimit("user-a",policy,2000).allowed,true);
});
test("bounded request reader accepts small bodies and rejects oversized streams",async()=>{
 const small=new Request("https://example.test",{method:"POST",body:"{\"ok\":true}"});
 const bytes=await readRequestBytes(small,32);
 assert.equal(new TextDecoder().decode(bytes),"{\"ok\":true}");
 const large=new Request("https://example.test",{method:"POST",body:"x".repeat(128)});
 assert.equal(await readRequestBytes(large,32),null);
});
