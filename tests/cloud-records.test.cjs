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


const {HISTORY_KEY,HISTORY_LIMIT,readHistory,saveHistory,compareVegetation,fieldIdentity}=mod.exports;
// Synthetic records are test fixtures only. The application saves actual scan values.
const record={id:"a",place:"Test",generatedAt:"2026-12-01T12:00:00Z",latitude:30.19,longitude:71.47,crop:"Wheat",plantingDate:"2026-11-15",variety:null,boundary:null,ndvi:.3,ndviDate:"2026-11-30",ndviSource:"Sentinel-2 L2A NDVI (10 m)",moisture:.5,moistureDate:"2026-11-30",availableSources:5};
const newer={...record,id:"b",generatedAt:"2026-12-10T12:00:00Z",ndvi:.4,ndviDate:"2026-12-09"};
test("history stores actual fields, deduplicates a report, and validates backups",()=>{
 const data=new Map();const store={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 assert.equal(saveHistory(store,record),"saved");
 assert.equal(saveHistory(store,{...record,id:"duplicate"}),"duplicate");
 assert.equal(readHistory(data.get(HISTORY_KEY)).length,1);
 assert.ok(validateSnapshot({version:1,records:{[HISTORY_KEY]:data.get(HISTORY_KEY)}}));
 assert.equal(validateSnapshot({version:1,records:{[HISTORY_KEY]:JSON.stringify([{...record,ndvi:1.5}])}}),null);
 assert.throws(()=>readHistory("{"),/damaged/);
});
test("history rejects missing provenance, invalid dates and out-of-range values",()=>{
 for(const patch of [{ndviDate:null},{ndviSource:null},{latitude:91},{moisture:1.1},{generatedAt:"invalid"},{availableSources:6}]){
  assert.equal(validateSnapshot({version:1,records:{[HISTORY_KEY]:JSON.stringify([{...record,...patch}])}}),null);
 }
});
test("same-field comparison requires new observation dates and matching products",()=>{
 assert.ok(Math.abs(compareVegetation(record,newer).delta-.1)<1e-9);
 for(const patch of [{ndviDate:record.ndviDate},{ndviDate:"2026-11-29"},{ndviSource:"NASA MODIS NDVI fallback (250 m)"},{ndvi:null},{crop:"Rice"},{latitude:31},{plantingDate:"2026-11-16"},{boundary:[{lat:30,lon:71},{lat:30,lon:72},{lat:31,lon:72}]}]){
  assert.equal(compareVegetation(record,{...newer,...patch}).delta,null);
 }
 assert.equal(compareVegetation(newer,record).delta,null);
});
test("history limit and storage failure never silently discard older records",()=>{
 const full=Array.from({length:HISTORY_LIMIT},(_,i)=>({...record,id:String(i),generatedAt:new Date(Date.parse(record.generatedAt)+i*1000).toISOString()}));
 const raw=JSON.stringify(full);const store={getItem:()=>raw,setItem:()=>{throw Error("must not write")}};
 assert.throws(()=>saveHistory(store,newer),/History is full/);
 assert.throws(()=>saveHistory({getItem:()=>null,setItem:()=>{throw Error("quota")}},record),/quota/);
});

const {FIELD_BOOK_KEY,FIELD_BOOK_LIMIT,readFieldBook,saveFieldBook,removeFieldBook}=mod.exports;
test("field book never silently evicts an existing farm",()=>{
 const fields=Array.from({length:FIELD_BOOK_LIMIT},(_,i)=>({id:String(i),name:"Field "+i,latitude:30,longitude:71,crop:"Wheat",savedAt:"2026-12-27T00:00:00Z"}));
 const map=new Map([[FIELD_BOOK_KEY,JSON.stringify(fields)]]);
 const store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 assert.throws(()=>saveFieldBook(store,{...fields[0],id:"new",name:"New field"}),/full/);
 assert.deepEqual(readFieldBook(map.get(FIELD_BOOK_KEY)),fields);
 const result=saveFieldBook(store,{...fields[0],id:"new",variety:"Updated"});
 assert.equal(result.updated,true);assert.equal(result.fields.length,FIELD_BOOK_LIMIT);assert.equal(result.fields[0].id,fields[0].id);
 assert.equal(removeFieldBook(store,fields[1].id).length,FIELD_BOOK_LIMIT-1);
});
test("field book does not overwrite invalid or corrupted saved records",()=>{
 for(const raw of ["{",JSON.stringify([{id:"x",latitude:NaN}])]){
  const store={getItem:()=>raw,setItem:()=>{assert.fail("must not overwrite")}};
  assert.throws(()=>saveFieldBook(store,{id:"test",name:"Test",latitude:30,longitude:71,crop:"Wheat",savedAt:"2026-12-27T00:00:00Z"}),/damaged|invalid/);
 }
});
