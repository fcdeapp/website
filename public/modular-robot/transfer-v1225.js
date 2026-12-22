// Playback design. Explicit, dimensional kinematics. No trial verdicts or navigation inputs.
// World units m. +Z up. +X is the long axis of a loaded carrier. Truck front points toward -Y.
// Loaded envelope includes the tray, wheel modules and clearance for the two padded straps.
export const TOP=12.44, BAY=2.25, BERTH=-2.52, REAR=-5.97, ROOM=6.94;
export const REST=.166, CARRY=.212, SKIN=.012, PAD=.006, DOOR=1.04, HEADER=2.32;
export const MID=3.08, MARGIN=.025, STAGE_GAP=.02;
// The truck's bed boards are 20 mm below its calibrated sill. A removable
// 40 mm work deck meets the transfer bridge 20 mm above that sill.
export const LINER=.04, SETBACK=.18, PARK=1.52, TRAY_HALF=1.405;
const LIFT_DOCK=7.70;
const half=Math.PI/2;
export const truckIDs=['01_porter2_high','02_bongo3_lift','03_mighty_24_high','04_mighty_34_high','05_megatruck_5_wing'];
// Lower edge above deck from the model's deployed rear geometry over the cargo corridor.
// Tests recompute this table using individual part draw ranges, not whole shared buffers.
export const roof=[1.734,1.744,1.915,2.015,2.315];
const saturate=v=>Math.max(0,Math.min(1,v));
const ease=v=>v*v*v*(10+v*(-15+v*6));
const lerp=(a,b,f)=>a+(b-a)*f;

export function packageSize(product){
  if(!product||!Array.isArray(product.mm)||product.mm.length!==3||
     !product.mm.every(v=>Number.isFinite(v)&&v>0)||!(product.kg>0&&product.kg<=200))throw Error('Invalid product measurements');
  const [u,v,h]=product.mm.map(x=>x/1000);
  const mattress=product.id===10,bookcase=product.id===89;
  const turn=v>u;
  const along=turn?v:u, across=turn?u:v;
  const length=bookcase?h:along,width=mattress?h:across,height=mattress?across:bookcase?along:h;
  // The mattress rolls so the buckle ends on top. Reserve the full hardware
  // depth above the padding rather than treating the buckle as flat webbing.
  const wrap=mattress ? .026 : SKIN;
  const x=Math.max(1.04,length+.07),y=Math.max(.668,width+.04),z=CARRY+height+wrap;
  const required=z+STAGE_GAP+MARGIN;
  return {id:product.id,along,across,h,turn,roll:mattress,pitch:bookcase,x,y,z,length,width,height,wrap,
    minimumTruck:roof.findIndex(r=>r>=required),required};
}

export function liftFit(dims,lift){
  const [w,d,h]=lift.car,[dw,dh]=lift.door;
  const gaps={sides:(w-dims.y)/2,depth:(d-dims.x)/2,ceiling:h-dims.z,jamb:(dw-dims.y)/2,lintel:dh-dims.z};
  const margin=Math.min(...Object.values(gaps));
  if(!Number.isFinite(margin))throw Error('Incomplete car dimensions');
  return {lift,gaps,margin,method:margin+1e-8>=MARGIN?'lift':'window'};
}

// Exact projected housing during tilt. The moving vertical coordinate keeps its
// lower edge on the tilting support, including between horizontal and upright.
export function footprint(dims,angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  return {l:dims.pitch?dims.along*c+dims.h*s:dims.along,
    w:dims.roll?dims.across*c+dims.h*s:dims.across,
    h:dims.h*c+(dims.roll?dims.across:dims.pitch?dims.along:0)*s};
}

// Kinematic display only. Use the rolling radii and axle spacing of the POD
// assembly. The portable tray determines the module spacing for each product.
// Each leg contains a pivot, a straight line, or motion by an external carrier.
export const RADIUS=.05, HALF_TRACK=.115, INSERT_STROKE=.99;
export function moduleLayout(d){
  const corners=[];
  for(const sx of [-1,1])for(const sy of [-1,1])
    corners.push({sx,sy,x:sx*(d.x/2-.167),y:sy*(d.y/2-.148)});
  return corners;
}

function steering(corners,p,q,special,previous){
  const lifted=special==='ladder'||special==='truck';
  const turn=q.yaw-p.yaw;
  const dx=lifted?0:q.x-p.x,dy=lifted?0:q.y-p.y;
  const approach=INSERT_STROKE*(p.insert-q.insert);
  if(turn&&(dx||dy||approach))throw Error('Separate rotation from translation');
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  const drive=corners.map(({x,y,sx},i)=>{
    const vx=dx*c+dy*s+sx*approach-y*turn;
    const vy=dy*c-dx*s+x*turn;
    // Both wheels are reversible. Avoid the unnecessary half turn on backing up.
    const angle=Math.abs(vy)<1e-10?0:Math.abs(vx)<1e-10?half:Math.atan(vy/vx);
    const travel=vx*Math.cos(angle)+vy*Math.sin(angle);
    const [left,right]=previous[i];
    return {angle,travel,left,right};
  });
  const wait=1.60*Math.max(...drive.map(a=>Math.abs(a.angle)));
  const after=drive.map(a=>[a.left+(a.travel-HALF_TRACK*turn)/RADIUS,a.right+(a.travel+HALF_TRACK*turn)/RADIUS]);
  return {drive,wait,turn,after};
}

function phase(seg,t){
  const elapsed=saturate((t-seg.start)/seg.seconds)*seg.seconds;
  const {wait}=seg;
  const motion=ease(saturate((elapsed-wait)/(seg.seconds-2*wait)));
  const steering=wait>0?ease(saturate(Math.min(elapsed,seg.seconds-elapsed)/wait)):0;
  return {motion,steering};
}

export function planTransfer({from,to,product,lifts,truckIndex,deck,station,roadMetres}){
  const dims=packageSize(product);
  if(from===to||!lifts[from]||!lifts[to]||!Number.isFinite(roadMetres)||!(roadMetres>0))throw Error('Unknown direction');
  if(!Number.isFinite(deck)||!Number.isInteger(truckIndex)||dims.minimumTruck<0||
     !(roof[truckIndex]>=dims.required))throw Error('Truck headroom');
  const ends=[from,to].map(site=>({site,...liftFit(dims,lifts[site])}));
  const needsStation=ends.some(q=>q.method==='window');
  const deckZ=deck+STAGE_GAP;
  const x=needsStation?station?.loadX:LIFT_DOCK;
  const low=needsStation?station?.bottom.z:0;
  if(needsStation){
    const top=station?.sample(0),lower=station?.sample(1);
    if(!top||![x,low,top.z,top.x,top.y,lower.x,lower.y,lower.z].every(Number.isFinite)||
       Math.hypot(top.z-TOP,top.x-BAY,top.y-BERTH)>.001||!(low>deckZ&&low<TOP)||
       Math.hypot(lower.x+2.82-x,lower.z-low,lower.y-BERTH)>.001)throw Error('Invalid station datum');
  }
  const layers=[],chapters=[],layout=moduleLayout(dims);
  let accum=layout.map(()=>[0,0]);
  let clock=0,side=0;
  let p={x:BAY-4.8,y:ROOM,z:TOP,yaw:0,rise:REST,tilt:0,insert:0,strap:0,cradle:1,
    cabin:TOP,doors:0,sled:0,platform:ends[0].method==='lift'?0:low,
    rear:0,truckY:0,dock:0,secure:0,assistant:0,scan:0};
  function run(action,seconds,values={},special=''){
    if(!Object.keys(values).every(k=>k in p&&Number.isFinite(values[k])))throw Error('Unknown or nonfinite coordinate for '+action);
    const next={...p,...values};
    const {drive,wait,turn,after}=steering(layout,p,next,special,accum);
    seconds+=2*wait;
    layers.push({action,start:clock,seconds,side,base:p,end:next,special,drive,wait,turn});
    accum=after;
    chapters.push({action,time:clock,seconds,side});
    p=next;clock+=seconds;
  }

  function unit(out) {
    const end=ends[side],windowRoute=end.method==='window';
    const car=-.12-end.lift.car[1]/2;
    const action=(id,seconds,v,kind)=>run((out?'out_':'in_')+id,seconds,v,kind);
    if(out){
      action('inspect',2.2,{assistant:1,scan:1});
      action('approach',3.1,{insert:1});
      action('strap',9.4,{strap:1});
      action('raise',2,{rise:CARRY});
      action('unlock',1,{cradle:0,assistant:0});
      if(dims.roll||dims.pitch)action('tilt',3.8,{tilt:half});
      action('door',5.5,{x:BAY});
      action('turn',2.6,{yaw:-half});
      action('hall',3.8,{y:MID});
      if(windowRoute){
        action('window',5.1,{y:BERTH});
        action('ladder',7,{sled:1,x:station.bottom.x,z:low},'ladder');
        action('slide',3.5,{x});
        action('level',3.4,{z:deckZ,platform:deckZ});
      }else{
        action('request',2,{doors:1});
        action('board',5.1,{y:car});
        action('close',1.75,{doors:0});
        action('lift',5.8,{z:0,cabin:0});
        action('open',1.7,{doors:1});
        action('leave',4.5,{y:MID});
        action('turnLobby',2.1,{yaw:0,doors:0});
        action('lobby',4.2,{x});
        action('turnDock',2.2,{yaw:-half});
        action('dock',4.7,{y:BERTH});
        action('level',2.1,{z:deckZ,platform:deckZ});
      }
    }else{
      if(windowRoute){
        action('level',3.6,{z:low,platform:low});
        action('slide',3.5,{x:station.bottom.x});
        action('ladder',7.4,{sled:0,x:BAY,z:TOP},'ladder');
        action('window',5.1,{y:MID});
      }else{
        action('level',2.1,{z:0,platform:0});
        action('dock',5.5,{y:MID});
        action('turnDock',2.1,{yaw:-Math.PI});
        action('lobby',4.3,{x:BAY});
        action('turnLobby',2.2,{yaw:-half});
        action('request',2,{doors:1});
        action('board',5.3,{y:car});
        action('close',1.8,{doors:0});
        action('lift',6.1,{z:TOP,cabin:TOP});
        action('open',1.9,{doors:1});
        action('leave',4.65,{y:MID});
      }
      action('hall',4.2,{y:ROOM,doors:0});
      action('turn',2.9,{yaw:0});
      action('door',5.7,{x:BAY+4.8});
      if(dims.roll||dims.pitch)action('tilt',3.9,{tilt:0});
      action('support',1.8,{cradle:1,assistant:1});
      action('place',2.2,{rise:REST});
      action('unstrap',9.4,{strap:0,scan:1});
      action('withdraw',3.3,{insert:0});
      action('finish',2.6,{assistant:0,scan:0});
    }
  }
  unit(true);
  run('openTruck',2.5,{rear:1});
  run('bridgeOut',1.4,{dock:1});
  const park=REAR-PARK;
  run('load',5.8,{y:park},'bridge');
  run('secure',1.8,{secure:1,dock:0});
  run('closeTruck',2.5,{rear:0});
  run('depart',4.1,{truckY:-9,y:park-9},'truck');
  run('originStreet',3.5,{},'street');
  run('originSite',3.8,{},'exterior');
  const routeTime=Math.min(13,Math.max(7,roadMetres/1300));
  run('road',routeTime,{},'road');
  // The Seoul route and the two independently referenced local scenes meet in
  // screen space. There is no claimed transformation of the two indoor frames.
  side=1;
  p={...p,truckY:10,y:park+10,cabin:0,sled:1,platform:0,assistant:0,scan:0};
  run('destinationSite',3.8,{},'exterior');
  run('destinationStreet',3.8,{},'street');
  run('arrive',4.6,{truckY:0,y:park},'truck');
  run('positionTable',2.1,{platform:deckZ});
  run('reopenTruck',2.5,{rear:1});
  run('release',1.8,{secure:0,dock:1});
  run('unload',5.8,{y:BERTH},'bridge');
  run('bridgeIn',1.2,{dock:0});
  run('shutTruck',2.3,{rear:0});
  unit(false);

  function axlesAt(time){
    const t=Math.min(clock,Math.max(0,time));
    const seg=layers.findLast(v=>v.start<=t);
    const {motion,steering}=phase(seg,t);
    return seg.drive.map(({angle,travel,left,right})=>{
      const pivot=angle*steering;
      const yaw=seg.turn*motion+pivot;
      return {pivot,left:left+(travel*motion-HALF_TRACK*yaw)/RADIUS,
        right:right+(travel*motion+HALF_TRACK*yaw)/RADIUS};
    });
  }
  function at(time){
    const t=Math.min(clock,Math.max(0,time));
    const seg=layers.findLast(v=>v.start<=t);
    const progress=saturate((t-seg.start)/seg.seconds);
    const eased=phase(seg,t).motion;
    const pose={};
    for(const k in seg.base)pose[k]=lerp(seg.base[k],seg.end[k],eased);
    if(seg.special==='ladder'){
      const sample=station.sample(pose.sled);
      pose.x=sample.x;pose.z=sample.z;

    }
    const footprintNow=footprint(dims,pose.tilt);
    return {...pose,action:seg.action,special:seg.special,side:seg.side,
      surface:ends[seg.side].method,progress,t,body:footprintNow};
  }
  return {chapters,ends,at,axlesAt,layout,duration:clock,dims,deck:deckZ,x,truckIndex,version:'1.2.25',
    scope:'kinematic_reference',autonomousClaim:false};
}
