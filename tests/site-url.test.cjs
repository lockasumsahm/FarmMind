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

test("canonical site URL accepts a clean HTTPS origin",()=>{
 const previous={node:process.env.NODE_ENV,url:process.env.NEXT_PUBLIC_SITE_URL};
 process.env.NODE_ENV="production";process.env.NEXT_PUBLIC_SITE_URL="https://farmmind.example/";
 try{assert.equal(getSiteUrl()?.toString(),"https://farmmind.example/");}
 finally{if(previous.node===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previous.node;if(previous.url===undefined)delete process.env.NEXT_PUBLIC_SITE_URL;else process.env.NEXT_PUBLIC_SITE_URL=previous.url;}
});
test("production canonical URL rejects HTTP, credentials and paths",()=>{
 const previous={node:process.env.NODE_ENV,url:process.env.NEXT_PUBLIC_SITE_URL};
 process.env.NODE_ENV="production";
 try{
  process.env.NEXT_PUBLIC_SITE_URL="http://farmmind.example";assert.equal(getSiteUrl(),null);
  process.env.NEXT_PUBLIC_SITE_URL="https://user:pass@farmmind.example";assert.equal(getSiteUrl(),null);
  process.env.NEXT_PUBLIC_SITE_URL="https://farmmind.example/app";assert.equal(getSiteUrl(),null);
 }finally{if(previous.node===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previous.node;if(previous.url===undefined)delete process.env.NEXT_PUBLIC_SITE_URL;else process.env.NEXT_PUBLIC_SITE_URL=previous.url;}
});
