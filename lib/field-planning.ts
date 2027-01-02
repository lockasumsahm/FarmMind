export type Point = { lat: number; lon: number };
const R = 6371008.8;
const rad = (v: number) => v * Math.PI / 180;
export function measureBoundary(points: Point[]) {
  if (points.length < 3 || points.length > 100 || points.some(p => !Number.isFinite(p.lat) || !Number.isFinite(p.lon) || Math.abs(p.lat)>90 || Math.abs(p.lon)>180)) return null;
  const origin=points[0];
  const xy=points.map(p=>({x: R*rad(p.lon-origin.lon)*Math.cos(rad(origin.lat)), y:R*rad(p.lat-origin.lat)}));
  if(xy.some(p=>Math.hypot(p.x,p.y)>20000)) return null;
  const cross=(a:typeof xy[number],b:typeof xy[number],c:typeof xy[number])=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  const on=(a:typeof xy[number],b:typeof xy[number],c:typeof xy[number])=>Math.abs(cross(a,b,c))<1e-6 && c.x>=Math.min(a.x,b.x)-1e-6 && c.x<=Math.max(a.x,b.x)+1e-6 && c.y>=Math.min(a.y,b.y)-1e-6 && c.y<=Math.max(a.y,b.y)+1e-6;
  let twiceArea=0, perimeter=0;
  for(let i=0;i<xy.length;i++){
    const a=xy[i], b=xy[(i+1)%xy.length];
    const length=Math.hypot(a.x-b.x,a.y-b.y);
    if(length<0.1) return null;
    perimeter+=length; twiceArea+=a.x*b.y-b.x*a.y;
    for(let j=i+1;j<xy.length;j++){
      if(j===i+1 || (i===0 && j===xy.length-1)) continue;
      const c=xy[j],d=xy[(j+1)%xy.length];
      if((cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0)||on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)) return null;
    }
  }
  const m2=Math.abs(twiceArea)/2;
  if(m2<1) return null;
  return {m2,hectares:m2/10000,acres:m2/4046.8564224,perimeter};
}
export function waterScenario(et0:number|null,kc:number|null,rain:number|null,areaAcres:number|null){
  if(et0===null||kc===null||!Number.isFinite(et0)||!Number.isFinite(kc)||et0<0||kc<=0||kc>2) return null;
  const etc=et0*kc;
  const difference=rain!==null&&Number.isFinite(rain)&&rain>=0?Math.max(0,etc-rain):null;
  return {etc,difference,volumeM3:areaAcres!==null&&Number.isFinite(areaAcres)&&areaAcres>0?etc*areaAcres*4046.8564224/1000:null};
}
