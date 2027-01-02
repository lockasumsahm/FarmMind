import { rateLimitResponse, sameOriginRequest } from "@/lib/http-security";
import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 40;

const coordinate = (min:number,max:number) => z.string().trim()
  .regex(/^-?(?:\d+(?:\.\d*)?|\.\d+)$/, "Coordinate must be a decimal number")
  .transform(Number)
  .refine(value=>Number.isFinite(value)&&value>=min&&value<=max, "Coordinate is outside the supported range");

const inputSchema = z.object({
  latitude: coordinate(-90,90),
  longitude: coordinate(-180,180)
});

type StacAsset = { href?: string; roles?: string[]; title?: string };
type StacFeature = {
  id?: string;
  collection?: string;
  properties?: {
    datetime?: string;
    "eo:cloud_cover"?: number;
    platform?: string;
    constellation?: string;
    gsd?: number;
    instruments?: string[];
  };
  assets?: Record<string, StacAsset>;
  links?: Array<{ rel?: string; href?: string }>;
};

function safeHttps(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

async function searchCollection(collection:string,latitude:number,longitude:number,datetime:string) {
  const response = await fetch("https://earth-search.aws.element84.com/v1/search", {
    method:"POST",
    headers:{"Content-Type":"application/json",Accept:"application/geo+json"},
    body:JSON.stringify({
      collections:[collection],
      intersects:{type:"Point",coordinates:[longitude,latitude]},
      datetime,
      limit:40
    }),
    signal:AbortSignal.timeout(16_000),
    next:{revalidate:3600}
  });
  if(!response.ok) throw new Error(collection+" catalogue returned HTTP "+response.status);
  const payload=await response.json() as {features?:StacFeature[]};
  return (payload.features??[]).map(feature=>{
    const previewUrl=safeHttps(feature.assets?.thumbnail?.href)
      ?? safeHttps(feature.assets?.reduced_resolution_browse?.href);
    const sceneUrl=safeHttps(feature.links?.find(link=>link.rel==="self")?.href);
    const cloud=feature.properties?.["eo:cloud_cover"];
    const stamp=feature.properties?.datetime;
    return {
      id:feature.id??"",
      collection:feature.collection??collection,
      date:typeof stamp==="string"&&Number.isFinite(Date.parse(stamp))?stamp:null,
      cloudCover:typeof cloud==="number"&&Number.isFinite(cloud)&&cloud>=0&&cloud<=100?cloud:null,
      platform:feature.properties?.platform??feature.properties?.constellation??collection,
      resolutionM:typeof feature.properties?.gsd==="number"&&Number.isFinite(feature.properties.gsd)?feature.properties.gsd:null,
      previewUrl,
      sceneUrl
    };
  }).filter(scene=>scene.id&&scene.date&&scene.previewUrl);
}

export async function GET(request:Request) {
  if(!sameOriginRequest(request))return NextResponse.json({error:"Cross-origin requests are not allowed."},{status:403});
  const limited=await rateLimitResponse(request,{bucket:"imagery",limit:20,windowMs:10*60_000});
  if(limited)return limited;
  const url=new URL(request.url);
  const parsed=inputSchema.safeParse({
    latitude:url.searchParams.get("latitude"),
    longitude:url.searchParams.get("longitude")
  });
  if(!parsed.success) return NextResponse.json({error:"Provide a valid latitude and longitude."},{status:400});
  const {latitude,longitude}=parsed.data;
  const end=new Date(),start=new Date(end.getTime()-180*86_400_000);
  const datetime=start.toISOString()+"/"+end.toISOString();
  const [sentinel,landsat]=await Promise.allSettled([
    searchCollection("sentinel-2-l2a",latitude,longitude,datetime),
    searchCollection("landsat-c2-l2",latitude,longitude,datetime)
  ]);
  const scenes=[
    ...(sentinel.status==="fulfilled"?sentinel.value:[]),
    ...(landsat.status==="fulfilled"?landsat.value:[])
  ].sort((a,b)=>{
    const cloudA=a.cloudCover??101,cloudB=b.cloudCover??101;
    if(cloudA!==cloudB && Math.abs(cloudA-cloudB)>20) return cloudA-cloudB;
    return Date.parse(b.date??"")-Date.parse(a.date??"");
  }).slice(0,12);
  const providersAvailable=[sentinel,landsat].filter(result=>result.status==="fulfilled").length;
  if(!providersAvailable) {
    const errors=[sentinel,landsat].map(result=>result.status==="rejected"?String(result.reason):"");
    return NextResponse.json({error:"Satellite catalogues are temporarily unavailable.",scenes:[],providerErrors:errors},{status:502});
  }
  return NextResponse.json({
    scenes,
    searchedFrom:start.toISOString(),
    searchedTo:end.toISOString(),
    provider:"Element 84 Earth Search STAC · Copernicus Sentinel-2 L2A and USGS Landsat Collection 2 Level-2",
    resolution:"Scene browse thumbnails; not field-resolution imagery",
    attribution:"Contains modified Copernicus Sentinel data and USGS Landsat Collection 2 data",
    sourceUrls:[
      "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a",
      "https://earth-search.aws.element84.com/v1/collections/landsat-c2-l2"
    ],
    catalogueStatus:{
      sentinel2:sentinel.status==="fulfilled"?"available":"unavailable",
      landsat:landsat.status==="fulfilled"?"available":"unavailable"
    }
  },{
    headers:{
      "Cache-Control":"private, no-store",
      "X-Content-Type-Options":"nosniff"
    }
  });
}
