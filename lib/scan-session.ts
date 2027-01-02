import {z} from "zod";
import type {FarmScan} from "./farmmind";
const n=z.number().finite(),v=n.nullable(),t=z.string().max(10000),d=z.string().date(),dt=z.string().max(50).nullable();
const point=z.object({lat:n.min(-90).max(90),lon:n.min(-180).max(180)});
const input=z.object({latitude:n.min(-90).max(90),longitude:n.min(-180).max(180),crop:z.string().min(1).max(40),plantingDate:d.nullable(),areaAcres:n.positive().max(100000).nullable(),variety:z.string().max(80).nullable(),soilTexture:z.string().max(40).nullable(),irrigationMethod:z.string().max(60).nullable(),boundary:z.array(point).min(3).max(100).nullable()});
const soil=z.object({value:v,unit:t}).nullable();
export const scanSchema=z.object({
 walk:z.array(point.extend({ndvi:n.min(-1).max(1).nullable(),date:d.nullable()})).max(3).optional(),
 aiStatus:z.enum(["not-configured","unavailable","used"]),input,
 vegetation:z.object({latest:v,previous:v,trend:z.enum(["rising","steady","falling","unknown"]),latestDate:dt,series:z.array(z.object({date:d,ndvi:n.min(-1).max(1)})).max(200)}),
 weather:z.object({temperatureNowC:v,temperatureMaxNext7dC:v,rainPast24hMm:v,rainNext24hMm:v,rainNext7dMm:v,referenceEt0Next7dMm:v,vpdKpa:v,windKmh:v,soilSurface:v,soilRoot:v,heatwaveDaysNext7d:v,forecast:z.array(z.object({date:d,maxC:v,rainMm:v,et0Mm:v})).max(7),observedAt:dt}),
 soil:z.object({ph:soil,nitrogen:soil,clay:soil,sand:soil,cec:soil}),
 solar:z.object({timeStandard:z.literal("LST").optional(),averageKwhM2Day:v,startDate:dt,endDate:dt,daysUsed:n.int().nonnegative()}),
 climateHistory:z.array(z.object({date:d,meanC:v,maxC:v,minC:v,rainMm:v,humidityPct:v,windMps:v,solarKwhM2Day:v})).max(366),
 wapor:z.object({relativeSoilMoistureFraction:v,relativeSoilMoisturePercent:v,date:dt,updatedAt:dt,resolutionM:n.positive()}),
 dataCoverage:z.object({availableSources:n.int().min(0).max(5),totalSources:z.literal(5),percent:n.min(0).max(100)}),
 bulletin:z.object({headline:t,diagnosis:t,actionsToday:z.array(t).max(30),actionsThisWeek:z.array(t).max(30),yieldNote:t,method:z.enum(["rules","ai-assisted"])}),
 sources:z.array(z.object({id:z.enum(["ndvi","weather","soil","solar","wapor"]),name:t,status:z.enum(["available","partial","unavailable"]),detail:t,dataAsOf:dt,url:z.string().url().refine(u=>u.startsWith("https://"))})).length(5),
 generatedAt:z.string().datetime({offset:true})
}).refine(s=>new Set(s.sources.map(x=>x.id)).size===5&&s.dataCoverage.availableSources===s.sources.filter(x=>x.status!=="unavailable").length&&s.dataCoverage.percent===s.dataCoverage.availableSources*20);
export const SESSION_KEY="farmmind.active-report.v1",MAX_AGE=86400000;
export function parseScan(value:unknown):FarmScan|null{const p=scanSchema.safeParse(value);return p.success?p.data:null;}
export function sameScanInput(a:unknown,b:unknown){const x=input.safeParse(a),y=input.safeParse(b);return x.success&&y.success&&JSON.stringify(x.data)===JSON.stringify(y.data);}
export function readSession(raw:string|null,now=Date.now()):{scan:FarmScan;place:string}|null{
 if(!raw||raw.length>500000)return null;
 try{const p=z.object({version:z.literal(1),place:z.string().max(300),scan:scanSchema}).safeParse(JSON.parse(raw));if(!p.success)return null;const age=now-Date.parse(p.data.scan.generatedAt);return age>=-60000&&age<=MAX_AGE?{scan:p.data.scan,place:p.data.place}:null;}catch{return null;}
}
export function signatureForScan(s:FarmScan){const i=s.input;return JSON.stringify([String(i.latitude),String(i.longitude),i.crop,i.plantingDate??"",i.areaAcres===null?"":String(i.areaAcres),i.variety??"",i.soilTexture??"",i.irrigationMethod??"",i.boundary??[]]);}
