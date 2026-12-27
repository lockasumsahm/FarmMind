import type {FarmScan} from "./farmmind";
export const HISTORY_KEY="farmmind.field-history.v1";
export const HISTORY_LIMIT=40;
const FIELDS="farmmind.saved-fields.v1";
const BOUNDARY="farmmind.boundary:";
const JOURNAL="farmmind.crop-journal.v1:";
export function isFarmRecordKey(key:string):boolean {
  return key===HISTORY_KEY || key===FIELDS || key.startsWith(BOUNDARY) || key.startsWith(JOURNAL);
}
export type LocalSnapshot={version:1;records:Record<string,string>};
const str=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
const num=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
const date=(v:unknown)=>typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v));
function object(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==="object"&&!Array.isArray(v);}
function validRecord(key:string,value:unknown):boolean {
  if(key===HISTORY_KEY)return validateHistory(value)!==null;
  if(!Array.isArray(value))return false;
  if(key===FIELDS)return value.length<=12&&value.every(v=>object(v)&&str(v.id,100)&&str(v.name,300)&&str(v.crop,100)&&num(v.latitude,-60,60)&&num(v.longitude,-180,180)&&date(v.savedAt)&&["variety","soilTexture","irrigationMethod","plantingDate"].every(k=>v[k]===undefined||str(v[k],160))&&(v.areaAcres===undefined||v.areaAcres===null||num(v.areaAcres,0,1000000)));
  if(key.startsWith(BOUNDARY))return value.length<=100&&value.every(v=>object(v)&&num(v.lat,-60,60)&&num(v.lon,-180,180));
  if(key.endsWith(":tasks"))return value.length<=500&&value.every(v=>str(v,1000));
  return value.length<=50&&value.every(v=>object(v)&&str(v.id,100)&&str(v.category,100)&&str(v.note,10000)&&date(v.createdAt));
}
export function snapshotRecords(storage:Pick<Storage,"length"|"key"|"getItem">):LocalSnapshot {
  const records:Record<string,string>={};
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);
    if(!key||!isFarmRecordKey(key))continue;
    const value=storage.getItem(key);
    if(value!==null)records[key]=value;
  }
  return {version:1,records};
}
export function validateSnapshot(value:unknown):LocalSnapshot|null {
  if(!object(value)||value.version!==1||!object(value.records))return null;
  const entries=Object.entries(value.records);
  if(entries.length>500)return null;
  let size=0;
  const validated:Record<string,string>={};
  for(const [key,record] of entries){
    if(!isFarmRecordKey(key)||key.length>300||typeof record!=="string")return null;
    size+=new TextEncoder().encode(key+record).byteLength;
    if(size>750000)return null;
    try{if(!validRecord(key,JSON.parse(record)))return null;}catch{return null;}
    validated[key]=record;
  }
  return {version:1,records:validated};
}
type WritableStorage=Pick<Storage,"getItem"|"setItem"|"removeItem">;
export function restoreSnapshot(storage:WritableStorage,value:unknown):number {
  const snapshot=validateSnapshot(value);
  if(!snapshot)throw Error("Invalid or unsupported FarmMind backup.");
  const entries=Object.entries(snapshot.records);
  const previous=entries.map(([key])=>[key,storage.getItem(key)] as const);
  const written:string[]=[];
  try {
    for(const [key,record] of entries){storage.setItem(key,record);written.push(key);}
  } catch {
    let rollbackFailed=false;
    for(const key of written.reverse()){
      const prior=previous.find(([k])=>k===key)?.[1]??null;
      try{if(prior===null)storage.removeItem(key);else storage.setItem(key,prior);}catch{rollbackFailed=true;}
    }
    throw Error(rollbackFailed?"Browser storage failed and rollback was incomplete. Check your local records.":"Browser storage is full or unavailable. Previous local records were preserved.");
  }
  return entries.length;
}


// Compact, user-saved observations. This is an archive, never a current forecast.
export type HistoryEntry={
  id:string; place:string; generatedAt:string; latitude:number; longitude:number;
  crop:string; plantingDate:string|null; variety:string|null;
  boundary:Array<{lat:number;lon:number}>|null;
  ndvi:number|null; ndviDate:string|null; ndviSource:string|null;
  moisture:number|null; moistureDate:string|null;
  availableSources:number;
};
const nullableText=(v:unknown,max:number)=>v===null||str(v,max);
const nullableNum=(v:unknown,min:number,max:number)=>v===null||num(v,min,max);
const nullableDate=(v:unknown)=>v===null||date(v);
export function validateHistory(value:unknown):HistoryEntry[]|null {
  if(!Array.isArray(value)||value.length>HISTORY_LIMIT)return null;
  const ids=new Set<string>();
  for(const e of value){
    if(!object(e)||!str(e.id,100)||!e.id||ids.has(e.id)||!str(e.place,300)||!date(e.generatedAt)||!num(e.latitude,-60,60)||!num(e.longitude,-180,180)||!str(e.crop,40)||!e.crop.trim()||!nullableDate(e.plantingDate)||!nullableText(e.variety,80))return null;
    if(e.boundary!==null&&(!Array.isArray(e.boundary)||e.boundary.length<3||e.boundary.length>100||!e.boundary.every(p=>object(p)&&num(p.lat,-60,60)&&num(p.lon,-180,180))))return null;
    if(!nullableNum(e.ndvi,-1,1)||!nullableDate(e.ndviDate)||!nullableText(e.ndviSource,200)||!nullableNum(e.moisture,0,1)||!nullableDate(e.moistureDate)||!num(e.availableSources,0,5)||!Number.isInteger(e.availableSources))return null;
    if(e.ndvi!==null&&(!e.ndviDate||!e.ndviSource)||e.moisture!==null&&!e.moistureDate)return null;
    ids.add(e.id);
  }
  return value as HistoryEntry[];
}
export function readHistory(raw:string|null):HistoryEntry[]{
  if(raw===null)return [];
  if(raw.length>500000)throw Error("Field history is too large.");
  let parsed:unknown;
  try{parsed=JSON.parse(raw);}catch{throw Error("Field history is damaged. Export your browser records before replacing it.");}
  const entries=validateHistory(parsed);
  if(!entries)throw Error("Field history is invalid. Existing records have not been changed.");
  return entries;
}
export function fieldIdentity(e:HistoryEntry):string{
  return JSON.stringify([e.latitude,e.longitude,e.crop.trim().toLowerCase(),e.plantingDate,e.variety?.trim().toLowerCase()??null,e.boundary]);
}
export function makeHistoryEntry(scan:FarmScan,place:string):HistoryEntry{
  const s=scan.input;
  const vegetation=scan.sources.find(v=>v.id==="ndvi"&&v.status!=="unavailable");
  const ndvi=vegetation&&scan.vegetation.latestDate&&scan.vegetation.latest!==null?scan.vegetation.latest:null;
  const water=scan.sources.find(v=>v.id==="wapor"&&v.status!=="unavailable");
  const moisture=water&&scan.wapor.date&&scan.wapor.relativeSoilMoistureFraction!==null?scan.wapor.relativeSoilMoistureFraction:null;
  // Stable key makes repeated saves idempotent; include the field and report generation time.
  const entry:HistoryEntry={id:crypto.randomUUID(),place:place.slice(0,300),generatedAt:scan.generatedAt,latitude:s.latitude,longitude:s.longitude,crop:s.crop,plantingDate:s.plantingDate,variety:s.variety,boundary:s.boundary,ndvi,ndviDate:ndvi===null?null:scan.vegetation.latestDate,ndviSource:ndvi===null?null:vegetation!.name,moisture,moistureDate:moisture===null?null:scan.wapor.date,availableSources:scan.dataCoverage.availableSources};
  if(!validateHistory([entry]))throw Error("This scan cannot be archived because its reading metadata is incomplete.");
  return entry;
}
export function saveHistory(storage:Pick<Storage,"getItem"|"setItem">,entry:HistoryEntry):"saved"|"duplicate"{
  if(!validateHistory([entry]))throw Error("Invalid field observation.");
  const entries=readHistory(storage.getItem(HISTORY_KEY));
  if(entries.some(e=>e.generatedAt===entry.generatedAt&&fieldIdentity(e)===fieldIdentity(entry)))return "duplicate";
  if(entries.length>=HISTORY_LIMIT)throw Error("History is full. Export your local backup, then remove an older record before saving.");
  const next=[entry,...entries];
  const raw=JSON.stringify(next);
  if(raw.length>500000)throw Error("Field history storage limit reached. Export a backup before removing older entries.");
  storage.setItem(HISTORY_KEY,raw);
  return "saved";
}
export function compareVegetation(older:HistoryEntry,newer:HistoryEntry):{delta:number|null;reason:string}{
  if(fieldIdentity(older)!==fieldIdentity(newer))return {delta:null,reason:"Different field, crop, planting date, variety or boundary. Compare matching field records."};
  if(older.ndvi===null||newer.ndvi===null||!older.ndviDate||!newer.ndviDate||!older.ndviSource||!newer.ndviSource)return {delta:null,reason:"One or both satellite observations are unavailable."};
  if(older.ndviSource!==newer.ndviSource)return {delta:null,reason:"Satellite products or resolutions differ. A numerical change would be misleading."};
  if(Date.parse(newer.ndviDate)<=Date.parse(older.ndviDate))return {delta:null,reason:"No newer satellite observation in the later saved scan."};
  if(Date.parse(newer.generatedAt)<=Date.parse(older.generatedAt))return {delta:null,reason:"Select two records in chronological order."};
  return {delta:newer.ndvi-older.ndvi,reason:"Change in the reported vegetation index, not a change in crop-health score. Check crop stage, field conditions and clear-pixel coverage."};
}

export type SavedFieldRecord={id:string;name:string;latitude:number;longitude:number;crop:string;savedAt:string;variety?:string;soilTexture?:string;irrigationMethod?:string;plantingDate?:string;areaAcres?:number|null};
export const FIELD_BOOK_KEY=FIELDS;
export const FIELD_BOOK_LIMIT=12;
export function readFieldBook(raw:string|null):SavedFieldRecord[]{
 if(raw===null)return [];
 let parsed:unknown;
 try{parsed=JSON.parse(raw);}catch{throw Error("Saved fields are damaged. Existing records have not been changed.");}
 if(!validRecord(FIELDS,parsed))throw Error("Saved field details are invalid. Existing records have not been changed.");
 return parsed as SavedFieldRecord[];
}
export function saveFieldBook(storage:Pick<Storage,"getItem"|"setItem">,field:SavedFieldRecord):{fields:SavedFieldRecord[];updated:boolean}{
 if(!validRecord(FIELDS,[field])||!field.crop.trim())throw Error("Check the field coordinates and optional crop details before saving.");
 const current=readFieldBook(storage.getItem(FIELDS));
 const match=current.find(e=>e.latitude===field.latitude&&e.longitude===field.longitude&&e.crop===field.crop&&e.name===field.name);
 if(!match&&current.length>=FIELD_BOOK_LIMIT)throw Error("Your field book is full (12 fields). Export a backup or remove an existing field before adding another.");
 const next=[{...field,id:match?.id??field.id},...current.filter(e=>e.id!==match?.id)];
 storage.setItem(FIELDS,JSON.stringify(next));
 return {fields:next,updated:!!match};
}
export function removeFieldBook(storage:Pick<Storage,"getItem"|"setItem">,id:string):SavedFieldRecord[]{
 const next=readFieldBook(storage.getItem(FIELDS)).filter(e=>e.id!==id);
 storage.setItem(FIELDS,JSON.stringify(next));
 return next;
}
