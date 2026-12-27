const FIELDS="farmmind.saved-fields.v1";
const BOUNDARY="farmmind.boundary:";
const JOURNAL="farmmind.crop-journal.v1:";
export function isFarmRecordKey(key:string):boolean {
  return key===FIELDS || key.startsWith(BOUNDARY) || key.startsWith(JOURNAL);
}
export type LocalSnapshot={version:1;records:Record<string,string>};
const str=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
const num=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
const date=(v:unknown)=>typeof v==="string"&&v.length<=40&&Number.isFinite(Date.parse(v));
function object(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==="object"&&!Array.isArray(v);}
function validRecord(key:string,value:unknown):boolean {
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
