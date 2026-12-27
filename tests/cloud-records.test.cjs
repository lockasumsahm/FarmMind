const {test}=require("node:test");
const assert=require("node:assert/strict");
const ts=require("typescript");
const fs=require("node:fs");
const mod={exports:{}};
new Function("module","exports",ts.transpileModule(fs.readFileSync("lib/cloud-records.ts","utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(mod,mod.exports);
const {snapshotRecords,validateSnapshot}=mod.exports;
test("backup excludes authentication tokens and unrelated browser data",()=>{
 const data={"farmmind-auth-v1":"secret","farmmind.saved-fields.v1":"[]","farmmind.boundary:30,71":"[]","unrelated":"x"};
 const keys=Object.keys(data);
 const snapshot=snapshotRecords({length:keys.length,key:i=>keys[i],getItem:k=>data[k]??null});
 assert.deepEqual(Object.keys(snapshot.records),["farmmind.saved-fields.v1","farmmind.boundary:30,71"]);
 assert.deepEqual(validateSnapshot(snapshot),snapshot);
});
test("restore rejects unknown keys, malformed JSON and excessive data",()=>{
 assert.equal(validateSnapshot({version:1,records:{"farmmind-auth-v1":"[]"}}),null);
 assert.equal(validateSnapshot({version:1,records:{"farmmind.saved-fields.v1":"bad"}}),null);
 assert.equal(validateSnapshot({version:1,records:{"farmmind.saved-fields.v1":JSON.stringify(["x".repeat(800000)])}}),null);
});

test("reject malformed field and journal records",()=>{
 assert.equal(validateSnapshot({version:1,records:{"farmmind.saved-fields.v1":JSON.stringify([{name:"bad"}])}}),null);
 assert.equal(validateSnapshot({version:1,records:{"farmmind.crop-journal.v1:30,71:wheat":JSON.stringify([{id:"1",category:"note",note:"x",createdAt:"invalid"}])}}),null);
});
test("restores matching keys and rolls back on storage failure",()=>{
 const {restoreSnapshot}=mod.exports;
 const data=new Map([["farmmind.saved-fields.v1","[]"],["other","keep"]]);
 const store={getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(k.startsWith("farmmind.boundary:"))throw Error("quota");data.set(k,v)},removeItem:k=>data.delete(k)};
 const snapshot={version:1,records:{"farmmind.saved-fields.v1":JSON.stringify([{id:"1",name:"Test",crop:"Wheat",latitude:30,longitude:71,savedAt:"2026-12-27T00:00:00Z"}]),"farmmind.boundary:30,71":"[]"}};
 assert.throws(()=>restoreSnapshot(store,snapshot),/preserved/);
 assert.equal(data.get("farmmind.saved-fields.v1"),"[]");assert.equal(data.get("other"),"keep");
 assert.equal(restoreSnapshot(store,{version:1,records:{"farmmind.saved-fields.v1":"[]"}}),1);
});
