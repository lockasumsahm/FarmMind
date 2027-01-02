export type Pin = {lat:number;lon:number};
export type WindowGrid = {west:number;north:number;size:number};
export type Cover = WindowGrid & {classes:string;spots:Pin[]};
const resolution=12000; // WorldCover pixels per degree
export function windowFor(p:Pin){
  const lat=Math.min(87,3*Math.floor(p.lat/3)),lon=Math.min(177,3*Math.floor(p.lon/3));
  const tile=(lat<0?"S":"N")+String(Math.abs(lat)).padStart(2,"0")+(lon<0?"W":"E")+String(Math.abs(lon)).padStart(3,"0");
  const size=384;
  const offset=(v:number)=>Math.max(0,Math.min(36000-size,Math.floor(v*resolution)-size/2));
  const x=offset(p.lon-lon),y=offset(lat+3-p.lat);
  return {tile,x,y,size,west:lon+x/resolution,north:lat+3-y/resolution};
}
export function cell(grid:WindowGrid,p:Pin){
  // Include the last pixel at exact southern and eastern tile seams.
  const pixel=(v:number)=>Math.abs(v-grid.size)<1e-7?grid.size-1:Math.floor(v);
  const col=pixel((p.lon-grid.west)*resolution),row=pixel((grid.north-p.lat)*resolution);
  return col<0||row<0||col>=grid.size||row>=grid.size?-1:row*grid.size+col;
}
export function distance(a:Pin,b:Pin){
  return 111195*Math.hypot(a.lat-b.lat,(a.lon-b.lon)*Math.cos(a.lat*Math.PI/180));
}
// Keep only crop pixels surrounded by mapped crops. Spread hints across the map.
export function suggest(grid:WindowGrid,values:Uint8Array,pin:Pin){
  const {size,north,west}=grid;
  const candidates:Array<Pin & {d:number}>=[];
  for(let y=3;y<size-3;y+=4)for(let x=3;x<size-3;x+=4){
    if(values[y*size+x]!==40)continue;
    let hits=0,built=false;
    for(let r=y-3;r<=y+3;r++)for(let c=x-3;c<=x+3;c++){
      const v=values[r*size+c];
      if(v===40)hits++;
      if(v===50||v===80)built=true;
    }
    if(hits<40||built)continue;
    const p={lat:north-(y+.5)/resolution,lon:west+(x+.5)/resolution};
    candidates.push({...p,d:distance(pin,p)});
  }
  const spots:Pin[]=[];
  for(const p of candidates.sort((a,b)=>a.d-b.d)){
    if(spots.every(q=>distance(p,q)>=350))spots.push({lat:p.lat,lon:p.lon});
    if(spots.length===3)break;
  }
  return spots;
}
