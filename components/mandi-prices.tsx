"use client";

import { useEffect, useState } from "react";
import { ArrowUpRight, ChartNoAxesCombined, CircleAlert, LoaderCircle, MapPin } from "lucide-react";

type PriceRow = {
  date:string|null;
  market:string|null;
  commodity:string|null;
  fairQualityPrice:number|null;
  pricePerKg:number|null;
  minimum:number|null;
  maximum:number|null;
  unit:string|null;
  province:string|null;
  region:string|null;
  source:string;
};
type Payload = {
  data?:PriceRow[];
  latestDate?:string|null;
  source?:string;
  error?:string;
  setupUrl?:string;
  officialPunjabServiceUrl?:string;
};

function money(value:number|null) {
  if(value===null)return "—";
  return "Rs "+new Intl.NumberFormat("en-PK",{maximumFractionDigits:2}).format(value);
}
function unitLabel(unit:string|null) {
  if(unit==="pkr_per_kg")return "per kg";
  if(unit==="pkr_per_100kg")return "per 100 kg";
  if(unit==="pkr_per_dozen")return "per dozen";
  return "reported unit";
}

export function MandiPrices({crop,market}:{crop:string;market:string}) {
  const [status,setStatus]=useState<"loading"|"ready"|"setup"|"empty"|"error">("loading");
  const [rows,setRows]=useState<PriceRow[]>([]);
  const [latestDate,setLatestDate]=useState<string|null>(null);
  const [message,setMessage]=useState("");
  const [attempt,setAttempt]=useState(0);

  useEffect(()=>{
    if(!crop||!market){setStatus("empty");return;}
    const controller=new AbortController();
    setStatus("loading");setMessage("");setRows([]);setLatestDate(null);
    const params=new URLSearchParams({crop:crop.toLowerCase().replace(/[^a-z0-9_-]+/g,"-"),market});
    fetch("/api/mandi-prices?"+params.toString(),{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(15000)]),cache:"no-store"})
      .then(async response=>{
        const payload=await response.json() as Payload;
        if(controller.signal.aborted)return;
        if(response.status===503&&payload.setupUrl){setStatus("setup");setMessage(payload.error??"Mandi price feed is not connected.");return;}
        if(response.status===404){setStatus("empty");setMessage(payload.error??"No recent price was reported for this market.");return;}
        if(!response.ok)throw new Error(payload.error??"Mandi prices could not be loaded.");
        const valid=(payload.data??[]).filter(row=>row.date&&row.commodity&&row.market);
        setRows(valid);setLatestDate(payload.latestDate??valid[0]?.date??null);
        setStatus(valid.length?"ready":"empty");
      })
      .catch(error=>{
        if(controller.signal.aborted)return;
        setMessage(error instanceof Error?error.message:"Mandi prices could not be loaded.");
        setStatus("error");
      });
    return ()=>controller.abort();
  },[crop,market,attempt]);

  return (
    <section className="report-card mandi-prices">
      <div className="card-heading">
        <div><span className="eyebrow">05 / LOCAL MARKET</span><h3>Wholesale mandi prices</h3></div>
        <ChartNoAxesCombined size={19}/>
      </div>
      {status==="loading"?<div className="mandi-state"><LoaderCircle className="spin" size={17}/> Checking the latest reported wholesale prices…</div>:null}
      {status==="setup"?(
        <div className="mandi-setup">
          <p>Live in-app price retrieval is not connected. Read the published market reports directly for {market.replace(/-/g," ")} — no account is required to browse the public pages.</p>
          <div className="mandi-links">
            <a href="https://pakdatahub.com/mandi" target="_blank" rel="noreferrer">Browse reported prices <ArrowUpRight size={13}/></a>
            <a href="https://www.amis.pk/" target="_blank" rel="noreferrer">Official Punjab AMIS <ArrowUpRight size={13}/></a>
          </div>
        </div>
      ):null}
      {status==="empty"?<div className="mandi-state"><MapPin size={16}/>{message||"No recent reported price was found for this crop and market."}</div>:null}
      {status==="error"?<><div className="mandi-state mandi-error" role="alert"><CircleAlert size={16}/>{message}</div><div className="mandi-links"><button type="button" className="secondary-button" onClick={()=>setAttempt(n=>n+1)}>Retry market lookup</button><a href="https://www.amis.pk/" target="_blank" rel="noreferrer">Official Punjab market reports <ArrowUpRight size={13}/></a></div></>:null}
      {status==="ready"?(
        <>
          <div className="mandi-meta"><span>{rows[0]?.market} · {rows[0]?.province??rows[0]?.region}</span><strong>Latest report {latestDate}</strong></div>
          <div className="mandi-table">
            {rows.slice(0,8).map((row,index)=>(
              <div className="mandi-row" key={String(row.date)+"-"+String(row.commodity)+"-"+index}>
                <div><strong>{row.commodity}</strong><small>{row.date} · {unitLabel(row.unit)}</small></div>
                <strong>{money(row.pricePerKg??row.fairQualityPrice)}<small>{unitLabel(row.pricePerKg!==null?"pkr_per_kg":row.unit)}</small></strong>
              </div>
            ))}
          </div>
          <p className="weather-footnote">Source: {rows[0]?.source}. These are wholesale reference prices reported through PakDataHub, not farm-gate offers, guaranteed sale prices or a forecast. Confirm the current rate with the market committee before trading.</p>
          <div className="mandi-links"><a href="https://pakdatahub.com/mandi" target="_blank" rel="noreferrer">View full mandi data <ArrowUpRight size={13}/></a></div>
        </>
      ):null}
    </section>
  );
}
