import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimitResponse, sameOriginRequest } from "@/lib/http-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const slug = z.string().trim().min(2).max(60).regex(/^[a-z0-9_-]+$/i);
const cache = new Map<string,{expiresAt:number;value:unknown}>();
const pending = new Map<string,Promise<unknown>>();

type PriceRow = {
  date?:unknown;
  market?:unknown;
  commodity?:unknown;
  fqp?:unknown;
  fqp_per_kg?:unknown;
  min?:unknown;
  max?:unknown;
  unit?:unknown;
  province?:unknown;
  region?:unknown;
  market_slug?:unknown;
  commodity_slug?:unknown;
};

function finite(value:unknown):number|null {
  if(value===null||value===undefined||value==="")return null;
  const number=typeof value==="number"?value:Number(value);
  return Number.isFinite(number)&&number>0?number:null;
}

async function load(crop:string,market:string) {
  const key=crop+":"+market;
  const cached=cache.get(key);
  if(cached&&cached.expiresAt>Date.now())return cached.value;
  const running=pending.get(key);
  if(running)return running;
  const task=(async()=>{
    const url=new URL("https://api.pakdatahub.com/v1/agri/latest");
    url.searchParams.set("crop",crop);
    url.searchParams.set("market",market);
    const response=await fetch(url,{
      headers:{"X-API-Key":process.env.PAKDATAHUB_API_KEY??"","Accept":"application/json"},
      signal:AbortSignal.timeout(8_000),
      cache:"no-store"
    });
    if(response.status===401)throw new Error("The PakDataHub API key was rejected. Check PAKDATAHUB_API_KEY.");
    if(response.status===404)throw new Error("No market or crop match was found by the price provider.");
    if(!response.ok)throw new Error("The mandi price provider returned HTTP "+response.status+".");
    const payload=await response.json() as {success?:boolean;data?:PriceRow[];sources?:Record<string,string>;source?:string};
    if(payload.success!==true||!Array.isArray(payload.data))throw new Error("The mandi price provider returned an unexpected response.");
    const rows=payload.data.map(row=>{
      const date=typeof row.date==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(row.date)&&!Number.isNaN(Date.parse(row.date+"T00:00:00Z"))?row.date:null;
      const unit=typeof row.unit==="string"?row.unit:null;
      const fqp=finite(row.fqp);
      const pricePerKg=finite(row.fqp_per_kg);
      return {
        date,
        market:typeof row.market==="string"?row.market:null,
        commodity:typeof row.commodity==="string"?row.commodity:null,
        fairQualityPrice:fqp,
        pricePerKg,
        minimum:finite(row.min),
        maximum:finite(row.max),
        unit,
        province:typeof row.province==="string"?row.province:null,
        region:typeof row.region==="string"?row.region:null,
        source:typeof row.province==="string"&&payload.sources?.[row.province]?payload.sources[row.province]:payload.source??"Provincial agriculture market information service"
      };
    }).filter(row=>row.date&&row.market&&row.commodity&&(row.pricePerKg!==null||row.fairQualityPrice!==null))
      .sort((a,b)=>String(b.date).localeCompare(String(a.date)));
    const result={
      provider:"PakDataHub",
      source:"Punjab and Sindh agriculture department market information services, as attributed by the provider",
      currency:"PKR",
      crop,
      market,
      data:rows.slice(0,30),
      latestDate:rows[0]?.date??null,
      retrievedAt:new Date().toISOString()
    };
    if(cache.size>=250)cache.delete(cache.keys().next().value as string);
    cache.set(key,{expiresAt:Date.now()+30*60_000,value:result});
    return result;
  })();
  pending.set(key,task);
  try{return await task;}finally{pending.delete(key);}
}

export async function GET(request:Request) {
  if(!sameOriginRequest(request))return NextResponse.json({error:"Cross-origin requests are not allowed."},{status:403});
  const limited=await rateLimitResponse(request,{bucket:"mandi-prices",limit:20,windowMs:10*60_000});
  if(limited)return limited;
  const url=new URL(request.url);
  const parsed=z.object({crop:slug,market:slug}).safeParse({
    crop:url.searchParams.get("crop"),
    market:url.searchParams.get("market")
  });
  if(!parsed.success)return NextResponse.json({error:"Provide a supported crop and market slug."},{status:400});
  if(!process.env.PAKDATAHUB_API_KEY)return NextResponse.json({
    error:"Mandi prices are not connected. Add a free PakDataHub API key as PAKDATAHUB_API_KEY.",
    provider:"PakDataHub",
    setupUrl:"https://pakdatahub.com/docs/api-agri",
    officialPunjabServiceUrl:"https://pitb.gov.pk/amis"
  },{status:503,headers:{"Cache-Control":"no-store"}});
  try {
    const result=await load(parsed.data.crop.toLowerCase(),parsed.data.market.toLowerCase());
    const data=(result as {data?:unknown[]}).data??[];
    if(!data.length)return NextResponse.json({error:"No recent reported wholesale price was found for this crop and market.",data:[]},{status:404});
    return NextResponse.json(result,{headers:{"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
  } catch(error) {
    const message=error instanceof Error?error.message:"Mandi prices are temporarily unavailable.";
    const status=message.includes("No market or crop match")?404:502;
    return NextResponse.json({error:message,data:[]},{status,headers:{"Cache-Control":"no-store"}});
  }
}
