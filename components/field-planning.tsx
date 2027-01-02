"use client";
import {useState} from "react";
import {measureBoundary, waterScenario, type Point} from "@/lib/field-planning";

const SIZE=512;
const worldSize=(z:number)=>256*2**z;
function project(p:Point,z:number){
  const n=worldSize(z), s=Math.sin(Math.max(-85.0511,Math.min(85.0511,p.lat))*Math.PI/180);
  return {x:(p.lon+180)/360*n,y:(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n};
}
function unproject(x:number,y:number,z:number):Point {
  const n=worldSize(z);
  return {lon:((x/n*360)%360+540)%360-180,lat:Math.max(-85.0511,Math.min(85.0511,Math.atan(Math.sinh(Math.PI*(1-2*y/n)))*180/Math.PI))};
}
function downloadJson(points:Point[]){
  const ring=[...points,points[0]].map(p=>[p.lon,p.lat]);
  const file=new Blob([JSON.stringify({type:"Feature",properties:{source:"User-drawn approximate boundary"},geometry:{type:"Polygon",coordinates:[ring]}},null,2)],{type:"application/geo+json"});
  const url=URL.createObjectURL(file), a=document.createElement("a");
  a.href=url;a.download="farmmind-field.geojson";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function BoundaryPlanner({latitude,longitude,points,onApply,onChange}:{latitude:number;longitude:number;points:Point[];onApply:(acres:number)=>void;onChange:(points:Point[])=>void}){
  const [center,setCenter]=useState<Point>({lat:latitude,lon:longitude});
  const [zoom,setZoom]=useState(16);
  const [notice,setNotice]=useState("");
  const [latText,setLatText]=useState("");
  const [lonText,setLonText]=useState("");
  const [showMap,setShowMap]=useState(false);
  const result=measureBoundary(points);
  const projected=project(center,zoom), left=projected.x-SIZE/2, top=projected.y-SIZE/2;
  const count=2**zoom;
  const tiles=[];
  for(let x=Math.floor(left/256);x<=Math.floor((left+SIZE-1)/256);x++){
    for(let y=Math.floor(top/256);y<=Math.floor((top+SIZE-1)/256);y++){
      if(y<0||y>=count)continue;
      tiles.push({x,y,src:"https://tile.openstreetmap.org/"+zoom+"/"+((x%count+count)%count)+"/"+y+".png"});
    }
  }
  function replacePoints(next:Point[]){onChange(next);}
  function add(p:Point){if(points.length>=100){setNotice("Maximum 100 vertices.");return;} if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180){setNotice("Enter valid coordinates within the supported scan range.");return;}replacePoints([...points,p]);setNotice("");}
  function pan(dx:number,dy:number){setCenter(unproject(projected.x+dx,projected.y+dy,zoom));}
  function save(){try{localStorage.setItem("farmmind.boundary:"+latitude.toFixed(6)+","+longitude.toFixed(6),JSON.stringify(points));setNotice("Boundary saved on this browser.");}catch{setNotice("Browser storage is unavailable.");}}
  function load(){try{const raw=localStorage.getItem("farmmind.boundary:"+latitude.toFixed(6)+","+longitude.toFixed(6));const p=raw?JSON.parse(raw):null;if(!Array.isArray(p)||!measureBoundary(p)){setNotice("No valid saved boundary for this location.");return;}replacePoints(p);setNotice("Saved boundary loaded.");}catch{setNotice("Could not load saved boundary.");}}
  const fmt=(n:number)=>n.toLocaleString("en",{maximumFractionDigits:2});
  return <section className="fm-planner" id="field-boundary">
    <div className="fm-planner-head"><div><div className="eyebrow">FIELD GEOMETRY / 01</div><h3>Map your field.</h3><p>Mark corners in order around your field or enter surveyed coordinates. The area is an estimate, not a legal boundary.</p></div><button type="button" className="fm-small" disabled={Math.abs(latitude)>85} onClick={()=>setShowMap(!showMap)}>{showMap?"Hide map":"Open interactive map"}</button></div>
    <div className="fm-map-controls"><button type="button" onClick={()=>{
      if(!navigator.geolocation){setNotice("GPS unavailable. Enter a corner manually.");return;}
      setNotice("Locating this corner…");
      navigator.geolocation.getCurrentPosition(({coords})=>{
        setLatText(coords.latitude.toFixed(6));setLonText(coords.longitude.toFixed(6));
        setNotice("GPS accuracy about "+Math.round(coords.accuracy)+" m. Check the coordinates and tap Add corner.");
      },()=>setNotice("GPS unavailable. Tap the map or enter a corner manually."),{enableHighAccuracy:true,timeout:15000});
    }}>Use GPS for this corner</button><a className="walk-jump" href="#crop-select">Back to scan ↑</a></div>
    {showMap&&<><div className="fm-map-controls" aria-label="Map controls">
      <button type="button" onClick={()=>setZoom(z=>Math.min(19,z+1))} disabled={zoom===19}>Zoom +</button><button type="button" onClick={()=>setZoom(z=>Math.max(12,z-1))} disabled={zoom===12}>Zoom −</button>
      <button type="button" onClick={()=>pan(-160,0)}>West</button><button type="button" onClick={()=>pan(0,-160)}>North</button><button type="button" onClick={()=>pan(0,160)}>South</button><button type="button" onClick={()=>pan(160,0)}>East</button><button type="button" onClick={()=>{setCenter({lat:latitude,lon:longitude});setZoom(16);}}>Recenter</button>
    </div><div className="fm-map">
      <svg viewBox="0 0 512 512" width="100%" role="img" aria-label="Interactive street map. Click to add a corner or use coordinate inputs below." onClick={e=>{const b=e.currentTarget.getBoundingClientRect();add(unproject(left+(e.clientX-b.left)/b.width*SIZE,top+(e.clientY-b.top)/b.height*SIZE,zoom));}}>
        {tiles.map(t=><image key={t.src+":"+t.x} href={t.src} x={t.x*256-left} y={t.y*256-top} width={256} height={256}/>)}
        {points.length>=2&&<polygon points={points.map(p=>{const q=project(p,zoom);return (q.x-left)+","+(q.y-top);}).join(" ")} fill="rgba(39,96,61,.24)" stroke="#174b32" strokeWidth={2}/>}
        {points.map((p,i)=>{const q=project(p,zoom);return <g key={i}><circle cx={q.x-left} cy={q.y-top} r="6" fill="#fff" stroke="#174b32" strokeWidth="2"/><text x={q.x-left+9} y={q.y-top-8} fontSize="12" fill="#173a26" stroke="#fff" strokeWidth=".6">{i+1}</text></g>;})}
      </svg>
      <div className="fm-attribution"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">Report a map issue</a></div>
    </div><p className="fm-note">Street-map coverage varies. The map service receives tile requests for the viewed area; no drawn polygon is sent by this tool.</p></>}
    <div className="fm-coordinate-row"><label>Corner latitude<input value={latText} onChange={e=>setLatText(e.target.value)} type="number" step="any" placeholder="Latitude"/></label><label>Corner longitude<input value={lonText} onChange={e=>setLonText(e.target.value)} type="number" step="any" placeholder="Longitude"/></label><button type="button" className="fm-small" disabled={!latText.trim()||!lonText.trim()} onClick={()=>add({lat:Number(latText),lon:Number(lonText)})}>Add corner</button></div>
    <div className="fm-metrics"><div><small>Vertices</small><strong>{points.length}</strong></div><div><small>Estimated acres</small><strong>{result?fmt(result.acres):"—"}</strong></div><div><small>Hectares</small><strong>{result?fmt(result.hectares):"—"}</strong></div><div><small>Perimeter (m)</small><strong>{result?fmt(result.perimeter):"—"}</strong></div></div>
    {points.length>=3&&!result&&<p role="status">Boundary is not valid: check for crossing edges, duplicate points, or a span over 20 km.</p>}
    {points.length>0&&<details><summary>Review {points.length} corners</summary><ol className="fm-vertices">{points.map((p,i)=><li key={i}>{p.lat.toFixed(6)}, {p.lon.toFixed(6)}</li>)}</ol></details>}
    <div className="fm-map-controls"><button type="button" onClick={()=>replacePoints(points.slice(0,-1))} disabled={!points.length}>Undo</button><button type="button" onClick={()=>replacePoints([])} disabled={!points.length}>Clear drawing</button><button type="button" onClick={load}>Load saved</button><button type="button" disabled={!result} onClick={save}>Save locally</button><button type="button" disabled={!result} onClick={()=>downloadJson(points)}>Export GeoJSON</button><button type="button" className="fm-primary" disabled={!result} onClick={()=>{if(result){onApply(result.acres);setNotice("Estimated area added. Sentinel-2 will sample inside this boundary; weather and soil remain centred on the selected coordinate.");}}}>Use area in scan</button></div>
    <p className="fm-note" role="status">{notice||"Area uses a local planar approximation for small fields. When used in a scan, vegetation samples are taken inside this boundary; weather, soil and solar feeds remain coordinate-based."}</p>
  </section>;
}

export function WaterPlanner({et0,rain,areaAcres,crop,waporFraction,waporDate}:{et0:number|null;rain:number|null;areaAcres:number|null;crop:string;waporFraction:number|null;waporDate:string|null}){
  const [kc,setKc]=useState("");
  const [effective,setEffective]=useState("");
  const value=kc.trim()?Number(kc):null;
  const effectiveRain=effective.trim()?Number(effective):null;
  const validRain=effectiveRain===null||(Number.isFinite(effectiveRain)&&effectiveRain>=0&&(rain===null||effectiveRain<=rain));
  const result=waterScenario(et0,value,validRain?effectiveRain:null,areaAcres);
  const f=(v:number|null,d=1)=>v===null?"—":v.toLocaleString("en",{maximumFractionDigits:d});
  return <section className="fm-planner fm-water">
    <div className="eyebrow">WATER INTELLIGENCE / 02</div><h3>{crop} water outlook.</h3><p>Explore a seven-day crop-water scenario using the forecast and a crop coefficient supplied by your agronomist. No coefficient is assumed.</p>
    <div className="fm-metrics"><div><small>Forecast ET₀ (mm)</small><strong>{f(et0)}</strong></div><div><small>Forecast rain (mm)</small><strong>{f(rain)}</strong></div><div><small>Field acres</small><strong>{f(areaAcres,2)}</strong></div><div><small>FAO WaPOR relative moisture (0–1)</small><strong>{f(waporFraction,3)}</strong><small>{waporDate?"Dekad beginning "+waporDate:"No published raster"}</small></div></div>
    <div className="fm-coordinate-row"><label>Crop coefficient (Kc)<input type="number" step="0.01" min="0.01" max="2" value={kc} onChange={e=>setKc(e.target.value)} placeholder="Enter locally appropriate Kc"/></label><label>Effective rainfall (mm, optional)<input type="number" step="0.1" min="0" value={effective} onChange={e=>setEffective(e.target.value)} placeholder="Enter estimated usable rain"/></label></div>
    {value!==null&&(!Number.isFinite(value)||value<=0||value>2)&&<p role="status">Enter a crop coefficient greater than zero and no greater than 2.</p>}
    {!validRain&&<p role="status">Effective rainfall must be nonnegative and cannot exceed available forecast rainfall.</p>}
    <div className="fm-metrics"><div><small>Scenario crop ET (mm)</small><strong>{f(result?.etc??null)}</strong></div><div><small>ET minus effective rain (mm)</small><strong>{f(result?.difference??null)}</strong></div><div><small>Crop ET volume (m³)</small><strong>{f(result?.volumeM3??null)}</strong></div></div>
    <p className="fm-note">ETc = ET₀ × Kc. This is a standard-condition scenario, not an irrigation amount. It omits stored soil water, runoff, drainage, irrigation losses, crop stress and changing coefficients. WaPOR relative moisture is a 300 m dekadal modelled fraction from wilting point to field capacity, not volumetric water content. Verify field conditions. <a href="https://www.fao.org/4/x0490e/x0490e0b.htm" target="_blank" rel="noreferrer">FAO-56 method and coefficients ↗</a></p>
  </section>;
}

export function FarmResources(){
  return <section className="fm-planner fm-resources" id="farm-resources"><div className="eyebrow">PAKISTAN / OFFICIAL RESOURCES</div><h3>Make informed farm decisions.</h3><p>Open official provincial information for market rates and seasonal guidance. FarmMind does not mirror prices or claim that an advisory applies to your field.</p><div className="fm-resource-grid">
    <a href="https://pitb.gov.pk/amis" target="_blank" rel="noreferrer"><strong>Market price service ↗</strong><span>Punjab Information Technology Board · AMIS information</span></a>
    <a href="https://agripunjab.gov.pk/crop_advisory" target="_blank" rel="noreferrer"><strong>Seasonal crop advisories ↗</strong><span>Punjab Agriculture Department · official guidance</span></a>
    <a href="https://agripunjab.gov.pk/crop-production" target="_blank" rel="noreferrer"><strong>Crop production resources ↗</strong><span>Punjab Agriculture Department · crop extension</span></a>
  </div></section>;
}
