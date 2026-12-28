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
const {consumeMemoryRateLimit,readRequestBytes,rateLimitResponse,sameOriginRequest}=load("lib/http-security.ts");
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

test("strict production mode fails closed when shared rate limiting is unavailable",async()=>{
 const previous={node:process.env.NODE_ENV,strict:process.env.REQUIRE_DISTRIBUTED_RATE_LIMITING,url:process.env.UPSTASH_REDIS_REST_URL,token:process.env.UPSTASH_REDIS_REST_TOKEN};
 process.env.NODE_ENV="production";process.env.REQUIRE_DISTRIBUTED_RATE_LIMITING="true";
 delete process.env.UPSTASH_REDIS_REST_URL;delete process.env.UPSTASH_REDIS_REST_TOKEN;
 try{
  const response=await rateLimitResponse(new Request("https://example.test/api/scan"),{bucket:"strict-test",limit:2,windowMs:1000});
  assert.equal(response.status,503);
  assert.match((await response.json()).error,/temporarily unavailable/);
 }finally{
  if(previous.node===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previous.node;
  if(previous.strict===undefined)delete process.env.REQUIRE_DISTRIBUTED_RATE_LIMITING;else process.env.REQUIRE_DISTRIBUTED_RATE_LIMITING=previous.strict;
  if(previous.url===undefined)delete process.env.UPSTASH_REDIS_REST_URL;else process.env.UPSTASH_REDIS_REST_URL=previous.url;
  if(previous.token===undefined)delete process.env.UPSTASH_REDIS_REST_TOKEN;else process.env.UPSTASH_REDIS_REST_TOKEN=previous.token;
 }
});

test("production rate limiting does not trust spoofable X-Forwarded-For values",async()=>{
 const previous={node:process.env.NODE_ENV,strict:process.env.REQUIRE_DISTRIBUTED_RATE_LIMITING,url:process.env.UPSTASH_REDIS_REST_URL,token:process.env.UPSTASH_REDIS_REST_TOKEN};
 process.env.NODE_ENV="production";process.env.REQUIRE_DISTRIBUTED_RATE_LIMITING="false";
 delete process.env.UPSTASH_REDIS_REST_URL;delete process.env.UPSTASH_REDIS_REST_TOKEN;
 try{
  const policy={bucket:"spoofed-forwarded-test",limit:1,windowMs:60_000};
  const first=await rateLimitResponse(new Request("https://example.test/api/scan",{headers:{"x-forwarded-for":"198.51.100.10"}}),policy);
  const second=await rateLimitResponse(new Request("https://example.test/api/scan",{headers:{"x-forwarded-for":"203.0.113.20"}}),policy);
  assert.equal(first,null);
  assert.equal(second.status,429,"untrusted forwarding headers must not create separate production identities");
 }finally{
  if(previous.node===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previous.node;
  if(previous.strict===undefined)delete process.env.REQUIRE_DISTRIBUTED_RATE_LIMITING;else process.env.REQUIRE_DISTRIBUTED_RATE_LIMITING=previous.strict;
  if(previous.url===undefined)delete process.env.UPSTASH_REDIS_REST_URL;else process.env.UPSTASH_REDIS_REST_URL=previous.url;
  if(previous.token===undefined)delete process.env.UPSTASH_REDIS_REST_TOKEN;else process.env.UPSTASH_REDIS_REST_TOKEN=previous.token;
 }
});

test("same-origin guard blocks cross-site browser requests and allows app and non-browser requests",()=>{
 assert.equal(sameOriginRequest(new Request("https://internal:3000/api/scan",{headers:{origin:"https://farmmind.example","x-forwarded-host":"farmmind.example","x-forwarded-proto":"https"}})),true);
 assert.equal(sameOriginRequest(new Request("https://farmmind.example/api/scan",{headers:{origin:"https://attacker.example"}})),false);
 assert.equal(sameOriginRequest(new Request("https://farmmind.example/api/scan",{headers:{origin:"null"}})),false);
 assert.equal(sameOriginRequest(new Request("https://farmmind.example/api/scan")),true);
 assert.equal(sameOriginRequest(new Request("https://farmmind.example/api/scan",{headers:{"sec-fetch-site":"cross-site"}})),false);
});
