import type {Point} from "./field-planning";
import type {Pixel} from "./sentinel-ndvi";

export type WalkStop = Point & { ndvi:number|null; date:string|null };

export function metres(a:Point,b:Point){
  const r=Math.PI/180;
  const h=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;
  return 12742017.6*Math.asin(Math.sqrt(Math.min(1,h)));
}

// Only compare pixels from one recent acquisition. Geometry-only stops carry no reading.
export function planWalk(points:Point[],pixels:Pixel[],date:string|null,now=Date.now()):WalkStop[]{
  const age=date ? now-Date.parse(date+"T00:00:00Z") : NaN;
  const clear=age>=0 && age<=30*86400000 ? pixels.filter(p=>
    Number.isFinite(p.ndvi)&&Math.abs(p.ndvi)<=1&&points.some(q=>q.lat===p.lat&&q.lon===p.lon)
  ).sort((a,b)=>a.ndvi-b.ndvi) : [];
  const stops:WalkStop[]=[];
  const first=clear[0];
  const last=[...clear].reverse().find(p=>metres(p,first)>=20 && p.ndvi>first.ndvi);
  if(last) stops.push({...first,date},{...last,date});
  while(stops.length<3){
    const candidates=points.map(p=>({p,spacing:stops.length?Math.min(...stops.map(q=>metres(p,q))):Infinity}))
      .filter(x=>x.spacing>=20).sort((a,b)=>b.spacing-a.spacing);
    if(!candidates.length)break;
    const point=candidates[0].p;
    const pixel=clear.find(p=>p.lat===point.lat&&p.lon===point.lon);
    stops.push({...point,ndvi:pixel?.ndvi??null,date:pixel?date:null});
  }
  return stops;
}
