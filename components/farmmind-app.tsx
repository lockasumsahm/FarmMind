"use client";

import {ForecastStrip} from "./forecast-strip";
import {FieldFinder} from "./field-finder";
import { FieldWalk } from "./field-walk";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { FormEvent } from "react";
import {
  BookOpen, House, ScanLine, ClipboardList, History, FolderOpen, Camera, Store, NotebookPen, LayoutGrid,
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CircleAlert,
  Clock3,
  CloudSun,
  Database,
  Droplets,
  ExternalLink,
  Globe2,
  Leaf,
  LoaderCircle,
  LocateFixed,
  MapPin,
  Menu,
  Search,
  ShieldCheck,
  Satellite,
  Sprout,
  Sun,
  ThermometerSun,
  Wind,
  X
} from "lucide-react";
import type { FarmScan, SourceStatus } from "@/lib/farmmind";
import { parseScan,sameScanInput,readSession,signatureForScan,SESSION_KEY,MAX_AGE } from "@/lib/scan-session";
import { measureBoundary } from "@/lib/field-planning";
import FarmCompanion from "@/components/farm-companion";
import CloudWorkspace from "@/components/cloud-workspace";
import { BoundaryPlanner, WaterPlanner, FarmResources } from "@/components/field-planning";
import { CropIntelligence, CropLibrary } from "@/components/crop-intelligence";
import { MandiPrices } from "@/components/mandi-prices";
import FieldHistory,{SaveFieldHistory} from "@/components/field-history";
import ResearchMethodology from "@/components/research-methodology";

type Place = {
  id?: number;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
  timezone: string | null;
};

const cropOptions = [
  "Wheat",
  "Rice",
  "Cotton",
  "Maize",
  "Sugarcane",
  "Potato",
  "Tomato",
  "Citrus",
  "Mango",
  "Other"
];

function numberText(value: number | null, digits = 1, suffix = "") {
  if (value === null || !Number.isFinite(value)) return "—";
  return value.toFixed(digits) + suffix;
}

function dateText(value: string | null) {
  if (!value) return "Date unavailable";
  const normalised = value.length === 8 && /^\d{8}$/.test(value)
    ? value.slice(0, 4) + "-" + value.slice(4, 6) + "-" + value.slice(6, 8) + "T00:00:00Z"
    : value.includes("T") && !/(Z|[+-]\d{2}:\d{2})$/i.test(value) ? value + "Z" : value;
  const date = new Date(normalised);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

function localTimestamp(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC"
  }).format(new Date(value)) + " UTC";
}

function StatusPill({ status }: { status: SourceStatus["status"] }) {
  const label = status === "available" ? "Available" : status === "partial" ? "Partial" : "Unavailable";
  return <span className={"status-pill status-" + status}><span />{label}</span>;
}

function Stat({
  label,
  value,
  detail,
  icon
}: {
  label: string;
  value: string;
  detail?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="stat-cell">
      <div className="stat-label">{icon}<span>{label}</span></div>
      <strong>{value}</strong>
      {detail ? <small>{detail}</small> : null}
    </div>
  );
}

function NdviChart({ scan }: { scan: FarmScan }) {
  const series = scan.vegetation.series;
  const ndviSource = scan.sources.find(source => source.id === "ndvi");
  const sourceFootnote = ndviSource?.name.includes("Sentinel-2")
    ? (scan.input.boundary?.length ? "10 m Sentinel-2 L2A · median of up to five in-boundary samples · 20 m Sen2Cor clear-land mask" : "10 m Sentinel-2 L2A single-point sample · 20 m Sen2Cor clear-land mask")
    : ndviSource?.name.includes("MODIS")
      ? "250 m MODIS MOD13Q1 · 16-day composites · good pixel-reliability class only"
      : "No valid satellite observation is available for this coordinate.";
  if (!series.length) {
    return (
      <div className="chart-empty">
        <Satellite size={18} />
        <span>No valid satellite observation was returned for this coordinate in the requested window.</span>
      </div>
    );
  }

  const width = 760;
  const height = 220;
  const padX = 34;
  const padY = 24;
  const x = (index: number) => padX + (index * (width - padX * 2)) / Math.max(1, series.length - 1);
  const y = (value: number) => height - padY - ((value + 0.1) / 1.1) * (height - padY * 2);
  const points = series.map((item, index) => x(index) + "," + y(item.ndvi)).join(" ");
  const first = series[0];
  const last = series[series.length - 1];

  return (
    <div className="chart-wrap">
      <div className="chart-topline">
        <div>
          <span className="eyebrow">Vegetation index · NDVI</span>
          <div className="chart-current">{numberText(scan.vegetation.latest, 3)}</div>
        </div>
        <div className={"trend-chip trend-" + scan.vegetation.trend}>
          {scan.vegetation.trend === "rising" ? <ArrowUpRight size={14} /> : scan.vegetation.trend === "falling" ? <ArrowDownRight size={14} /> : <Activity size={14} />}
          {scan.vegetation.trend}
        </div>
      </div>
      <svg className="ndvi-chart" viewBox={"0 0 " + width + " " + height} role="img" aria-label={"NDVI observations from " + (ndviSource?.name ?? "satellite data")}>
        <defs>
          <linearGradient id="ndviArea" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#6d8a59" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#6d8a59" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((value) => (
          <g key={value}>
            <line x1={padX} x2={width - padX} y1={y(value)} y2={y(value)} className="chart-grid" />
            <text x="4" y={y(value) + 4} className="chart-axis">{value.toFixed(2)}</text>
          </g>
        ))}
        <polygon points={padX + "," + (height - padY) + " " + points + " " + (width - padX) + "," + (height - padY)} fill="url(#ndviArea)" />
        <polyline points={points} className="chart-line" />
        {series.map((item, index) => (
          <circle key={item.date} cx={x(index)} cy={y(item.ndvi)} r={index === series.length - 1 ? 5 : 3.5} className={index === series.length - 1 ? "chart-dot chart-dot-last" : "chart-dot"}>
            <title>{item.date + " · NDVI " + item.ndvi.toFixed(3)}</title>
          </circle>
        ))}
      </svg>
      <div className="chart-dates">
        <span>{dateText(first.date)}</span>
        <span>{dateText(last.date)}</span>
      </div>
      <p className="chart-footnote">{sourceFootnote} · not live imagery</p>
    </div>
  );
}

function SourceRow({ source }: { source: SourceStatus }) {
  const icon = source.id === "ndvi"
    ? <Satellite size={17} />
    : source.id === "weather"
      ? <CloudSun size={17} />
      : source.id === "soil"
        ? <Sprout size={17} />
        : source.id === "wapor"
          ? <Droplets size={17} />
          : <Sun size={17} />;

  return (
    <div className="source-row">
      <div className="source-icon">{icon}</div>
      <div className="source-main">
        <div className="source-name-row">
          <strong>{source.name}</strong>
          <StatusPill status={source.status} />
        </div>
        <p>{source.detail}</p>
        <div className="source-meta">
          <span>{source.dataAsOf ? "Latest observation · " + dateText(source.dataAsOf) : "Observation date not supplied"}</span>
          <a href={source.url} target="_blank" rel="noreferrer">Source <ExternalLink size={12} /></a>
        </div>
      </div>
    </div>
  );
}

const navigation = [["/","Overview","The FarmMind homepage"],["/scan","Field scan","Select your field and collect real public data"],["/report","Field report","Weather, vegetation, soil and source evidence"],["/satellite","Satellite imagery","Browse dated Sentinel-2 and Landsat scenes"],["/crop-doctor","Crop doctor","Photo review and guided crop inspection"],["/crops","Crop library","Explore nine crop profiles"],["/crop-plan","Crop plan","Growth stages, tailored guidance and field journal"],["/water","Water planner","Reference ET and crop water scenarios"],["/markets","Market prices","Find official wholesale prices in Pakistan"],["/history","Field history","Keep dated observations and compare matching satellite readings"],["/workspace","My workspace","Saved fields, records and cloud backups"],["/research","Research","Data sources, methodology and limitations"]] as const;
type View = typeof navigation[number][0];
const ViewContext = createContext<Record<View, ReactNode> | null>(null);
export function FarmMindView({view}:{view:View}) { const views=useContext(ViewContext); if(!views) throw Error("FarmMind workspace unavailable"); return <>{views[view]}</>; }

const toolIcons={ "/":House, "/scan":ScanLine,"/report":ClipboardList,"/history":History,"/workspace":FolderOpen,"/satellite":Satellite,"/crop-doctor":Camera,"/crops":Sprout,"/crop-plan":NotebookPen,"/water":Droplets,"/markets":Store,"/research":BookOpen};
const sections=[
  {title:"My fields",urls:["/","/scan","/report","/history","/workspace"]},
  {title:"Field tools",urls:["/satellite","/crop-doctor","/crop-plan","/water"]},
  {title:"Learn & markets",urls:["/crops","/markets","/research"]}
];
function PageIntro({title,description}:{title:string;description:string}){
 const path=usePathname() as View;
 const Icon=toolIcons[path]??Sprout;
 return <div className="platform-intro page-top"><span className="topic"><Icon size={17}/>{sections.find(g=>g.urls.includes(path))?.title}</span><h1>{title}</h1><p>{description}</p></div>
}
function EmptyReport(){
 return <div className="platform-empty"><ScanLine size={32}/><h2>Start with your field.</h2><p>Confirm a location and choose your crop to see available weather, soil and satellite readings. Your report stays in this tab for up to 24 hours.</p><Link href="/scan" className="primary-link">Start a field scan <ArrowRight size={16}/></Link><Link className="inline-help" href="/workspace">Open a saved field</Link></div>
}
function SiteMenu({open,close}:{open:boolean;close:()=>void}){
 const [query,setQuery]=useState("");
 const path=usePathname();
 const key=query.trim().toLowerCase();
 useEffect(()=>{
   if(!open){setQuery("");return;}
   const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"){close();document.getElementById("tool-toggle")?.focus();}};
   const outside=(e:Event)=>{if(e.target instanceof Element&&!e.target.closest("#primary-navigation, #tool-toggle"))close();};
   document.addEventListener("keydown",escape);
   document.addEventListener("pointerdown",outside);
   document.addEventListener("focusin",outside);
   return ()=>{document.removeEventListener("keydown",escape);document.removeEventListener("pointerdown",outside);document.removeEventListener("focusin",outside);};
 },[open,close]);
 const matches=navigation.filter(item=>item.join(" ").toLowerCase().includes(key));
 const guide="farmer guide urdu help".includes(key);
 return <nav id="primary-navigation" aria-label="Primary navigation" hidden={!open}>
   <label className="tool-search"><Search size={18}/><input type="search" placeholder="Find a tool or page" aria-label="Find a tool or page" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <div className="menu-columns">{sections.map((group,i)=>{
    const links=matches.filter(([href])=>group.urls.includes(href));
    if(!links.length&&!(i===2&&guide))return null;
    return <div key={group.title}><strong>{group.title}</strong>{links.map(([href,name])=>{
     const Icon=toolIcons[href];
     return <Link key={href} href={href} aria-current={path===href?"page":undefined} onClick={close}><Icon size={17}/>{name}</Link>
    })}{i===2&&guide&&<Link href="/guide" onClick={close}><BookOpen size={17}/>Farmer guide</Link>}</div>
   })}</div>
   {!matches.length&&!guide&&<p role="status">No matching page. Try “crop” or “water”.</p>}
 </nav>
}
function Landing({report}:{report:FarmScan|null}){
 const [filter,setFilter]=useState("All tools");
 const groups=["All tools","My fields","Field tools","Learn & markets"];
 return <div className="landing">
   <section className="valley">
     <div className="valley-copy">
       <div className="topic"><Sprout size={18}/>Field intelligence for farmers</div>
       <h1>Know your field.<br/><em>Plan your day.</em></h1>
       <p>Find your farm on the map. Check rain, soil moisture and crop growth, then see where to look closer on foot.</p>
       <div className="valley-actions"><Link href="/scan" className="primary-link">Start a field scan <ArrowRight size={18}/></Link><Link href="/guide"><BookOpen size={18}/> Farmer guide</Link></div>
       <small><CheckCircle2 size={15}/> No account needed <span>·</span> GPS or map search</small>
     </div>
     <div className="valley-art"><img src="/valley.webp" width="1120" height="747" alt="Illustration of curved crop rows leading to a farmhouse in a mountain valley" fetchPriority="high"/></div>
   </section>
   {report&&<Link href="/report" className="resume"><ClipboardList size={22}/><div><strong>Continue your {report.input.crop} report</strong><small>{localTimestamp(report.generatedAt)} · {report.dataCoverage.availableSources} of 5 feeds usable</small></div><ArrowRight/></Link>}
   <section className="day-plan">
     <div className="section-line"><h2>What would you like to do?</h2><a href="#tools">All tools <ArrowDownRight size={17}/></a></div>
     <div className="task-row">
       {([
         ["/scan",MapPin,"Find my field","اپنا کھیت تلاش کریں","Pin your crops and check nearby land cover."],
         ["/crop-doctor",Camera,"Inspect a crop","فصل کا معائنہ کریں","Compare visible symptoms with a guided checklist."],
         ["/water",Droplets,"Plan water use","آبپاشی کی منصوبہ بندی","Explore a seven-day water estimate with your field data."]
       ] as const).map(([href,Icon,label,urdu,text])=><Link href={href} key={href}><span><Icon size={23}/></span><ArrowUpRight size={19}/><h3>{label}</h3><small lang="ur" dir="rtl">{urdu}</small><p>{text}</p></Link>)}
     </div>
   </section>
   <section className="toolbox" id="tools"><h2>Farm tools</h2>
     <div className="tool-tabs">{groups.map(name=><button type="button" key={name} aria-pressed={filter===name} onClick={()=>setFilter(name)}>{name}</button>)}</div>
     <div className="tool-rows">{navigation.slice(1).filter(([href])=>filter===groups[0]||sections.find(s=>s.title===filter)?.urls.includes(href)).map(([href,name,description])=>{
       const Icon=toolIcons[href];
       return <Link href={href} key={href}><Icon size={21}/><div><strong>{name}</strong><p>{description}</p></div><ArrowRight size={16}/></Link>
     })}</div>
   </section>
   <aside className="data-note"><Satellite size={32}/><div><h2>Where the readings come from</h2><p>FarmMind uses Copernicus Sentinel-2, NASA, Open-Meteo, SoilGrids and FAO WaPOR. Each report lists its sources and dates. Cloud cover and local coverage can leave gaps.</p></div><Link href="/research">Explore sources <ArrowRight size={17}/></Link></aside>
 </div>
}
function MarketWorkspace({initialCrop}:{initialCrop:string}){const [commodity,setCommodity]=useState(initialCrop);const [market,setMarket]=useState("");const [request,setRequest]=useState<{crop:string;market:string}|null>(null);return <div className="platform-content"><form className="market-search-panel" onSubmit={e=>{e.preventDefault();const slug=market.trim().toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");if(commodity&&slug)setRequest({crop:commodity,market:slug});}}><label>Crop<select value={commodity} required onChange={e=>setCommodity(e.target.value)}><option value="">Select crop</option>{cropOptions.filter(c=>c!=="Other").map(c=><option key={c}>{c}</option>)}</select></label><label>Market or city<input value={market} onChange={e=>setMarket(e.target.value)} required maxLength={60} placeholder="e.g. Lahore"/></label><button className="primary-link" type="submit">Find reported prices <ArrowRight size={15}/></button></form>{request?<MandiPrices crop={request.crop} market={request.market}/>:<div className="platform-empty"><Database size={24}/><h2>Choose a commodity and market.</h2><p>Reported prices appear only when a connected source returns them.</p></div>}<FarmResources/></div>}

export default function FarmMindApp({children}:{children:ReactNode}) {
  const router=useRouter();
  const pathname=usePathname();
  const currentPath=useRef(pathname); currentPath.current=pathname;
  useEffect(()=>setMobileNavOpen(false),[pathname]);
  useEffect(()=>{if(pathname!=="/")return;const hash=new URLSearchParams(window.location.hash.slice(1));const query=new URLSearchParams(window.location.search);if(hash.has("access_token")||hash.has("error")||hash.get("type")==="recovery"||query.has("code")||query.has("error")){window.location.replace("/workspace"+window.location.search+window.location.hash);return;}const legacy:Record<string,string>={"#scan":"/scan","#scan-report":"/report","#field-evidence":"/satellite","#crop-library":"/crops","#workspace":"/workspace","#method":"/research","#sources":"/research","#farm-resources":"/research"};const target=legacy[window.location.hash];if(target)router.replace(target);},[pathname,router]);
  const [placeQuery, setPlaceQuery] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [selectedPlace, setSelectedPlace] = useState("");
  const [confirmed,setConfirmed]=useState(false);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [crop, setCrop] = useState("");
  const [inspectionCrop,setInspectionCrop]=useState<string|null>(null);
  const [plantingDate, setPlantingDate] = useState("");
  const [areaAcres, setAreaAcres] = useState("");
  const [boundary, setBoundary] = useState<Array<{lat:number;lon:number}>>([]);
  const [variety, setVariety] = useState("");
  const [soilTexture, setSoilTexture] = useState("");
  const [irrigationMethod, setIrrigationMethod] = useState("");
  const [showDetails, setShowDetails] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const searchGeneration=useRef(0);
  const gpsGeneration=useRef(0);
  function invalidateSearch(){searchGeneration.current++;setSearching(false);setPlaces([]);setSearchError("");}
  function invalidateGps(){gpsGeneration.current++;setGpsLoading(false);setGpsError("");}
  const [scanning, setScanning] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState("");
  const [searchError, setSearchError] = useState("");
  const [error, setError] = useState("");
  const [scan, setScan] = useState<FarmScan | null>(null);
  const [sessionReady,setSessionReady]=useState(false);
  const [sessionNotice,setSessionNotice]=useState("");
  const [restored,setRestored]=useState(false);
  const [now,setNow]=useState(0);
  useEffect(()=>{setNow(Date.now());const timer=window.setInterval(()=>setNow(Date.now()),60000);return ()=>window.clearInterval(timer);},[]);
  const signature = JSON.stringify([latitude,longitude,crop,plantingDate,areaAcres,variety,soilTexture,irrigationMethod,boundary]);
  const currentSignature = useRef(signature);
  currentSignature.current = signature;
  const completedSignature = useRef("");
  const visibleScan = scan && completedSignature.current === signature && now-Date.parse(scan.generatedAt)<=MAX_AGE ? scan : null;
  useEffect(()=>{
    try{
      const saved=readSession(sessionStorage.getItem(SESSION_KEY));
      if(saved){setConfirmed(true);const i=saved.scan.input;setLatitude(String(i.latitude));setLongitude(String(i.longitude));setCrop(i.crop);setPlantingDate(i.plantingDate??"");setAreaAcres(i.areaAcres===null?"":String(i.areaAcres));setVariety(i.variety??"");setSoilTexture(i.soilTexture??"");setIrrigationMethod(i.irrigationMethod??"");setBoundary(i.boundary??[]);setSelectedPlace(saved.place);setPlaceQuery(saved.place);setShowDetails(Boolean(i.plantingDate||i.areaAcres||i.variety||i.soilTexture||i.irrigationMethod));completedSignature.current=signatureForScan(saved.scan);setScan(saved.scan);setRestored(true);}
      else sessionStorage.removeItem(SESSION_KEY);
    }catch{setSessionNotice("Browser session storage is unavailable. Reports will not survive a refresh.");}
    setSessionReady(true);
  },[]);
  useEffect(()=>{if(!sessionReady)return;try{if(visibleScan)sessionStorage.setItem(SESSION_KEY,JSON.stringify({version:1,place:selectedPlace,scan:visibleScan}));else sessionStorage.removeItem(SESSION_KEY);}catch{setSessionNotice("This report cannot be retained after a refresh on this browser.");}},[sessionReady,visibleScan,selectedPlace]);
  useEffect(()=>{
    if(!sessionReady)return;
    try{
      const raw=sessionStorage.getItem("farmmind.walk.v1");
      if(raw&&(!visibleScan||JSON.parse(raw).id!==visibleScan.generatedAt))sessionStorage.removeItem("farmmind.walk.v1");
    }catch{/* The walk UI handles storage errors. */}
  },[sessionReady,visibleScan]);
  function clearActiveField(){setConfirmed(false);invalidateSearch();invalidateGps();setScan(null);setLatitude("");setLongitude("");setCrop("");setBoundary([]);setSelectedPlace("");setPlaceQuery("");setPlantingDate("");setAreaAcres("");setVariety("");setSoilTexture("");setIrrigationMethod("");setRestored(false);setError("");try{sessionStorage.removeItem(SESSION_KEY);}catch{}router.push("/scan");}

  const latitudeNumber = latitude.trim() === "" ? null : Number(latitude);
  const longitudeNumber = longitude.trim() === "" ? null : Number(longitude);
  const coordinatesValid = latitudeNumber !== null
    && longitudeNumber !== null
    && Number.isFinite(latitudeNumber)
    && Number.isFinite(longitudeNumber)
    && latitudeNumber >= -90
    && latitudeNumber <= 90
    && longitudeNumber >= -180
    && longitudeNumber <= 180;
  const boundaryValid=boundary.length===0||Boolean(measureBoundary(boundary));
  const canScan = sessionReady && confirmed && coordinatesValid && crop.trim().length > 0 && boundaryValid && !scanning;
  function clearFieldDetails(){setConfirmed(false);setBoundary([]);setPlantingDate("");setAreaAcres("");setVariety("");setSoilTexture("");setIrrigationMethod("");setScan(null);setRestored(false);}

  function confirmField(p:{lat:number;lon:number}){
    invalidateGps();invalidateSearch();
    const moved=latitudeNumber!==p.lat||longitudeNumber!==p.lon;
    if(moved){
      if(boundary.length&&!window.confirm("Moving the field clears the current drawing and field details. Continue?"))return;
      clearFieldDetails();
      setLatitude(String(p.lat));setLongitude(String(p.lon));
      setPlaceQuery("");
      setSelectedPlace("Field pin · "+p.lat.toFixed(5)+", "+p.lon.toFixed(5));
    }
    setConfirmed(true);setError("");setPlaces([]);
    document.getElementById("crop-select")?.scrollIntoView({block:"center",behavior:"smooth"});
  }

  function useCurrentLocation() {
    if (!("geolocation" in navigator)) {
      setGpsError("This browser does not provide location access. Search for a place or enter coordinates instead.");
      return;
    }
    invalidateSearch();
    setConfirmed(false);
    const request=++gpsGeneration.current;
    setGpsLoading(true);
    setGpsError("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if(request!==gpsGeneration.current)return;
        const nextLatitude = position.coords.latitude;
        const nextLongitude = position.coords.longitude;
        if (nextLatitude < -90 || nextLatitude > 90) {
          setGpsError("The device returned an invalid location. You can still enter coordinates manually.");
          setGpsLoading(false);
          return;
        }
        setLatitude(nextLatitude.toFixed(6));
        setLongitude(nextLongitude.toFixed(6));
        clearFieldDetails();
        setSelectedPlace("Current device location");
        setPlaceQuery("Current device location");
        setPlaces([]);
        setScan(null);
        setError("");
        setGpsLoading(false);
      },
      (locationError) => {
        if(request!==gpsGeneration.current)return;
        const message = locationError.code === locationError.PERMISSION_DENIED
          ? "Location permission was not granted. You can still search for your farm or enter coordinates."
          : locationError.code === locationError.TIMEOUT
            ? "Your device took too long to return a location. Try again or enter coordinates manually."
            : "Your device location is unavailable. Check device location settings or enter coordinates manually.";
        setGpsError(message);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 }
    );
  }

  async function searchPlaces() {
    if (placeQuery.trim().length < 2) return;
    setConfirmed(false);
    invalidateGps();
    const request=++searchGeneration.current;
    setSearching(true);
    setSearchError("");
    setPlaces([]);
    try {
      const response = await fetch("/api/geocode?q=" + encodeURIComponent(placeQuery.trim()), {signal: AbortSignal.timeout(12_000)});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Place search failed.");
      if(request!==searchGeneration.current)return;
      setPlaces(data.results ?? []);
      if (!data.results?.length) setSearchError("No matching places. Try a larger town or enter coordinates below.");
    } catch (err) {
      if(request===searchGeneration.current)setSearchError(err instanceof Error ? err.message : "Place search failed.");
    } finally {
      if(request===searchGeneration.current)setSearching(false);
    }
  }

  function choosePlace(place: Place) {
    invalidateGps();invalidateSearch();
    setLatitude(String(place.latitude));
    setLongitude(String(place.longitude));
    clearFieldDetails();
    setSelectedPlace([place.name, place.region].filter(Boolean).join(", "));
    setPlaceQuery([place.name, place.region].filter(Boolean).join(", "));
    setPlaces([]);
    setSearchError("");
    setScan(null);
    setError("");
  }

  async function submitScan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canScan || latitudeNumber === null || longitudeNumber === null) return;
    const requestedSignature = signature;
    setScanning(true);
    setError("");
    // Keep the previous matching report until the new scan has passed validation.
    const requestInput={latitude:latitudeNumber,longitude:longitudeNumber,crop,plantingDate:plantingDate||null,areaAcres:areaAcres.trim()?Number(areaAcres):null,variety:variety.trim()||null,soilTexture:soilTexture||null,irrigationMethod:irrigationMethod||null,boundary:boundary.length>=3?boundary:null};
    try {
      const response = await fetch("/api/scan", {
        signal: AbortSignal.timeout(55_000),
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestInput)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The scan could not be completed.");
      if (currentSignature.current !== requestedSignature) return;
      const validated=parseScan(data);
      if(!validated||!sameScanInput(validated.input,requestInput))throw Error("The data response could not be verified for this field. Please try a new scan.");
      completedSignature.current = requestedSignature;
      setScan(validated);setRestored(false);setNow(Date.now());
      if(currentPath.current==="/scan") router.push("/report");
    } catch (err) {
      if (currentSignature.current === requestedSignature) setError(err instanceof Error ? err.message : "The scan could not be completed.");
    } finally {
      setScanning(false);
    }
  }


  const fieldTools = (view:"fieldbook"|"satellite"|"photo") => (<FarmCompanion key={view==="photo"?"photo:"+(inspectionCrop??crop):view} view={view}
            latitude={coordinatesValid && confirmed ? latitudeNumber : null}
            longitude={coordinatesValid && confirmed ? longitudeNumber : null}
            crop={view==="photo" ? inspectionCrop ?? crop : crop}
            placeLabel={selectedPlace}
            variety={variety}
            soilTexture={soilTexture}
            irrigationMethod={irrigationMethod}
            plantingDate={plantingDate}
            areaAcres={areaAcres}
            onSelectField={(field) => {
              invalidateGps();invalidateSearch();
              setConfirmed(false);setLatitude(field.latitude.toFixed(6));
              setLongitude(field.longitude.toFixed(6));
              let savedBoundary:Array<{lat:number;lon:number}>=[];
              try{const stored=JSON.parse(localStorage.getItem("farmmind.boundary:"+field.latitude.toFixed(6)+","+field.longitude.toFixed(6))??"null");if(Array.isArray(stored)&&measureBoundary(stored))savedBoundary=stored;}catch{}
              setBoundary(savedBoundary);
              setCrop(field.crop);
              setVariety(field.variety ?? "");
              setSoilTexture(field.soilTexture ?? "");
              setIrrigationMethod(field.irrigationMethod ?? "");
              setPlantingDate(field.plantingDate ?? "");
              setAreaAcres(field.areaAcres === null || field.areaAcres === undefined ? "" : String(field.areaAcres));
              setSelectedPlace(field.name);
              setPlaceQuery(field.name);
              setScan(null);
              setError("");
              router.push("/scan");
            }}
          />);
  const fieldContext = !coordinatesValid||!confirmed?null:(<div className="field-context"><div><span className="eyebrow">SELECTED FIELD</span><strong>{coordinatesValid ? (selectedPlace || latitudeNumber?.toFixed(4)+", "+longitudeNumber?.toFixed(4)) : "No field selected"}</strong><small>{crop || "No crop selected"}{visibleScan ? " · scan available" : ""}</small></div><Link href="/scan" className="secondary-button">{coordinatesValid?"Change field":"Select a field"} <ArrowRight size={14}/></Link></div>);
  const views:Record<View,ReactNode>={
    "/": <Landing report={visibleScan}/>,
    "/scan": <><PageIntro title="Find your farm." description="Start with a village or GPS location. Move the pin onto your crops, confirm it and run a scan."/>
        <section className="workspace-section finder-page" id="scan">
          <form className="finder-layout" onSubmit={submitScan}>
            <div className="input-panel finder-start">
              <small>01 / START NEARBY</small>
              <div className="panel-heading">
                <div className="panel-icon"><MapPin size={18} /></div>
                <div><strong>Where is your farm?</strong><span>Use GPS at the field or search a nearby town</span></div>
              </div>

              <label className="field-label" htmlFor="place-search">VILLAGE OR TOWN</label>
              <div className="place-search">
                <Search size={17} />
                <input id="place-search" value={placeQuery} onChange={(event) => {invalidateSearch();invalidateGps();setConfirmed(false);setPlaceQuery(event.target.value);}} onKeyDown={(event)=>{if(event.key==="Enter"){event.preventDefault();if(!searching)void searchPlaces();}}} placeholder="City, district or village" autoComplete="off" />
                <button type="button" onClick={() => void searchPlaces()} disabled={searching || placeQuery.trim().length < 2} aria-label="Search places">
                  {searching ? <LoaderCircle className="spin" size={17} /> : <ArrowRight size={17} />}
                </button>
              </div>
              <div className="location-actions">
                <button type="button" className="gps-button" onClick={useCurrentLocation} disabled={gpsLoading}>
                  {gpsLoading ? <LoaderCircle className="spin" size={15} /> : <LocateFixed size={15} />}
                  {gpsLoading ? "Finding device location…" : "Use my current location"}
                </button>
                <span>GPS marks your phone. Confirm the field separately.</span>
              </div>
              {gpsError ? <p className="inline-message">{gpsError}</p> : null}
              {searchError ? <p className="inline-message">{searchError}</p> : null}
              {places.length ? (
                <div className="place-results">
                  {places.map((place) => (
                    <button key={place.id ?? place.name + place.latitude} type="button" onClick={() => choosePlace(place)}>
                      <MapPin size={15} />
                      <span><strong>{place.name}</strong><small>{place.region || "Region not supplied"}</small></span>
                      <ChevronDown size={14} />
                    </button>
                  ))}
                </div>
              ) : null}
              {selectedPlace ? <div className="selected-place">{confirmed?<CheckCircle2 size={14}/>:<MapPin size={14}/>} {confirmed?"Field":"Starting point"} · {selectedPlace}</div> : null}

              <div className="coordinate-grid">
                <label>
                  <span className="field-label">LATITUDE</span>
                  <input type="number" step="any" min="-90" max="90" value={latitude} onChange={(event) => { invalidateGps();invalidateSearch();setLatitude(event.target.value); setSelectedPlace(""); clearFieldDetails(); }} placeholder="30.19" required />
                </label>
                <label>
                  <span className="field-label">LONGITUDE</span>
                  <input type="number" step="any" min="-180" max="180" value={longitude} onChange={(event) => { invalidateGps();invalidateSearch();setLongitude(event.target.value); setSelectedPlace(""); clearFieldDetails(); }} placeholder="71.47" required />
                </label>
              </div>
              {latitude !== "" && longitude !== "" && !coordinatesValid ? <p className="inline-message">Enter a valid coordinate pair. The supported latitude range is −90° to 90°.</p> : null}

            </div>
            <FieldFinder lat={coordinatesValid?latitudeNumber:null} lon={coordinatesValid?longitudeNumber:null} confirmed={confirmed} onConfirm={confirmField} onEdit={()=>setConfirmed(false)} locked={scanning}/>
            <div className="input-panel finder-crop">
              <small>03 / SCAN</small>
              <div className="panel-heading crop-heading">
                <div className="panel-icon"><Sprout size={18} /></div>
                <div><strong>Crop details</strong><span>Used to frame the field bulletin</span></div>
              </div>
              <label className="field-label" htmlFor="crop-select">CROP TYPE</label>
              <div className="select-wrap">
                <select id="crop-select" value={crop} onChange={(event) => { if(event.target.value!==crop){setVariety("");setPlantingDate("");setScan(null);setRestored(false);}setCrop(event.target.value); }} required>
                  <option value="">Select a crop</option>
                  {cropOptions.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
                <ChevronDown size={16} />
              </div>

              <button className="details-toggle" type="button" onClick={() => setShowDetails(!showDetails)}>
                <span>Personal crop profile <small>Optional · improves relevance</small></span>
                <ChevronDown className={showDetails ? "rotate" : ""} size={16} />
              </button>
              {showDetails ? (
                <div className="optional-grid">
                  <label>
                    <span className="field-label">PLANTING DATE</span>
                    <input type="date" value={plantingDate} onChange={(event) => setPlantingDate(event.target.value)} />
                  </label>
                  <label>
                    <span className="field-label">FIELD AREA · ACRES</span>
                    <input type="number" min="0.0001" step="any" value={areaAcres} onChange={(event) => setAreaAcres(event.target.value)} placeholder="Optional" />
                  </label>
                  <label>
                    <span className="field-label">VARIETY / HYBRID</span>
                    <input type="text" maxLength={80} value={variety} onChange={(event) => setVariety(event.target.value)} placeholder="Enter variety if known" />
                  </label>
                  <label>
                    <span className="field-label">SOIL TEXTURE</span>
                    <select value={soilTexture} onChange={(event) => setSoilTexture(event.target.value)}>
                      <option value="">Not sure / not tested</option>
                      <option value="Sandy">Sandy</option>
                      <option value="Sandy loam">Sandy loam</option>
                      <option value="Loam">Loam</option>
                      <option value="Clay loam">Clay loam</option>
                      <option value="Clay">Clay</option>
                      <option value="Silty">Silty</option>
                    </select>
                  </label>
                  <label>
                    <span className="field-label">IRRIGATION METHOD</span>
                    <select value={irrigationMethod} onChange={(event) => setIrrigationMethod(event.target.value)}>
                      <option value="">Not specified</option>
                      <option value="Canal / surface">Canal / surface</option>
                      <option value="Flood basin">Flood basin</option>
                      <option value="Furrow">Furrow</option>
                      <option value="Drip">Drip</option>
                      <option value="Sprinkler">Sprinkler</option>
                      <option value="Rainfed">Rainfed</option>
                      <option value="Other / mixed">Other / mixed</option>
                    </select>
                  </label>
                </div>
              ) : null}
              {!confirmed?<p className="scan-help" role="status">Confirm the pin on your field before scanning.</p>:!crop?<p className="scan-help" role="status">Choose the crop growing in this field.</p>:!boundaryValid?<p className="scan-help" role="status">Finish or clear the optional boundary before scanning.</p>:<p className="scan-help" role="status">Ready to scan. No account needed.</p>}
              {coordinatesValid && <a className="walk-jump" href="#field-boundary">{boundary.length ? "Review field boundary" : "Large farm? Mark corners for a guided photo walk"} ↓</a>}
              <button className="scan-button" type="submit" disabled={!canScan}>
                {scanning ? <><LoaderCircle className="spin" size={18} /> Collecting public data…</> : <>Run deep scan <ArrowRight size={18} /></>}
              </button>
              <div className="form-footnote"><ShieldCheck size={14} /> A scan sends the selected field details to FarmMind. Completed reports stay in this browser tab for up to 24 hours. Saved farms are stored separately.</div>
            </div>
          </form>
          {coordinatesValid && latitudeNumber !== null && longitudeNumber !== null ? <BoundaryPlanner key={latitudeNumber.toFixed(6)+","+longitudeNumber.toFixed(6)} latitude={latitudeNumber} longitude={longitudeNumber} points={boundary} onChange={setBoundary} onApply={(acres)=>{setAreaAcres(String(acres));setShowDetails(true);setScan(null);}} /> : null}
          {fieldTools("fieldbook")}
          {error ? <div className="error-banner" role="alert"><CircleAlert size={18} /><div><strong>Scan could not complete</strong><span>{error}</span>{visibleScan?<Link href="/report">Open your previous dated report</Link>:null}</div><button type="button" onClick={() => setError("")} aria-label="Dismiss error"><X size={16} /></button></div> : null}
        </section>

        {scanning ? (
          <section className="loading-section">
            <div className="loading-orbit"><span /><span /><span /><Satellite size={26} /></div>
            <div><div className="eyebrow">REQUEST IN PROGRESS</div><h2>Reading the available signals.</h2><p>Copernicus Sentinel-2, NASA, Open-Meteo, ISRIC and NASA POWER are queried independently. A source that does not respond will be marked unavailable.</p></div>
          </section>
        ) : null}

</>,
    "/report": <><PageIntro title="Your field report." description="Check the dates, review the forecast and decide where to inspect your crop."/>{fieldContext}{visibleScan?<div className="report-age" role="status"><span>{sessionNotice?sessionNotice+" · ":""}{restored?"Restored from this browser tab · ":""}Report generated {localTimestamp(visibleScan.generatedAt)}. {now-Date.parse(visibleScan.generatedAt)>6*3600000?"Conditions may have changed. Run a new scan before an important decision.":"Check each source date before acting."}</span><Link href="/scan">Refresh field data</Link></div>:null}{        visibleScan && scan ? (
          <section className="report-section" id="scan-report">
            <div className="report-topline">
              <div><div className="eyebrow"><span>04</span> FIELD BULLETIN</div><span className="report-location"><MapPin size={14} /> {scan.input.latitude.toFixed(4)}, {scan.input.longitude.toFixed(4)} · {scan.input.crop}</span></div>
              <div className="report-timestamp"><Clock3 size={14} /> Generated {localTimestamp(scan.generatedAt)}</div>
            </div>

            <div className="report-hero">
              <div className="report-headline">
                <span className="eyebrow">THE FIELD READOUT</span>
                <h2>{scan.bulletin.headline}</h2>
                <p>{scan.bulletin.diagnosis}</p>
                <div className="bulletin-method">
                  <><Activity size={14} /> Rule-based interpretation · no AI-generated measurements</>
                </div>
              </div>
              <div className="health-card">
                <div className="health-card-label">PUBLIC DATA COVERAGE</div>
                <div className="health-score">{scan.dataCoverage.percent}<span>%</span></div>
                <div className="health-meter"><span style={{ width: scan.dataCoverage.percent + "%" }} /></div>
                <div className="health-card-foot"><span>{scan.dataCoverage.availableSources} of {scan.dataCoverage.totalSources} feeds usable</span><strong>{scan.sources.filter(source=>source.status==="partial").length} partial</strong></div>
                <p>Coverage reports provider availability only. It is not a crop-health or yield score.</p>
              </div>
            </div>

            <nav className="jump-links" aria-label="Report sections"><a href="#checks">Today’s checks</a><a href="#readings">Readings</a>{scan.weather.forecast.length>0&&<a href="#outlook">Forecast</a>}<a href="#photo-walk">Photo walk</a><a href="#sources">Sources</a></nav>
            <div id="checks" className="farmer-summary" aria-label="What to check first"><span className="eyebrow">YOUR NEXT STEPS / پہلے کیا دیکھیں</span><h3>What should I check today?</h3><p>These suggestions are for field inspection, not treatment instructions.</p><ol>{scan.bulletin.actionsToday.map((item,index)=><li key={index}><span>{index+1}</span><p>{item}</p></li>)}</ol><div className="farmer-summary-foot"><strong>{scan.dataCoverage.availableSources===0?"No usable data was returned.":scan.dataCoverage.availableSources<scan.dataCoverage.totalSources?"Some sources are missing.":"All five sources returned at least partial data."}</strong><p>Missing data does not mean the crop is healthy or unhealthy.</p><p lang="ur" dir="rtl">اہم فیصلہ کرنے سے پہلے خود کھیت کا معائنہ کریں۔</p></div></div>
            <ForecastStrip scan={scan}/>
            <SaveFieldHistory key={scan.generatedAt} scan={scan} place={selectedPlace}/><div className="report-crosslinks"><Link href="/crop-plan">Crop plan & journal <ArrowRight size={15}/></Link><Link href="/water">Water planner <ArrowRight size={15}/></Link><Link href="/satellite">Satellite archive <ArrowRight size={15}/></Link><Link href="/workspace">Save report to workspace <ArrowRight size={15}/></Link></div>
            <div className="score-section" id="readings">
              <div className="subsection-heading"><div><span className="eyebrow">RAW FIELD SIGNALS</span><h3>Field readings</h3></div><span className="method-note">Units and sources</span></div>
              <div className="score-grid signal-summary-grid">
                <Stat label="Latest NDVI" value={numberText(scan.vegetation.latest,3)} detail={scan.sources.find(source=>source.id==="ndvi")?.name.includes("Sentinel-2") ? (scan.input.boundary?.length?"Sentinel-2 · 10 m sampled boundary pixels · unitless":"Sentinel-2 · 10 m point sample · unitless") : scan.sources.find(source=>source.id==="ndvi")?.name.includes("MODIS") ? "NASA MODIS · 250 m · unitless" : "No valid satellite sample"} />
                <Stat label="Root-zone moisture" value={numberText(scan.weather.soilRoot,3)} detail="Open-Meteo model · m³/m³" />
                <Stat label="Forecast maximum" value={numberText(scan.weather.temperatureMaxNext7dC,1," °C")} detail="Next seven days" />
                <Stat label="Soil nitrogen" value={numberText(scan.soil.nitrogen?.value??null,2)} detail={scan.soil.nitrogen?.unit??"Unavailable"} />
                <Stat label="Soil pH" value={numberText(scan.soil.ph?.value??null,2)} detail={scan.soil.ph?.unit??"Unavailable"} />
                <Stat label="Solar radiation" value={numberText(scan.solar.averageKwhM2Day,2)} detail="NASA POWER · kWh/m²/day" />
                <Stat label="WaPOR relative moisture" value={numberText(scan.wapor.relativeSoilMoisturePercent,1,"%")} detail={scan.wapor.date ? "FAO WaPOR · 300 m · normalized interval · " + dateText(scan.wapor.date) : "Unavailable"} />
              </div>
              <p className="score-disclaimer">These readings each come from a specific source. A dash means there was no usable reading.</p>
            </div>

            <div className="report-grid report-grid-main">
              <div className="report-card vegetation-card">
                <div className="card-heading"><div><span className="eyebrow">01 / FROM SPACE</span><h3>Vegetation over time</h3></div><Satellite size={19} /></div>
                <NdviChart scan={scan} />
                <div className="mini-stats">
                  <Stat label="Latest NDVI" value={numberText(scan.vegetation.latest, 3)} detail={scan.vegetation.latestDate ? dateText(scan.vegetation.latestDate) : "No composite"} />
                  <Stat label="Previous" value={numberText(scan.vegetation.previous, 3)} />
                  <Stat label="Trend" value={scan.vegetation.trend === "unknown" ? "Unknown" : scan.vegetation.trend} />
                </div>
              </div>
              <div className="report-card weather-card" id="weather">
                <div className="card-heading"><div><span className="eyebrow">02 / SKY & ROOT ZONE</span><h3>Weather conditions</h3></div><CloudSun size={19} /></div>
                <div className="weather-grid">
                  <Stat label="Temperature now" value={numberText(scan.weather.temperatureNowC, 1, "°")} icon={<ThermometerSun size={14} />} />
                  <Stat label="Max · next 7d" value={numberText(scan.weather.temperatureMaxNext7dC, 1, "°")} icon={<Sun size={14} />} />
                  <Stat label="Rain · past 24h" value={numberText(scan.weather.rainPast24hMm, 1, " mm")} icon={<Droplets size={14} />} />
                  <Stat label="Rain · next 24h" value={numberText(scan.weather.rainNext24hMm, 1, " mm")} icon={<CloudSun size={14} />} />
                  <Stat label="Rain · next 7d" value={numberText(scan.weather.rainNext7dMm, 1, " mm")} icon={<Droplets size={14} />} />
                  <Stat label="Reference ET₀ · 7d" value={numberText(scan.weather.referenceEt0Next7dMm, 1, " mm")} icon={<Sun size={14} />} detail="FAO-56 reference" />
                  <Stat label="Vapour pressure deficit" value={numberText(scan.weather.vpdKpa, 2, " kPa")} icon={<Wind size={14} />} />
                  <Stat label="Surface moisture" value={numberText(scan.weather.soilSurface, 3)} detail="0–1 cm · m³/m³" />
                  <Stat label="Root-zone moisture" value={numberText(scan.weather.soilRoot, 3)} detail="9–27 cm · m³/m³" />
                </div>
                <div className="forecast-table">
                  <div className="forecast-table-heading"><strong>Seven-day field outlook</strong><span>Daily model forecast</span></div>
                  {scan.weather.forecast.length ? scan.weather.forecast.map((day) => (
                    <div className="forecast-row" key={day.date}>
                      <span>{new Intl.DateTimeFormat("en", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day.date + "T00:00:00Z"))}</span>
                      <strong>{numberText(day.maxC, 0, "°")}</strong>
                      <span><Droplets size={12} /> {numberText(day.rainMm, 1, " mm")}</span>
                      <span>ET₀ {numberText(day.et0Mm, 1, " mm")}</span>
                    </div>
                  )) : <p className="forecast-empty">No daily forecast values were returned for this scan.</p>}
                </div>
                <div className="weather-footnote">Soil moisture and VPD are modelled values, not in-field sensor readings. ET₀ is reference evapotranspiration for well-watered grass, not a crop-specific irrigation prescription.</div>
              </div>
            </div>

            <div className="report-grid report-grid-secondary">
              <div className="report-card">
                <div className="card-heading"><div><span className="eyebrow">03 / BELOW THE SURFACE</span><h3>Soil profile</h3></div><Sprout size={19} /></div>
                <div className="soil-grid">
                  <Stat label="pH · 0–5 cm" value={numberText(scan.soil.ph?.value ?? null, 2)} detail={scan.soil.ph?.unit} />
                  <Stat label="Nitrogen" value={numberText(scan.soil.nitrogen?.value ?? null, 2)} detail={scan.soil.nitrogen?.unit} />
                  <Stat label="Clay" value={numberText(scan.soil.clay?.value ?? null, 1)} detail={scan.soil.clay?.unit} />
                  <Stat label="Sand" value={numberText(scan.soil.sand?.value ?? null, 1)} detail={scan.soil.sand?.unit} />
                  <Stat label="CEC" value={numberText(scan.soil.cec?.value ?? null, 1)} detail={scan.soil.cec?.unit} />
                </div>
                <div className="weather-footnote">SoilGrids values are gridded predictions for the mapped soil profile, not a sample taken from this field.</div>
              </div>
              <div className="report-card">
                <div className="card-heading"><div><span className="eyebrow">04 / SUNLIGHT</span><h3>Solar radiation</h3></div><Sun size={19} /></div>
                <div className="solar-stat">
                  <span className="solar-number">{numberText(scan.solar.averageKwhM2Day, 2)}</span>
                  <span className="solar-unit">kWh/m²/day</span>
                </div>
                <p className="solar-copy">Mean daily all-sky surface shortwave radiation from NASA POWER.</p>
                <div className="solar-period"><CalendarDays size={15} /> {scan.solar.startDate && scan.solar.endDate ? dateText(scan.solar.startDate) + " — " + dateText(scan.solar.endDate) : "Observation window unavailable"}<span>{scan.solar.daysUsed} valid days</span></div>
                <div className="power-history">
                  <div className="forecast-table-heading"><strong>Recent NASA POWER agroclimate</strong><span>Daily grid data · {scan.solar.timeStandard === "LST" ? "Local solar time" : "UTC"}</span></div>
                  {scan.climateHistory.slice(-7).map(day=>(
                    <div className="power-history-row" key={day.date}>
                      <span>{dateText(day.date)}</span>
                      <strong>{numberText(day.maxC,1,"°")}</strong>
                      <span>Rain {numberText(day.rainMm,1," mm")}</span>
                      <span>RH {numberText(day.humidityPct,0,"%")}</span>
                      <span>Solar {numberText(day.solarKwhM2Day,1)}</span>
                    </div>
                  ))}
                  {!scan.climateHistory.length?<p className="forecast-empty">No daily historical values were returned.</p>:null}
                </div>
                <p className="weather-footnote">NASA POWER daily agroclimatology is gridded climate data, not a nearby weather-station observation. Recent near-real-time values may be revised.</p>
              </div>
            </div>

            <div className="report-grid report-grid-secondary">
              <div className="report-card">
                <div className="card-heading"><div><span className="eyebrow">05 / DECISION LIMITS</span><h3>What the data cannot prove</h3></div><ShieldCheck size={19} /></div>
                <ul className="decision-limits">
                  <li>Weather and satellite data alone do not confirm pest or disease presence.</li>
                  <li>Mapped SoilGrids values are not a laboratory soil test from this field.</li>
                  <li>Modelled moisture is not a sensor reading or irrigation prescription.</li>
                  <li>NDVI does not identify a crop variety, diagnose a disease or predict yield.</li>
                </ul>
              </div>
              <div className="report-card action-card">
                <div className="card-heading"><div><span className="eyebrow">06 / FIELD BULLETIN</span><h3>What to check next</h3></div><Activity size={19} /></div>
                <div className="action-group">
                  <div className="action-label"><span>01</span><strong>Today</strong></div>
                  <ul>{scan.bulletin.actionsToday.map((item, index) => <li key={index}>{item}</li>)}</ul>
                </div>
                <div className="action-group">
                  <div className="action-label"><span>02</span><strong>This week</strong></div>
                  <ul>{scan.bulletin.actionsThisWeek.map((item, index) => <li key={index}>{item}</li>)}</ul>
                </div>
                <div className="yield-note"><span className="eyebrow">YIELD OUTLOOK</span><p>{scan.bulletin.yieldNote}</p></div>
              </div>
            </div>

            <div id="photo-walk"><FieldWalk key={scan.generatedAt} scan={scan}/></div>
            <div className="sources-section" id="sources">
              <div className="subsection-heading"><div><span className="eyebrow">PROVENANCE / 07</span><h3>Where every signal came from.</h3></div><span className="method-note">Source status from this scan</span></div>
              <div className="sources-list">{scan.sources.map((source) => <SourceRow key={source.id} source={source} />)}</div>
              <div className="integrity-note"><ShieldCheck size={17} /><p><strong>Data integrity note.</strong> A missing source is never replaced with sample data. Unavailable measurements stay blank. FarmMind deliberately avoids unvalidated composite health, disease, drought and yield scores.</p></div>
            </div>

            <div className="report-actions">
              <div className="report-action-buttons">
                <button type="button" className="secondary-button" onClick={() => window.print()}>Print / save PDF <ExternalLink size={14} /></button>
                <button type="button" className="secondary-button" onClick={() => { setScan(null); router.push("/scan"); }}>New scan <ArrowRight size={15} /></button>
              </div>
              <span>Report generated {localTimestamp(scan.generatedAt)}</span>
            </div>
          </section>
         ) : <EmptyReport />}</>,
    "/satellite": <><PageIntro title="See your field from space." description="Explore real regional scene previews and acquisition dates."/>{fieldContext}<div className="platform-content">{fieldTools("satellite")}</div></>,
    "/crop-doctor": <><PageIntro title="Inspect your crop." description="Use visual observations and guided field checks. Photo review is optional and not a confirmed diagnosis."/><div className="platform-content"><label className="tool-crop-select">Crop for inspection<select value={inspectionCrop ?? crop} onChange={e=>setInspectionCrop(e.target.value)}><option value="">Select crop</option>{cropOptions.map(c=><option key={c}>{c}</option>)}</select></label>{fieldTools("photo")}</div></>,
    "/crops": <><PageIntro title="Crop library." description="Search nine crops by name or season. Open a profile to check growth stages and field inspection tips."/><CropLibrary onChooseCrop={nextCrop=>{if(nextCrop!==crop){setVariety("");setPlantingDate("");setScan(null);setRestored(false);}setCrop(nextCrop);router.push("/scan");}}/></>,
    "/crop-plan": <><PageIntro title="Your crop plan." description="Growth-stage information, personal field context and your inspection journal."/>{fieldContext}<div className="platform-content">{coordinatesValid&&crop ? <>{!visibleScan?<p className="scan-help">Crop reference and field journal are available without a scan. Weather and satellite context will appear after a scan.</p>:null}<CropIntelligence key={latitudeNumber?.toFixed(6)+","+longitudeNumber?.toFixed(6)+":"+crop}
              crop={crop}
              fieldKey={latitudeNumber!.toFixed(6) + "," + longitudeNumber!.toFixed(6)}
              plantingDate={plantingDate||null}
              variety={variety||null}
              soilTexture={soilTexture||null}
              irrigationMethod={irrigationMethod||null}
              region={selectedPlace}
              weather={{
                temperatureMaxNext7dC: visibleScan?.weather.temperatureMaxNext7dC??null,
                rainNext7dMm: visibleScan?.weather.rainNext7dMm??null,
                referenceEt0Next7dMm: visibleScan?.weather.referenceEt0Next7dMm??null,
                soilRoot: visibleScan?.weather.soilRoot??null
              }}
              soil={visibleScan?.soil??{ph:null,nitrogen:null}}
              vegetationTrend={visibleScan?.vegetation.trend??"unknown"}
            />

</> : <div className="platform-empty"><Sprout size={28}/><h2>Choose your field and crop first.</h2><p>You can use the crop journal without running a scan.</p><Link href="/scan" className="primary-link">Choose field and crop <ArrowRight size={15}/></Link></div>}</div></>,
    "/water": <><PageIntro title="Water planner." description="Use the seven-day forecast and a crop coefficient to estimate water demand. Check field conditions before irrigating."/>{fieldContext}<div className="platform-content">{visibleScan&&scan ? <>            <WaterPlanner key={scan.generatedAt} crop={scan.input.crop} et0={scan.weather.referenceEt0Next7dMm} rain={scan.weather.rainNext7dMm} areaAcres={scan.input.areaAcres} waporFraction={scan.wapor.relativeSoilMoistureFraction} waporDate={scan.wapor.date} />
</> : <EmptyReport/>}</div></>,
    "/markets": <><PageIntro title="Pakistan market prices." description="Search wholesale prices by crop and market, or consult the official market listings."/><MarketWorkspace initialCrop={crop}/></>,
    "/history": <><PageIntro title="Field history." description="Save a scan after each visit to compare satellite readings from different dates."/><div className="platform-content"><FieldHistory/></div></>,
    "/workspace": <><PageIntro title="Your farm workspace." description="Manage saved fields and portable backups. Cloud archive is optional."/>{fieldContext}<div className="platform-content"><div className="workspace-session-controls"><div><strong>Active field and report</strong><p>Completed reports are retained in this browser tab for up to 24 hours. Clearing the active field does not delete saved farms or journals.</p>{sessionNotice?<p role="status">{sessionNotice}</p>:null}</div><button type="button" className="secondary-button" onClick={clearActiveField}>Clear active field</button></div><div className="workspace-history-link"><Link href="/history"><CalendarDays size={18}/> View saved field history <ArrowRight size={15}/></Link><p>Keep dated observations separate from the temporary report.</p></div>{fieldTools("fieldbook")}</div><CloudWorkspace scan={visibleScan}/></>,
    "/research": <><PageIntro title="Data and methods." description="Check where a reading came from, how much ground it covers and what it can tell you about your field."/><nav className="jump-links research-jump" aria-label="Research sections">{["sources","method","geometry","data","limitations","references"].map((id,i)=><a key={id} href={"#research-"+id}>{["Sources","Calculations","Sampling","Reading a report","Limits","References"][i]}</a>)}</nav><ResearchMethodology/><FarmResources/><div className="platform-content"><div className="platform-empty"><h2>Read the farmer guide.</h2><p>Practical onboarding in English and Urdu.</p><Link href="/guide" className="primary-link">Open guide <ArrowRight size={16}/></Link></div></div></>
  };
  return <ViewContext.Provider value={views}><div className="app-shell platform-shell">
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <header className="site-header platform-header">
      <Link href="/" className="brand" aria-label="FarmMind home"><span className="brand-mark"><Leaf size={19} strokeWidth={1.8}/></span><span className="brand-name">farm<span>mind</span></span><span className="brand-edition">FIELD INTELLIGENCE</span></Link>
      <nav className="desktop-rail" aria-label="Main pages">{navigation.filter(([url])=>["/","/report","/crops","/workspace"].includes(url)).map(([href,title])=><Link key={href} href={href} aria-current={pathname===href?"page":undefined}>{title}</Link>)}</nav>
      <button id="tool-toggle" type="button" aria-label={mobileNavOpen?"Close navigation":"Open navigation"} aria-expanded={mobileNavOpen} aria-controls="primary-navigation" onClick={()=>setMobileNavOpen(open=>!open)}>{mobileNavOpen?<X size={19}/>:<LayoutGrid size={17}/>}Tools</button>
      <SiteMenu open={mobileNavOpen} close={()=>setMobileNavOpen(false)}/>
      <Link href="/scan" className="header-scan"><ScanLine size={17}/>Field scan</Link>
    </header>
    <main id="main-content" className="platform-main">{children}</main>
    <nav aria-label="Quick access" className="phone-rail">{([["/","Home"],["/scan","Scan"],["/report","Report"],["/workspace","Saved"]] as const).map(([href,title])=>{const Icon=toolIcons[href];return <Link key={href} href={href} aria-current={pathname===href?"page":undefined}><Icon size={20}/>{title}</Link>})}</nav>
    <footer className="site-footer"><div className="footer-brand"><span className="brand-mark"><Leaf size={18}/></span><span className="brand-name">farm<span>mind</span></span></div><p>Field intelligence, grounded in public data.</p><div className="footer-links"><Link href="/research">Methodology</Link><Link href="/guide">Farmer guide</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><a href="https://github.com/lockasumsahm/FarmMind/issues" target="_blank" rel="noreferrer">Feedback <ExternalLink size={12}/></a><a href="https://github.com/lockasumsahm/FarmMind" target="_blank" rel="noreferrer">GitHub <ExternalLink size={12}/></a></div><div className="footer-bottom"><span>© {new Date().getFullYear()} FarmMind</span><span>Built for transparent agricultural decision support</span></div></footer>
  </div></ViewContext.Provider>;
}
