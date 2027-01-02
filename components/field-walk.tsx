"use client";
import {useEffect,useRef,useState} from "react";
import {Camera, Download, LocateFixed, ImagePlus} from "lucide-react";
import type {FarmScan} from "@/lib/farmmind";
import {metres,type WalkStop} from "@/lib/walk";

type Entry={photo?:string;seen?:string;note?:string;added?:string};
const key="farmmind.walk.v1";
const manual=["Typical plants","Area of concern","Another part of the field"];
const observations=["Looks typical","Yellowing","Wilting","Spots or holes","Uneven growth","Standing water","Other / unsure"];
const coords=(p:WalkStop)=>p.lat.toFixed(6)+", "+p.lon.toFixed(6);
const reading=(p:WalkStop)=>p.ndvi===null?"Manual check":"Sentinel-2 NDVI "+p.ndvi.toFixed(3)+" · "+p.date;

async function compress(file:File){
  if(!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type)||file.size>20*1024*1024)throw Error();
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=url;await image.decode();
    if(image.naturalWidth*image.naturalHeight>65000000)throw Error();
    const scale=Math.min(1,1080/Math.max(image.naturalWidth,image.naturalHeight));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
    const context=canvas.getContext("2d");if(!context)throw Error();
    context.drawImage(image,0,0,canvas.width,canvas.height);
    const jpeg=canvas.toDataURL("image/jpeg",0.78);
    if(!jpeg.startsWith("data:image/jpeg;base64,"))throw Error();
    return jpeg;
  }finally{URL.revokeObjectURL(url);}
}

function Sketch({scan,stops,active}:{scan:FarmScan;stops:WalkStop[];active:number}){
  const ring=scan.input.boundary;
  if(!ring?.length)return null;
  const west=Math.min(...ring.map(p=>p.lon)),south=Math.min(...ring.map(p=>p.lat));
  const factor=Math.cos(south*Math.PI/180);
  const w=(Math.max(...ring.map(p=>p.lon))-west)*factor,h=Math.max(...ring.map(p=>p.lat))-south;
  const scale=Math.min(272/w,154/h);
  const x=(lon:number)=>160+((lon-west)*factor-w/2)*scale;
  const y=(lat:number)=>100-((lat-south)-h/2)*scale;
  return <svg className="walk-map" viewBox="0 0 320 200" role="img" aria-label="Field outline with numbered photo stops. North is up.">
    <polygon points={ring.map(p=>x(p.lon)+","+y(p.lat)).join(" ")} stroke="#648466" strokeWidth="2" fill="#d1dfc7"/>
    <text x="289" y="23" fontSize="12" fill="#244632">N ↑</text>
    {stops.map((p,i)=><g key={i} transform={`translate(${x(p.lon)} ${y(p.lat)})`}><circle r="13" fill={active===i?"#ab4924":"#244632"} stroke="white" strokeWidth="2"/><text fill="white" textAnchor="middle" y="4" fontWeight="bold" fontSize="13">{i+1}</text></g>)}
  </svg>;
}

export function FieldWalk({scan}:{scan:FarmScan}){
  const stops=scan.walk??[];
  const ranked=stops.length>=2&&stops[0].ndvi!==null&&stops[1].ndvi!==null&&stops[0].ndvi<stops[1].ndvi;
  const titles=manual.map((label,i)=>!stops[i]?label:ranked?["Lower greenness","Higher greenness","Comparison area"][i]:"Field sample "+(i+1));
  const [entries,setEntries]=useState<Entry[]>([{},{},{}]);
  const [active,setActive]=useState(0);
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [fix,setFix]=useState<{lat:number;lon:number;accuracy:number}|null>(null);
  const [locating,setLocating]=useState(false);
  const map=useRef<HTMLDivElement>(null);
  const id=scan.generatedAt;
  useEffect(()=>{
    try{
      const saved=JSON.parse(sessionStorage.getItem(key)??"null");
      if(saved?.id===id&&Array.isArray(saved.entries)&&saved.entries.length===3&&saved.entries.every((e:Entry)=>e&&typeof e==="object"&&(!e.photo||/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(e.photo))&&(!e.seen||observations.includes(e.seen))&&(!e.note||typeof e.note==="string")&&(!e.added||typeof e.added==="string")))setEntries(saved.entries);
    }catch{setMessage("Browser storage unavailable. Download before leaving.");}
    setReady(true);
  },[id]);
  function update(patch:Entry,clear=false){
    const next=clear?[{},{},{}]:entries.map((v,i)=>i===active?{...v,...patch}:v);
    setEntries(next);
    try{
      if(clear)sessionStorage.removeItem(key);
      else sessionStorage.setItem(key,JSON.stringify({id,entries:next}));
      setMessage("");
    }catch{setMessage("Storage full or unavailable. Download before leaving.");}
  }
  async function pick(file?:File){
    if(!file)return;
    setBusy(true);
    try{update({photo:await compress(file),added:new Date().toISOString()});}
    catch{setMessage("Could not read this photo. Try a JPEG, PNG or WebP under 20 MB.");}
    finally{setBusy(false);}
  }
  function locate(){
    if(!navigator.geolocation){setMessage("GPS unavailable. Use the printed coordinates.");return;}
    setLocating(true);setFix(null);
    navigator.geolocation.getCurrentPosition(({coords})=>{
      setFix({lat:coords.latitude,lon:coords.longitude,accuracy:coords.accuracy});setLocating(false);
    },()=>{setLocating(false);setMessage("Could not get GPS. Check location permission or use coordinates.");},{enableHighAccuracy:true,timeout:12000});
  }
  const entry=entries[active],point=stops[active];
  const total=entries.filter(e=>e.photo).length;
  const observed=entries.filter(e=>e.seen);
  const concerns=observed.filter(e=>e.seen!==observations[0]).length;
  const summary=!observed.length?"Record what you see at each stop to compare the plants.":
    concerns===0?"You marked the checked plants as typical. Other areas may differ.":
    concerns===1?"One stop was marked unusual or uncertain. Check neighbouring rows for the same pattern and compare soil moisture.":
    "Several stops were marked unusual or uncertain. Compare symptoms and show the photos to a local crop adviser before treating.";
  async function download(){
    setBusy(true);
    try{
      const c=document.createElement("canvas");c.width=1080;c.height=1730;
      const ctx=c.getContext("2d");if(!ctx)throw Error();
      ctx.fillStyle="#f5f2ea";ctx.fillRect(0,0,c.width,c.height);
      function line(value:string,x:number,y:number,size:number,width=980){
        if(!ctx)return;
        ctx.fillStyle="#193e2b";ctx.font=size+"px sans-serif";ctx.fillText(value,x,y,width);
      }
      line("FarmMind  /  Field walk",50,75,48);
      line(scan.input.crop+"   ·   Scan "+id.slice(0,10)+"   ·   "+scan.input.latitude.toFixed(5)+", "+scan.input.longitude.toFixed(5),50,130,27);
      line("Coordinates are suggested stops. Photo locations are unverified.",50,175,23);
      for(const [i,e] of entries.entries()){
        const y=220+i*445;
        ctx.fillStyle="#e3e9db";ctx.fillRect(50,y,400,400);
        if(e.photo){
          const img=new Image();img.src=e.photo;await img.decode();
          const s=Math.min(400/img.width,400/img.height);
          ctx.drawImage(img,250-img.width*s/2,y+200-img.height*s/2,img.width*s,img.height*s);
        }else line("No photo",160,y+200,27);
        line((i+1)+"   "+titles[i],480,y+48,34,540);
        if(stops[i]){line(coords(stops[i]),480,y+96,24);line(reading(stops[i]),480,y+136,23,535);}
        line(e.seen||"No observation recorded",480,y+193,29,535);
        const note=Array.from(e.note||"");
        for(let j=0;j<note.length;j+=36)line(note.slice(j,j+36).join(""),480,y+234+j/36*32,23,535);
        if(e.added)line("Added "+e.added.slice(0,16).replace("T"," ")+" UTC",480,y+390,20);
      }
      line("Observations are farmer-reported. Satellite samples cannot diagnose disease.",50,1600,24);
      line("Compare similar plants and ask a local adviser before treatment.",50,1644,24);
      const a=document.createElement("a");a.href=c.toDataURL("image/jpeg",0.9);a.download="FarmMind-walk-"+id.slice(0,10)+".jpg";a.click();
    }catch{setMessage("Export failed. Keep this tab open and try again.");}
    finally{setBusy(false);}
  }
  return <section className="field-walk" aria-label="Field photo walk">
    <div className="walk-head"><div><span className="eyebrow">FIELD WALK / PHONE CAMERA</span><h3>Three stops, one comparison.</h3></div><strong>{total} / 3 photos</strong></div>
    <p>{ranked?"Compare two clear Sentinel-2 samples from the same date, then check a third area. Greenness can vary with crop stage, soil and shadows.":stops.length?"Suggested stops use your boundary. There are too few distinct, recent readings to compare greenness. Choose any remaining spots yourself.":"Choose three places yourself, or mark the field corners before your next scan for suggested stops."} These samples cannot represent the whole field or diagnose disease.</p>
    <div className="walk-grid">
      <div ref={map} style={{scrollMarginTop:90}}>
        {!!stops.length&&<Sketch scan={scan} stops={stops} active={active}/>}
        <div className="walk-tabs">{titles.map((title,i)=><button key={i} type="button" disabled={busy} aria-pressed={active===i} onClick={()=>setActive(i)}><b>{i+1}</b>{title}{entries[i].photo&&<span>✓</span>}</button>)}</div>
        {point&&<div className="walk-place"><strong>{coords(point)}</strong><p>{reading(point)}</p>
          <button type="button" disabled={locating} onClick={locate}><LocateFixed size={16}/>{locating?"Locating…":"Check my distance"}</button>
          {fix&&<p role="status">Last fix · {Math.round(metres(fix,point))} m straight line · GPS ±{Math.round(fix.accuracy)} m</p>}
          <p>Use accessible paths only. Skip unsafe stops. These are suggested locations, not verified photo positions.</p></div>}
      </div>
      <div className="walk-form">
        <h4>{active+1}. {titles[active]}</h4>
        <p>Photograph a short row at the same height and angle each time. Include the leaves and ground.</p>
        {entry.photo&&<><img src={entry.photo} alt={"Your photo at stop "+(active+1)}/><button type="button" disabled={busy} onClick={()=>update({photo:undefined,added:undefined})}>Remove photo</button></>}
        <div className="walk-actions">{[true,false].map(camera=><label key={String(camera)}>{camera?<Camera size={18}/>:<ImagePlus size={18}/>}{camera?"Take photo":"Choose photo"}<input aria-label={camera?"Take photo":"Choose photo"} disabled={busy||!ready} type="file" accept="image/*" capture={camera?"environment":undefined} onChange={e=>{void pick(e.target.files?.[0]);e.target.value="";}}/></label>)}</div>
        <label>What do you see?<select disabled={busy||!ready} value={entry.seen??""} onChange={e=>update({seen:e.target.value})}><option value="">Select an observation</option>{observations.map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Field note<input disabled={busy||!ready} maxLength={144} value={entry.note??""} placeholder="Which rows or leaves look different?" onChange={e=>update({note:e.target.value})}/></label>
        {active<2&&<button type="button" disabled={busy} onClick={()=>{setActive(active+1);map.current?.scrollIntoView({block:"start"});}}>Next stop →</button>}
      </div>
    </div>
    <div className="walk-summary" aria-live="polite"><strong>Compare your observations</strong><p>{summary}</p>
    {observed.length>0&&<p>{entries.map((e,i)=>(i+1)+" · "+(e.seen||"Unchecked")).join("   /   ")}</p>}</div>
    <p>Photos and notes stay in this tab. No automatic photo analysis. Download before switching fields, starting another scan or closing the tab. The saved sheet includes coordinates.</p>
    <div className="walk-actions"><button type="button" onClick={download} disabled={busy||(!total&&!observed.length&&!entries.some(e=>e.note))}><Download size={17}/> Save photo sheet</button><button type="button" disabled={busy} onClick={()=>{if(window.confirm("Clear all three walk photos and notes from this tab?")){update({},true);setActive(0);setFix(null);}}}>Clear walk</button></div>
    {message&&<p role="alert">{message}</p>}
  </section>;
}
