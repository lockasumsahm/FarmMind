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
