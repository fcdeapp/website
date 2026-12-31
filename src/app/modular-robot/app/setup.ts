import {sites,loads,zones,type Change,type Item,type Plan,type Maps,type MapSet,type SiteData} from "./contract";

export const initial:Plan={from:"apgujeong",to:"bangbae_grand_xi",seed:1773,load:loads.find(c=>c.id==="50")!,
  start:[],end:[],mode:"full",items:[],populate:true,linked:false,error:2,hold:false};
export const fresh=()=>crypto.getRandomValues(new Uint32Array(1))[0]%1000000;
export type Data={geo:Maps;from:SiteData;to:SiteData};
export const matches=(data:Data|null,p:Plan):data is Data=>data?.from.key===p.from&&data.to.key===p.to;
export function positions(p:Plan,{geo,from,to}:Data){
  const next={...p,start:p.start.length?p.start:geo.configuration(from,p.load,p.seed,"from"),
    end:p.end.length?p.end:geo.configuration(to,p.load,p.seed,"to")};
  if(p.populate){
    const w=geo.worlds(from,to,p.seed);
    const current=p.items.filter(i=>!i.generated);
    const before=geo.furnish(w.fromHome,loads,next.start,p.load,current,p.seed);
    next.items=geo.furnish(w.toHome,loads,next.end,p.load,before,p.seed+9981);
    next.populate=false;
  }
  return next;
}
export function checkItem(item:Item,items:Item[],p:Plan,geo:Maps,world:MapSet){
  if(!geo.validateItem(item)||items.length>=80)return "invalidItem";
  const box=geo.obstacleBox(item);
  if(!geo.valid(world[item.zone],box,items.filter(o=>o.zone===item.zone))||
    (item.zone==="fromHome"&&p.mode!=="arrival"&&geo.overlap(box,geo.envelope(p.start,p.load,.018))))return "occupied";
  return "";
}
// Import only editable, bounded inputs. Never restore app sessions, authority,
// rendered meshes, URLs, measurements, target paths or controller outputs.
export function parse(file:string,geo:Maps):Plan{
  const v=JSON.parse(file);
  if(!["deulso-field/1","deulso-scenario/1"].includes(v?.format)||!v.config)throw Error("invalid");
  const {from,to,seed,mode,hold,error,start,end,load,items}=v.config;
  const c=loads.find(q=>q.id===load?.id);
  if(!c||typeof from!=="string"||typeof to!=="string"||from===to||!Object.hasOwn(sites,from)||!Object.hasOwn(sites,to)||
    !Number.isInteger(seed)||seed<0||seed>99999999||typeof hold!=="boolean"||![0,2,5,10,20].includes(error)||
    !["full","origin","arrival"].includes(mode)||!Array.isArray(items)||items.length>80||
    [start,end].some(p=>!Array.isArray(p)||p.length!==3||!p.every(x=>Number.isFinite(x)&&Math.abs(x)<200)))throw Error("invalid");
  function clean(o:Item,i:number){
    if(!o||typeof o.kind!=="string"||!geo.validateItem(o)||Math.abs(o.angle)>20)throw Error("invalidItem");
    const {zone,x,y,angle,length,width,height,kind,speed,range}=o;
    const item:Item={id:i+1,zone,x,y,angle,length,width,height,kind,speed,range};
    if(kind==="furniture"){
      const furniture=loads.find(q=>q.id===o.model);
      if(!furniture)throw Error("invalidItem");
      item.model=furniture.id;item.generated=o.generated===true;
      [item.length,item.width,item.height]=furniture.size;
    }
    return item;
  }
  const schedule:NonNullable<Plan["schedule"]>=[];
  const edits=v.format==="deulso-field/1"?v.edits:v.config.schedule;
  if(Array.isArray(edits)){
    if(edits.length>2400)throw Error("invalid");
    for(const q of edits){
      // Server, app and manual permission events are never replayed.
      if(q?.op==="control")continue;
      if(!Number.isInteger(q?.tick)||q.tick<0||q.tick>18000||q.tick<(schedule[schedule.length-1]?.tick??0))throw Error("invalid");
      const {op,tick}=q;
      const event:Change={op};
      if(op==="fault"){event.lidarOff=q.lidarOff===true;event.cameraOff=q.cameraOff===true}
      else if(op==="clear"&&zones.includes(q.zone))event.zone=q.zone;
      else if(["remove","add","move"].includes(op)){
        if(op!=="add"){
          if(!Number.isInteger(q.id)||q.id<1||q.id>5000)throw Error("invalid");
          event.id=q.id;
        }
        if(op!=="remove")event.item=clean(q.item,0);
      }else throw Error("invalid");
      schedule.push({tick,...event});
    }
  }
  return {from,to,seed,mode,hold,error,start,end,load:c,linked:false,items:items.map(clean),
    schedule,repeat:schedule.length>0&&v.config.repeat!==false};
}
export function scatter(p:Plan,geo:Maps,world:MapSet,zone:string,seed:number){
  const items=p.items.slice(),r=geo.random(seed),[x,y,u,v]=world[zone].bounds;
  const count=Math.min(80,items.length+3);
  for(let k=0;k<500&&items.length<count;k++){
    const o=geo.pickItem(zone,["carton","column","person","barrier"][Math.floor(r()*4)],
      x+r()*(u-x),y+r()*(v-y),Math.round(r()*4)*Math.PI/2);
    o.id=1+Math.max(0,...items.map(a=>a.id));
    if(o.kind==="person"){o.speed=.8;o.range=1.8}
    if(!checkItem(o,items,p,geo,world))items.push(o);
  }
  return items;
}
export const blank:Item={id:0,zone:zones[0],kind:"carton",x:0,y:0,angle:0,length:.6,width:.42,height:.52,speed:0,range:0};
