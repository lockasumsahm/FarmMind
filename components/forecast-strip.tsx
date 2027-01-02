"use client";
import {useState} from "react";
import type {FarmScan} from "@/lib/farmmind";

const metrics=[
  ["maxC","Daily high","°C"],
  ["rainMm","Rain","mm"],
  ["et0Mm","Reference ET","mm"]
] as const;
export function ForecastStrip({scan}:{scan:FarmScan}){
  const [metric,select]=useState(0);
  const [key,label,unit]=metrics[metric];
  const start=Date.parse(scan.generatedAt.slice(0,10)+"T00:00:00Z");
  const days=Array.from({length:7},(_,i)=>{
    const date=new Date(start+i*86400000);
    const row=scan.weather.forecast.find(d=>d.date===date.toISOString().slice(0,10));
    return {date,value:row?.[key]??null};
  });
  const usable=days.flatMap(d=>d.value??[]);
  if(!scan.weather.forecast.length)return null;
  const lower=Math.min(0,...usable);
  const range=Math.max(0,...usable)-lower||1;
  const zero=-lower/range*100;
  return <section id="outlook" className="outlook" aria-label="Weekly forecast comparison">
    <div className="outlook-head"><div><span className="topic">Open-Meteo · UTC</span><h3>Seven-day outlook</h3></div>
    <div className="tool-tabs">{metrics.map((m,i)=><button type="button" key={m[0]} aria-pressed={metric===i} onClick={()=>select(i)}>{m[1]}</button>)}</div></div>
    <div className="week" data-kind={key} aria-live="polite" aria-label={label+" in "+unit}>
    {days.map(({date,value})=><div key={date.toISOString()}>
      <strong>{value===null?"—":Number(value.toFixed(key==="et0Mm"?2:1))}</strong>
      <div className="week-bar" aria-hidden="true"><i style={{bottom:zero+"%"}}/>{value!==null&&<b style={{bottom:(zero+100*Math.min(0,value)/range)+"%",height:(100*Math.abs(value)/range)+"%"}}/>}</div>
      <span>{date.toLocaleDateString("en",{weekday:"short",timeZone:"UTC"})}</span>
      <small>{date.toLocaleDateString("en-GB",{day:"numeric",month:"short",timeZone:"UTC"})}</small>
    </div>)}
    </div>
    <p>{label} ({unit}). {key==="et0Mm"?"Reference ET estimates water loss from well-watered grass. Your crop’s needs may differ.":key==="rainMm"?"Forecast precipitation for each UTC day.":"Forecast maximum air temperature for each UTC day."} {usable.length<7?"A dash means no reading.":""}</p>
  </section>;
}
