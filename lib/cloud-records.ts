export function isFarmRecordKey(key:string):boolean {
  return key==="farmmind.saved-fields.v1" ||
    key.startsWith("farmmind.boundary:") ||
    key.startsWith("farmmind.crop-journal.v1:");
}

export type LocalSnapshot={version:1;records:Record<string,string>};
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
  if(!value||typeof value!=="object")return null;
  const snapshot=value as Partial<LocalSnapshot>;
  if(snapshot.version!==1||!snapshot.records||typeof snapshot.records!=="object"||Array.isArray(snapshot.records))return null;
  const entries=Object.entries(snapshot.records);
  if(entries.length>500)return null;
  let size=0;
  for(const [key,record] of entries){
    if(!isFarmRecordKey(key)||key.length>300||typeof record!=="string")return null;
    size+=new TextEncoder().encode(key+record).byteLength;
    if(size>750000)return null;
    try{if(!Array.isArray(JSON.parse(record)))return null;}catch{return null;}
  }
  return {version:1,records:Object.fromEntries(entries)};
}
