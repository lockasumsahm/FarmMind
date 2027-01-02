"use client";
import {useEffect,useRef,useState} from "react";
import {Check,Layers,MapPin,ScanSearch,Undo2} from "lucide-react";
import type {Map as LeafMap,Marker,LayerGroup} from "leaflet";
import {cell,distance,type Cover,type Pin} from "@/lib/field-finder";

const land:Record<number,string>={10:"Tree cover",20:"Shrubland",30:"Grassland",40:"Cropland",50:"Built-up area",60:"Bare or sparse land",70:"Snow or ice",80:"Water",90:"Wetland",95:"Mangroves",100:"Moss or lichen"};
const letters=["A","B","C"];
const fmt=(p:Pin)=>p.lat.toFixed(6)+", "+p.lon.toFixed(6);
function tint(grid:Cover){
  const data=atob(grid.classes);
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=grid.size;
  const ctx=canvas.getContext("2d")!;
  const pixels=ctx.createImageData(grid.size,grid.size);
  for(let i=0;i<data.length;i++){
    const v=data.charCodeAt(i);
    if(v===40)pixels.data.set([13,130,62,142],4*i);
    if(v===50)pixels.data.set([196,83,40,134],4*i);
  }
  ctx.putImageData(pixels,0,0);
  return {url:canvas.toDataURL(),data};
}

export function FieldFinder({lat,lon,confirmed,onConfirm,onEdit,locked}:{lat:number|null;lon:number|null;confirmed:boolean;onConfirm:(pin:Pin)=>void;onEdit:()=>void;locked:boolean}){
  const node=useRef<HTMLDivElement>(null);
  const map=useRef<LeafMap|null>(null);
  const marker=useRef<Marker|null>(null);
  const layers=useRef<LayerGroup|null>(null);
  const [zoom,setZoom]=useState(2);
  const [loaded,setLoaded]=useState(false);
  const [failed,setFailed]=useState(false);
  const [tilesMissing,setTilesMissing]=useState(false);
  const [pin,setPin]=useState<Pin|null>(null);
  const [cover,setCover]=useState<(Cover & {url:string;data:string;origin:Pin})|null>(null);
  const [show,setShow]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const pending=useRef<AbortController|null>(null);
  const pick=useRef((p:Pin)=>{void p;});
  pick.current=p=>{
    if(locked||Math.abs(p.lat)>85)return;
    if(map.current&&map.current.getZoom()<11){
      map.current.setView([p.lat,p.lon],Math.min(12,map.current.getZoom()+4));
      return;
    }
    setPin({lat:+p.lat.toFixed(6),lon:+p.lon.toFixed(6)});
    onEdit();
  };
  useEffect(()=>{
    let disposed=false;
    let observer:ResizeObserver|undefined;
    import("leaflet").then(L=>{
      if(disposed||!node.current)return;
      const m=L.map(node.current,{scrollWheelZoom:false,worldCopyJump:true,minZoom:2,maxZoom:19,attributionControl:true}).setView([17,10],2);
      map.current=m;
      m.on("zoomend",()=>setZoom(m.getZoom()));
      m.attributionControl.setPrefix(false);
      const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
      tiles.on("tileerror",()=>setTilesMissing(true)).on("tileload",()=>setTilesMissing(false)).addTo(m);
      layers.current=L.layerGroup().addTo(m);
      m.on("click",e=>{const ll=e.latlng.wrap();pick.current({lat:ll.lat,lon:ll.lng});});
      observer=new ResizeObserver(()=>m.invalidateSize());observer.observe(node.current);
      setLoaded(true);
    }).catch(()=>setFailed(true));
    return ()=>{disposed=true;pending.current?.abort();observer?.disconnect();map.current?.remove();map.current=null;};
  },[]);
  useEffect(()=>{
    const p=lat===null||lon===null?null:{lat,lon};
    setPin(p);
    if(p&&Math.abs(p.lat)<=85)map.current?.setView([p.lat,p.lon],15,{animate:false});
    pending.current?.abort();setBusy(false);setMessage("");
    setCover(current=>p&&current&&cell(current,p)>=0?current:null);
  },[lat,lon,loaded]);
  useEffect(()=>{
    if(!loaded||!map.current)return;
    const m=map.current;
    let disposed=false;
    marker.current?.remove();
    if(pin&&Math.abs(pin.lat)<=85)void import("leaflet").then(L=>{
      if(disposed)return;
      const icon=L.divIcon({className:"fm-pin",iconSize:[32,40],iconAnchor:[16,40],html:"<span></span>"});
      const mark=L.marker([pin.lat,pin.lon],{icon,draggable:!locked,title:"Field pin",zIndexOffset:1000}).addTo(m);
      mark.on("dragend",()=>{const ll=mark.getLatLng().wrap();pick.current({lat:ll.lat,lon:ll.lng});});
      marker.current=mark;
    });
    return ()=>{disposed=true;};
  },[pin,loaded,locked]);
  useEffect(()=>{
    const group=layers.current;
    if(!loaded||!group)return;
    let disposed=false;
    group.clearLayers();
    if(cover&&show)void import("leaflet").then(L=>{
      if(disposed)return;
      const {north,west,size,url}=cover;
      const bounds=L.latLngBounds([north-size/12000,west],[north,west+size/12000]);
      L.imageOverlay(url,bounds,{className:"fm-cover"}).addTo(group);
      L.rectangle(bounds,{fill:false,color:"#28633c",opacity:.65,weight:1,dashArray:"5 4",interactive:false}).addTo(group);
      cover.spots.forEach((p,i)=>{
        const icon=L.divIcon({className:"fm-spot",iconSize:[30,30],html:letters[i]});
        L.marker([p.lat,p.lon],{icon,title:"Cropland "+letters[i]}).on("click",()=>pick.current(p)).addTo(group);
      });
    });
    return ()=>{disposed=true;};
  },[cover,show,loaded]);
  async function check(){
    const m=map.current;
    if(!m)return;
    const c=m.getCenter().wrap();
    const origin={lat:c.lat,lon:c.lng};
    if(Math.abs(c.lat)>85){setMessage("Move the map away from the pole to check land cover.");return;}
    pending.current?.abort();
    const ctl=new AbortController();pending.current=ctl;
    setBusy(true);setMessage("");setCover(null);
    try{
      const r=await fetch("/api/field-finder",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(origin),signal:AbortSignal.any([ctl.signal,AbortSignal.timeout(22000)])});
      const data=await r.json();
      if(ctl.signal.aborted)return;
      if(!r.ok){setMessage(data.error||"Try again later.");return;}
      const grid=data as Cover;
      if(grid.size!==384||atob(grid.classes).length!==grid.size**2)throw Error();
      setCover({...grid,origin,...tint(grid)});setShow(true);
      m.fitBounds([[grid.north-grid.size/12000,grid.west],[grid.north,grid.west+grid.size/12000]],{padding:[12,12],animate:false});
    }catch{if(!ctl.signal.aborted)setMessage("Could not load land cover. Retry or place your pin manually.");}
    finally{if(!ctl.signal.aborted)setBusy(false);}
  }
  const idx=cover&&pin?cell(cover,pin):-1;
  const code=cover&&idx>=0?cover.data.charCodeAt(idx):0;
  const warning=code===50||code===80;
  const polar=pin&&Math.abs(pin.lat)>85;
  return <section className="finder" aria-label="Field finder">
    <div className="finder-title"><div><small>02 / FIELD FINDER</small><h3>Pin your field</h3></div><MapPin size={23}/></div>
    <p>At home? Move the map to your farm. Tap inside the field or drag the pin.</p>
    <div className="finder-stage" hidden={!!polar||failed}>
      <div className="finder-map" ref={node} aria-label="Map to choose a field centre" />
      {loaded&&<button type="button" className="finder-centre" disabled={locked||zoom<11} onClick={()=>{const c=map.current!.getCenter().wrap();pick.current({lat:c.lat,lon:c.lng});}}>Pin map centre</button>}
    </div>
    {(failed||polar||tilesMissing)&&<p role="status">Street map unavailable here. Verify your coordinates manually.</p>}
    {!polar&&!failed&&<div className="finder-tools">
      <button type="button" disabled={!loaded||busy||locked||zoom<11} onClick={check}><ScanSearch size={17}/>{busy?"Checking land…":zoom<11?"Zoom in to find cropland":cover?"Check this area":"Find cropland here"}</button>
      {cover&&<button type="button" aria-pressed={show} onClick={()=>setShow(!show)}><Layers size={16}/>{show?"Hide":"Show"} layer</button>}
      {lat!==null&&lon!==null&&<button type="button" aria-label="Return to starting point" disabled={locked} onClick={()=>{map.current?.setView([lat,lon],15);pick.current({lat,lon});}}><Undo2 size={17}/></button>}
    </div>}
    {message&&<p role="status">{message}</p>}
    {cover&&<div className="finder-results">
      <div className="finder-key"><span>Cropland</span><span>Built-up</span><span>2021</span></div>
      {cover.spots.length?<><p>Explore a crop patch near the search centre.</p><div className="finder-options">{cover.spots.map((p,i)=><button type="button" key={i} disabled={locked} onClick={()=>{pick.current(p);map.current?.setView([p.lat,p.lon],17);}}>{letters[i]} · {Math.round(distance(cover.origin,p))} m</button>)}</div></>:<p>No clear crop patch found. Pan and check again or choose manually.</p>}
    </div>}
    <p className="finder-credit"><a href="https://esa-worldcover.org/en/data-access" target="_blank" rel="noreferrer">© ESA WorldCover 2021</a> · AI-classified Sentinel data · CC BY 4.0. Maps can miss orchards, greenhouses and newer fields. Checking sends the map centre to FarmMind.</p>
    <div className={"finder-pin"+(warning?" warn":"")} role="status">
      <strong>{pin?fmt(pin):"Choose a starting point"}</strong>
      {pin&&<span>{cover?(idx<0?"Outside the checked area. Check again here.":(land[code]??"No classification")+" in 2021"):"Land cover unchecked"}</span>}
      {warning&&<span>Check the pin carefully. Move it away from houses, roads or water unless you know this is your growing area.</span>}
    </div>
    <button className="finder-confirm" type="button" disabled={!pin||confirmed||locked||busy} onClick={()=>{if(pin)onConfirm(pin);}}><Check size={18}/>{confirmed?"Field pin confirmed":warning?"I verified this is my field":"Use this field pin"}</button>
  </section>;
}
