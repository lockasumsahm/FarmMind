import {fromUrl} from "geotiff";
import {z} from "zod";
import {rateLimitResponse,readRequestBytes,sameOriginRequest} from "@/lib/http-security";
import {windowFor,suggest} from "@/lib/field-finder";

export const runtime="nodejs";
export const maxDuration=25;
const schema=z.object({lat:z.number().finite().min(-85).max(85),lon:z.number().finite().min(-180).max(180)});
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const fail=(status:number,error:string)=>Response.json({error},{status,headers});

export async function POST(request:Request){
  if(!sameOriginRequest(request))return fail(403,"Use the FarmMind map.");
  const limited=await rateLimitResponse(request,{bucket:"field-finder",limit:24,windowMs:600000});
  if(limited)return limited;
  if(request.headers.get("content-type")?.split(";")[0].trim()!=="application/json")return fail(415,"Use JSON.");
  const bytes=await readRequestBytes(request,512);
  if(!bytes)return fail(413,"Request too large.");
  let body;
  try{body=JSON.parse(new TextDecoder().decode(bytes));}catch{return fail(400,"Invalid JSON.");}
  const parsed=schema.safeParse(body);
  if(!parsed.success)return fail(400,"Check map coordinates.");
  const pin=parsed.data;
  const {tile,x,y,size,west,north}=windowFor(pin);
  const url="https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_"+tile+"_Map.tif";
  const signal=AbortSignal.any([request.signal,AbortSignal.timeout(18000)]);
  try{
    const tiff=await fromUrl(url,{maxRanges:1,allowFullFile:false},signal);
    const image=await tiff.getImage();
    const [left,,,top]=image.getBoundingBox();
    if(image.getWidth()!==36000||image.getHeight()!==36000||image.getGeoKeys()?.GeographicTypeGeoKey!==4326||
       Math.abs(left+x/12000-west)>1e-7||Math.abs(top-y/12000-north)>1e-7)throw Error();
    const values=await image.readRasters({window:[x,y,x+size,y+size],interleave:true,samples:[0],signal});
    if(!(values instanceof Uint8Array)||values.length!==size*size||!values.some(v=>v>0))throw Error();
    const grid={size,west,north};
    return Response.json({...grid,classes:Buffer.from(values).toString("base64"),spots:suggest(grid,values,pin),source:"ESA WorldCover 2021 v200",tile},{headers});
  }catch{
    return fail(503,"Land cover unavailable here. Place the pin manually or retry.");
  }
}
