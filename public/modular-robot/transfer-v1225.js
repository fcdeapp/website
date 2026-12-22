// Room motion remains illustrative. Only the designated bench segments
// below read motor, contact and strap traces. These are not route trials.
import {TOP,BAY,BERTH,REAR,ROOM,REST,CARRY,STAGE_GAP,MID,PARK,packageSize,truckFits,liftFit} from './fit-r2.js?v=r2';
import {handling} from './handling-r2.js?v=r2b';
export * from './fit-r2.js?v=r2';
const LIFT_DOCK=7.70;
const half=Math.PI/2;
const saturate=v=>Math.max(0,Math.min(1,v));
const ease=v=>v*v*v*(10+v*(-15+v*6));
const lerp=(a,b,f)=>a+(b-a)*f;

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
  const lifted=['ladder','truck','handling','standby','break'].includes(special);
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
     !truckFits(dims,truckIndex))throw Error(truckIndex===1?'Truck headroom or OEM gate':'Truck headroom');
  const ends=[from,to].map(site=>({site,...liftFit(dims,lifts[site])}));
  const needsStation=ends.some(q=>q.method==='window');
  const deckZ=deck+STAGE_GAP;
  const bench=handling(product.id,truckIndex);
  const {loaded,empty}=bench;
  const l=loaded.phase;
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
    cabin:TOP,doors:0,sled:0,thread:0,loader:loaded.start,idle:empty.phase.exit,
    rear:0,truckY:0,secure:0,assistant:0,scan:0};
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
      action('strap',bench.feed,{strap:1,thread:bench.feed},'webbing');
      action('raise',2,{rise:CARRY});
      action('unlock',1,{cradle:0,assistant:0});
      if(dims.roll||dims.pitch)action('tilt',3.8,{tilt:half});
      action('door',5.5,{x:BAY});
      action('turn',2.6,{yaw:-half});
      action('hall',3.8,{y:MID});
      if(windowRoute){
        // A real landing is missing. The load stops on the upper floor.
        // Only the empty, original ladder moves in this shot.
        action('window',3.2,{y:1.50});
        action('ladder',7,{sled:1},'ladder');
        action('gap',3.2,{},'break');
        p={...p,x,y:MID,z:0};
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
      }
      run('openTruck',2.5,{rear:1});
      run('deploy', (empty.end-empty.phase.exit)/4,{idle:empty.end},'standby');
      action('dock',4.7,{y:BERTH});
    }else{
      action('dock',5.5,{y:MID});
      run('retrieve',(empty.phase.exit-empty.start)/4,{idle:empty.phase.exit},'standby');
      run('shutTruck',2.3,{rear:0});
      if(windowRoute){
        action('gap',3.2,{},'break');
        p={...p,x:BAY,y:1.50,z:TOP};
        action('ladder',7.4,{sled:0},'ladder');
        action('window',3.1,{y:MID});
      }else{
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
      action('unstrap',bench.release,{strap:0,scan:1,thread:bench.feed+bench.release},'webbing');
      action('withdraw',3.3,{insert:0});
      action('finish',2.6,{assistant:0,scan:0});
    }
  }
  function physical(name,toTime){
    // Case times are in seconds. Stop at real sensor handovers. Never drive
    // the parcel wheels through air or interpolate through a vehicle lip.
    const state=loaded.at(toTime);
    run(name,toTime-p.loader,{loader:toTime,y:REAR-state.cx,z:state.cz},'handling');
  }
  unit(true);
  physical('couple',l.lift);
  physical('raiseRig',l.nose);
  physical('nose',l.front_adopt);
  physical('load',l.advance);
  physical('advance',l.rear_adopt);
  physical('rearSupport',l.park);
  physical('park',l.park_hold);
  physical('secure',l.exit);
  const park=p.y;
  p={...p,secure:1};
  run('closeTruck',2.5,{rear:0});
  run('depart',4.1,{truckY:-9,y:park-9},'truck');
  run('originStreet',3.5,{},'street');
  run('originSite',3.8,{},'exterior');
  const routeTime=Math.min(13,Math.max(7,roadMetres/1300));
  run('road',routeTime,{},'road');
  // The Seoul route and the two independently referenced local scenes meet in
  // screen space. There is no claimed transformation of the two indoor frames.
  side=1;
  p={...p,truckY:10,y:park+10,cabin:0,sled:1,assistant:0,scan:0};
  run('destinationSite',3.8,{},'exterior');
  run('destinationStreet',3.8,{},'street');
  run('arrive',4.6,{truckY:0,y:park},'truck');
  run('reopenTruck',2.5,{rear:1});
  p={...p,secure:0};
  physical('unload',l.rear_lower);
  physical('legsBack',l.back);
  physical('rollBack',l.front_lower);
  physical('legsFront',l.retreat);
  physical('retreat',l.lower);
  physical('setDown',l.unmate);
  physical('uncouple',loaded.end);
  p={...p,idle:empty.start,z:0};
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
    const attached=seg.special==='handling'||pose.secure>0;
    if(seg.special==='handling'){
      pose.loader=lerp(seg.base.loader,seg.end.loader,progress);
    }
    if(seg.special==='standby')pose.idle=lerp(seg.base.idle,seg.end.idle,progress);
    if(seg.special==='webbing')pose.thread=lerp(seg.base.thread,seg.end.thread,progress);
    // Hide the unloaded vehicle during the ladder cutaway. The camera may
    // target the actual ladder, but the parcel never rides an invented deck.
    const module=attached?loaded.at(pose.loader):empty.at(pose.idle);
    if(attached){
      pose.y=REAR-module.cx+pose.truckY;
      pose.z=module.cz;
    }
    pose.module=module;
    pose.attached=attached;
    pose.straps=bench.straps(pose.thread);
    if(attached){
      pose.straps[0].tension=module.left;
      pose.straps[1].tension=module.right;
    }
    const sample=seg.special==='ladder'?station.sample(pose.sled):null;
    pose.ladderFocus=sample?{x:sample.x-1.62,y:sample.y,z:sample.z-.142}:null;
    const footprintNow=footprint(dims,pose.tilt);
    pose.toe=dims.roll?.036*Math.sin(pose.tilt):0;
    return {...pose,action:seg.action,special:seg.special,side:seg.side,
      surface:ends[seg.side].method,progress,t,body:footprintNow};
  }
  return {chapters,ends,at,axlesAt,layout,duration:clock,dims,deck:deckZ,x,truckIndex,version:'1.2.25',
    scope:'kinematic_reference',bench:'R2',autonomousClaim:false};
}
