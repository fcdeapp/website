import * as T from './three.module.min.js';
import {architecturalMaterial,equipmentMaterial,surface} from './surfaces.js';
import {camera,createRig,positionRig,recording,readRoom} from './journey-v121.js?fix=arrival';
import {studioRig,groundWheels} from './studio-rig.js';
import {dressBed} from './bed-finish.js';
import {finishTruck,finishLadder} from './vehicle-finish.js';
import {bounds} from './journey-motion.js';
import {buildTruck,loadModel} from './truck-v122.js';

import {entranceModel,gateData,entranceTrack,entranceShot} from './entrance-v126.js';
import {truckDrive} from './truck-drive.js';
import {landingPlan,walkToLift,buildLobby} from './lobby-v129.js';
import {planBedroomEntry} from './bedroom-entry.js?fix=arrival';
import {districtPass} from './district-v125.js?v=1225';
import {exteriorScene,exteriorData,exteriorPose} from './site-v060.js?v=1226';
import {aerialData} from './aerial-v126.js';
import {cameraRig} from './sight.js';
import {simulate,crossing,planRealisticObstacles} from './autonomy.js?v=1218&fix=arrival';
import {p0Index,loadP0} from './p0.js';
import {journeyReader} from './scene-input-v1225.js';
import {obstacleIndex,loadDriveObstacle} from './obstacles.js';
import {ladder,unpack} from './mechanics-v125.js';
import {createHelperH1} from './helper-h1.js?v=1218';
import {helperObstruction,helperTrack} from './helper-clearance.js?v=1218';
import {loadRigging,riggingKit,toolTip,toolReach,riggingShot,releaseShot,roomFrame,drawShot} from './rigging-v1218.js?v=1218';

// v0.6.0 interface.json C/F, vehicle lengths and reference rear axles (m).
// Only 03–05 passed the upright bed test at the 20 mm bridge setting.
export const fleet={
  '01_porter2_high':{sill:5.069,deck:.835,length:5.17,axle:3.49},
  '02_bongo3_lift':{sill:5.094,deck:.785,length:5.34,axle:3.485},
  '03_mighty_24_high':{sill:6.469,deck:1.04,length:6.57,axle:4.68,cargo:4.33},
  '04_mighty_34_high':{sill:7.054,deck:1.06,length:7.155,axle:5.05,cargo:4.62},
  '05_megatruck_5_wing':{sill:8.644,deck:1.18,length:8.745,axle:6.205,cargo:5.42},
};

const {lerp}=T.MathUtils;
const clamp=(v,low=0,high=1)=>T.MathUtils.clamp(v,low,high);
const smooth=t=>t*t*(3-2*t);
const angleBetween=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const defaultTruck='03_mighty_24_high';
const rigActions=new Set(['rigConnect','rigLeft','rigRight','helperRigging']);
const sensorHeights=[.035,.085,.186,.44,1.22,1.76];
const makeFan=(n,deg)=>Array.from({length:n},(_,i)=>{
  const a=deg*(2*i/(n-1)-1)*Math.PI/180;
  return [Math.abs(Math.cos(a))<1e-9?0:Math.cos(a),Math.sin(a)];
});
const frontRays=makeFan(609,76),guardRays=makeFan(181,90);

function roomStaticBoxes(record){
  return placedBoxes(record.location.walls.concat(record.location.doors),record);
}

function placedBoxes(rows,record){
  const [ox,oy,oz]=record.offset;
  const turn=(record.yaw??0)*Math.PI/180,c=Math.cos(turn),s=Math.sin(turn);
  const out=[];
  for(const row of rows){
    const b=bounds(row);
    if(b.z1<=.005||b.z0>=2.6)continue;
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
    for(const x of [b.x0,b.x1])for(const y of [b.y0,b.y1]){
      const u=x*c-y*s,v=x*s+y*c;
      x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);
    }
    out.push({min:{x:x0+ox,y:y0+oy,z:b.z0+oz},max:{x:x1+ox,y:y1+oy,z:b.z1+oz},actor:null,
      reason:row[0].startsWith('D41_')?'door':'structure'});
  }
  return out;
}

function gateStaticBoxes(entrance){
  const boxes=[],cell=1.1;
  for(const {name,xyz} of entrance.parts){
    if(['ground','terrain','road','paint','barrier'].includes(name))continue;
    const buckets=new Map();
    for(let i=0;i<xyz.length;i+=3){
      const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
      if(z<.12||z>3.4)continue;
      const key=Math.floor(x/cell)+','+Math.floor(y/cell);
      let b=buckets.get(key);
      if(!b){b={min:{x,y,z},max:{x,y,z},actor:null};buckets.set(key,b)}
      else{
        if(x<b.min.x)b.min.x=x;if(y<b.min.y)b.min.y=y;if(z<b.min.z)b.min.z=z;
        if(x>b.max.x)b.max.x=x;if(y>b.max.y)b.max.y=y;if(z>b.max.z)b.max.z=z;
      }
    }
    for(const b of buckets.values())boxes.push(b);
  }
  return boxes;
}

function scanWorld(boxes,ox,oy,oz,yaw,rays,limit){
  const c=Math.cos(yaw),s=Math.sin(yaw);
  const hits=new Int16Array(rays.length).fill(-1);
  const actors=new Array(rays.length).fill(null);
  const nearby=[];
  for(const box of boxes){
    if(oz<box.min.z||oz>box.max.z)continue;
    if(box.max.x<ox-limit||box.min.x>ox+limit||box.max.y<oy-limit||box.min.y>oy+limit)continue;
    nearby.push(box);
  }
  if(!nearby.length)return {hits,actors};
  for(let i=0;i<rays.length;i++){
    const [lx,ly]=rays[i];
    const wx=lx*c-ly*s,wy=lx*s+ly*c;
    let best=limit+1,bestActor=null;
    for(const {min,max,actor} of nearby){
      const tx0=wx?(min.x-ox)/wx:(ox>=min.x&&ox<=max.x?-Infinity:Infinity);
      const tx1=wx?(max.x-ox)/wx:(ox>=min.x&&ox<=max.x?Infinity:-Infinity);
      const ty0=wy?(min.y-oy)/wy:(oy>=min.y&&oy<=max.y?-Infinity:Infinity);
      const ty1=wy?(max.y-oy)/wy:(oy>=min.y&&oy<=max.y?Infinity:-Infinity);
      const tmin=Math.max(Math.min(tx0,tx1),Math.min(ty0,ty1),0);
      const tmax=Math.min(Math.max(tx0,tx1),Math.max(ty0,ty1),limit);
      if(tmin<=tmax&&tmin<best){best=tmin;bestActor=actor}
    }
    if(best<=limit){
      hits[i]=Math.max(1,Math.round(best*1000));
      actors[i]=bestActor;
    }
  }
  return {hits,actors};
}
// Local coordinates for the illustrative transfer, in metres. The bedroom
// geometry and all 15 bodies move together into this coordinate system.
const xBay=2.25, top=12.44;
const originApron={size:[14,28,.025],center:[xBay+2,-15,-.0175]};
const originPlateSize=[2.8,2.84,.14];
const apron=-46+8.858239;
const liftX=-4.95, liftY=apron+3.62, upper=3.2;
const stations=[[3.04,4.754,12],[liftX-18.59,apron-.52,upper]];
const landingDoorY=liftY-1.32;
const guideMouth=[liftX,landingDoorY-.54];
// A site's lift as journey/v1220/lifts.json gives it: interior car width,
// depth and height and the door opening (v1.2.6 model measurements, not a
// field survey). Without a profile the 1.2.6-1.2.19 illustrative car is used.
export function liftGeometry(lift){
  const [w,d,h]=lift?.car??[2,2.22,2.28],[dw,dh]=lift?.door??[1.3,2.15];
  return {w,d,h,dw,dh,fits:lift?lift.cradleFits!==false:true,profiled:Boolean(lift)};
}
const landingDoorX=(side,h,p,g=liftGeometry())=>liftX+side*(g.dw/4+(p.cabin===h?p.doors*g.dw/2:0));
const isLiftAction=action=>['waitLift','board','doors','elevator','exit'].includes(action);
// H1 plan radius (corner of its 0.53 x 0.50 m footprint) and the gap it keeps
// from the unloading platform, the ramps and the truck.
const H1_RADIUS=.41,H1_STAND_CLEAR=.15;
const H1_SPEED=1,H1_TURN_SPEED=1.65;
const h1Point=(x,y,z,yaw)=>({x,y,z,yaw,distance:0,visible:true});

function groundGuide(plan){
  const steps=[];
  walkToLift((action,seconds,delta)=>steps.push({action,seconds,delta}),plan);
  const [bx,by]=plan.bay;
  const first=steps.find(({delta})=>Math.hypot((delta.x??bx)-bx,(delta.y??by)-by)>.3)?.delta;
  const dx=(first?.x??bx)-bx,dy=(first?.y??plan.door[1])-by,d=Math.hypot(dx,dy)||1;
  const initWalkUx=dx/d,initWalkUy=dy/d;
  const destStandOff=Math.abs(initWalkUx)*1.4+Math.abs(initWalkUy)*1.42+H1_RADIUS+H1_STAND_CLEAR;
  return {steps,start:h1Point(bx+initWalkUx*destStandOff,by+initWalkUy*destStandOff,plan.grade,Math.atan2(dy,dx)),
    dx:initWalkUx,dy:initWalkUy,standOff:destStandOff};
}

function solidAt(x,y,z,hx,hy,hz,reason){
  return {min:{x:x-hx,y:y-hy,z:z-hz},max:{x:x+hx,y:y+hy,z:z+hz},reason};
}

const unitScale=new T.Vector3(1,1,1);
function loadSolids(bodies){
  const on=(box,body)=>({...box,inverse:new T.Matrix4().compose(body.position,body.quaternion,unitScale).invert()});
  return [on(solidAt(0,0,.016,1.046,.783,.256,'bed'),bodies[15]),
    ...[2,5,8,11].map(i=>on(solidAt(0,0,0,.17,.129,.06,'structure'),bodies[i]))];
}

export function arrivalClearance(record,parts,solids){
  const bodies=Array.from({length:16},()=>new T.Group());
  const rig=parts.map(([i,type,,center,half,q])=>{
    const r=new T.Vector3(...(type===6?half:[half[0],half[0],type===5?half[1]:half[0]]));
    return {i,box:new T.Box3(r.clone().negate(),r),
      local:new T.Matrix4().compose(new T.Vector3(...center),new T.Quaternion(q[1],q[2],q[3],q[0]).normalize(),unitScale)};
  });
  const matrix=new T.Matrix4(),partBox=new T.Box3();
  const bodyMatrices=bodies.map(()=>new T.Matrix4());
  const cells=new Map(),cache=new Map();
  for(const b of solids){
    for(let x=Math.floor(b.min.x);x<=Math.floor(b.max.x);x++){
      for(let y=Math.floor(b.min.y);y<=Math.floor(b.max.y);y++){
        const key=x+','+y;
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(b);
      }
    }
  }
  return (pose,extra=[])=>{
    const key=[pose.x,pose.y,pose.z,pose.yaw,pose.axis,pose.roll,pose.cabin,pose.doors].join();
    if(cache.has(key))return cache.get(key);
    positionRig(bodies,record,record,pose,1);
    for(let i=1;i<=15;i++)bodyMatrices[i].compose(bodies[i].position,bodies[i].quaternion,unitScale);
    for(const {i,box,local} of rig){
      partBox.copy(box).applyMatrix4(matrix.multiplyMatrices(bodyMatrices[i],local));
      if(extra.some(b=>partBox.intersectsBox(b))){cache.set(key,false);return false;}
      for(let x=Math.floor(partBox.min.x);x<=Math.floor(partBox.max.x);x++){
        for(let y=Math.floor(partBox.min.y);y<=Math.floor(partBox.max.y);y++){
          if(cells.get(x+','+y)?.some(b=>partBox.intersectsBox(b))){cache.set(key,false);return false;}
        }
      }
    }
    cache.set(key,true);
    return true;
  };
}

function liftSolids(p,g=liftGeometry()){
  const carFront=liftY-1.11,mid=carFront+g.d/2;
  const doors=[-1,1].flatMap(side=>[0,upper].flatMap(h=>[
    solidAt(landingDoorX(side,h,p,g),landingDoorY,h+g.dh/2,g.dw/4,.03,g.dh/2,'door'),
    solidAt(liftX+side*(g.dw/2+.28),landingDoorY,h+(g.dh+.33)/2,.28,.07,(g.dh+.33)/2,'structure'),
  ]));
  return [...doors,
    ...[-1,1].map(side=>solidAt(liftX+side*(g.w/2+.04),mid,p.cabin+g.h/2,.04,g.d/2,g.h/2,'car')),
    solidAt(liftX,carFront+g.d+.03,p.cabin+g.h/2,g.w/2,.04,g.h/2,'car')];
}

export function roomRecord(frames,room,info,index,place) {
  const trace=new Float32Array(frames);
  if(place)return recording(trace,room,info,place.offset,place.yaw);
  const [x,y,z]=stations[index];
  return recording(trace,room,info,[x-trace.at(-105),y-trace.at(-104),z]);
}

// The destination's own floor (journey/v1220/routes/<site>.json, site frame of
// v1.2.6): turn it so the site's lift door faces the scene's car (-y) and shift
// it so the door face lies on the landing door line, one storey up. The bedroom
// recording, the arrival path and the corridor colliders share this placement.
export function placeArrival(route){
  const turn=route.yaw*Math.PI/180,c=Math.cos(turn),s=Math.sin(turn);
  const at=([x,y])=>[x*c-y*s,x*s+y*c];
  const [ax,ay]=at(route.anchor);
  const offset=[liftX-ax,landingDoorY-ay,upper];
  return {yaw:route.yaw,offset,path:route.path.map(p=>{const [x,y]=at(p);return [x+offset[0],y+offset[1]];})};
}

// H1 takes the same doorway and corridor waypoints first. A small detour
// around a jamb is allowed only when the complete turn and drive are clear.
export function planUpperGuide(points,blocked,parkingBlocked){
  let pose=h1Point(...points[0],upper,-Math.PI/2);
  const route=[pose];
  const legClear=(from,x,y)=>{
    const yaw=Math.atan2(y-from.y,x-from.x),turn=angleBetween(from.yaw,yaw);
    const steps=Math.max(1,Math.ceil(Math.abs(turn)/.08));
    for(let i=0;i<=steps;i++)if(blocked({...from,yaw:from.yaw+turn*i/steps}))return null;
    const n=Math.max(1,Math.ceil(Math.hypot(x-from.x,y-from.y)/.04));
    for(let i=1;i<=n;i++)if(blocked({...from,x:lerp(from.x,x,i/n),y:lerp(from.y,y,i/n),yaw}))return null;
    return {...from,x,y,yaw};
  };
  const offsets=[[0,0]];
  for(const d of [.12,.24,.38,.56,.78])for(let k=0;k<8;k++)offsets.push([d*Math.cos(k*Math.PI/4),d*Math.sin(k*Math.PI/4)]);
  let reached=true;
  function getNext(from,x,y){
    for(const [dx,dy] of offsets){
      if(Math.hypot(x+dx-from.x,y+dy-from.y)<.05)continue;
      const q=legClear(from,x+dx,y+dy);
      if(q)return q;
    }
    return null;
  }
  for(const [x,y] of points.slice(1)){
    if(Math.hypot(x-pose.x,y-pose.y)<.05)continue;
    let next=getNext(pose,x,y);
    if(!next){
      // Check intermediate points along a long segment so a single grip or
      // jamb can be bypassed without changing to another apartment's route.
      const start=pose,length=Math.hypot(x-pose.x,y-pose.y);
      const count=Math.ceil(length/.64);
      for(let k=1;k<=count;k++){
        next=getNext(pose,lerp(start.x,x,k/count),lerp(start.y,y,k/count));
        if(!next)break;
        pose=next;
        route.push(pose);
      }
      if(!next){reached=false;break;}
      continue;
    }
    pose=next;
    route.push(pose);
  }
  // Park beside the route if possible. Work back from the bedroom so a
  // blocked bedroom or a tight last turn does not park H1 under the bed.
  for(let i=route.length-1;i>=0;i--){
    const a=route[i];
    for(const [dx,dy] of offsets){
      const next=dx||dy?legClear(a,a.x+dx,a.y+dy):a;
      if(next&&!blocked(next)&&!parkingBlocked(next)){
        return {upper:[...route.slice(1,i+1),next].map(p=>[p.x,p.y]),reached:reached&&i===route.length-1};
      }
    }
  }
  return {upper:route.slice(1).map(p=>[p.x,p.y]),reached:false};
}

// A single seekable clock drives the bed, wheels, door leaves, platforms,
// truck, camera and map. Source recordings and planned segments are labeled separately.
export function transfer(start,finish,access=[9,9],spec=fleet[defaultTruck],station,destination,lift,arrivalPath,guidePlan) {
  const {deck,sill,cargo}=spec;
  const berth=station?.y??-7.3;
  const plan=landingPlan(destination,liftX,liftY);
  const {bay:[bx,by],heading,grade}=plan;
  const startY=berth-sill-2.389239,endY=by-heading*(sill+2.389239);
  const loadX=station?.loadX??xBay;
  const lowered=station?.bottom.z??deck;
  let pose={...start,source:1,destination:0,angle:-.75,range:6.6,elevation:0,
    outbound:0,inbound:0,departure:0,approach:0,table:0,sled:0,truck:startY,bay:loadX,showLoad:1,lower:lowered,rear:cargo?1:0,bridge:0,platform:deck,cabin:0,doors:0,portal:0,heading:1,grade:0,upperRevealed:0,arrivalFloor:0};
  let time=0,guide=null,corridorBlocked=false;
  const segments=[];
  function go(action,seconds,delta,helper) {
    const next={...pose,...delta};
    const nextGuide=guide&&{...guide,...helper};
    segments.push({action,time,seconds,from:pose,to:next,guide,nextGuide});
    time+=seconds;
    pose=next;
    guide=nextGuide;
  }
  function turnGuide(action,yaw){
    const turn=angleBetween(guide.yaw,yaw);
    if(Math.abs(turn)>1e-6)go(action,1.5*Math.abs(turn)/H1_TURN_SPEED,{}, {yaw:guide.yaw+turn,focus:1});
  }
  function driveGuide(action,x,y){
    const dx=x-guide.x,dy=y-guide.y,d=Math.hypot(dx,dy);
    if(d<1e-6)return;
    turnGuide(action,Math.atan2(dy,dx));
    go(action,1.5*d/H1_SPEED,{}, {x,y,distance:guide.distance+d,focus:1});
  }
  function skipGuide(action,x,y,z,yaw){
    go(action,.70,{}, {visible:false});
    go(action,1.25,{}, {x,y,z,yaw});
    go(action,.70,{}, {visible:true});
  }
  function floorMove(action,seconds,delta){
    if(!guidePlan?.canCarry){go(action,seconds,delta);return true;}
    const from=pose,to={...pose,...delta,arrivalFloor:1};
    const count=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)/.025),Math.ceil(Math.abs(to.yaw-from.yaw)/2));
    let safe=null,safeFraction=0;
    for(let i=0;i<=count;i++){
      const f=i/count;
      const sample={...to,x:lerp(from.x,to.x,f),y:lerp(from.y,to.y,f),yaw:lerp(from.yaw,to.yaw,f),doors:lerp(from.doors,to.doors,f)};
      if(!guidePlan.canCarry(sample,liftSolids(sample,geometry))){
        corridorBlocked=true;
        if(safeFraction>0&&safe)go(action,Math.max(.3,seconds*safeFraction),safe);
        return false;
      }
      safe=sample;
      safeFraction=f;
    }
    go(action,seconds,to);
    return true;
  }
  function floorHandoff(to){
    if(pose.showLoad>0){
      go('corridorStop',1.1,{});
      go('corridorHandoff',.85,{showLoad:0});
    }
    go('corridorHandoff',1.4,{...to,arrivalFloor:1});
    go('corridorHandoff',.85,{showLoad:1});
  }
  function resumeFloor(next,x,y,d){
    // Stage back on a clear suffix of this leg. Every point between the
    // staging pose and the waypoint must also clear at the travel heading.
    const candidate={...pose,...next,z:upper};
    const n=Math.max(1,Math.ceil(d/.025));
    let start=1;
    for(let k=n;k>=0;k--){
      const f=k/n,q={...candidate,x:lerp(x,next.x,f),y:lerp(y,next.y,f)};
      if(!guidePlan.canCarry(q,liftSolids(q,geometry)))break;
      start=f;
    }
    if(d*(1-start)>.35){
      floorHandoff({...candidate,x:lerp(x,next.x,start),y:lerp(y,next.y,start)});
      floorMove('corridor',.6+d*(1-start)/1.15,next);
    }
  }
  // The load stays at the last permitted pose until the entire measured
  // room has dissolved. Never animate a continuation through its obstacle.
  go('handoff',1.65,{source:0,range:7.6,angle:-1.1});
  go('align',2.6,{x:xBay,y:1.58,yaw:0,angle:-2.92});
  go('level',2.6,{roll:0,angle:-3.68,elevation:-.09});
  go('level',1.4,{axis:.43});
  go('sill',1.6,{table:top-12,z:top,range:8.7,angle:-3.48,elevation:0});
  go('window',3.6,{y:station?berth:-1.52,angle:-2.25,range:10,elevation:-.21});
  go('ladder',7.6,{x:station?.bottom.x??xBay,y:berth,z:lowered,sled:1,range:13,angle:-.98,elevation:-.23});
  if(station) {
    go('sideLift',2.5,{x:loadX,angle:-.56,range:12});
    go('lower',3.2,{z:deck,lower:deck,range:11,angle:.28,elevation:-.16});
  }
  go('stand',1.3,{axis:1.005,elevation:0,range:8.4});
  go('stand',2.6,{roll:90,angle:.64});
  go('turn',2.2,{yaw:90,bridge:cargo?1:0,angle:.88});
  if(cargo)go('load',4.4,{y:startY+cargo,range:10.5,angle:.46});
  else go('separate',2.6,{showLoad:0,range:11});
  go(cargo?'secure':'separate',1.65,{y:startY+(cargo??sill/2),bridge:0,rear:0,angle:.57,range:11.5});
  if (access[0]) {
    go('dispatch',2.25,{outbound:1,angle:.83,range:17});
    go('departure',access[0],{departure:1,angle:1.04});
  }
  go('originTerrain',4.5,{});
  // Reverse the unloading direction only under the opaque road map.
  const flip=heading<0?Math.PI:0;
  go('road',13,{x:bx,bay:bx,y:endY+heading*(cargo??sill/2),z:deck+grade,heading,grade,
    yaw:heading*90,truck:endY,angle:-3.35+flip,range:17,outbound:0,inbound:1});
  go('destinationTerrain',4.5,{});
  go('approach',access[1],{approach:1,angle:-3.83+flip});
  go('arrive',2.25,{inbound:0,range:12});
  if(cargo) {
    go('open',1.75,{rear:1,bridge:1,angle:-3.55+flip,range:10.5});
    go('unload',4.4,{y:by,range:8.6});
  } else {
    go('arrive',1.6,{y:by,angle:-3.55+flip,range:10.5});
    go('separate',2.6,{showLoad:1,range:8.6});
  }
  go('platform',1.1,{bridge:0,angle:-3.32+flip});
  go('platform',2.2,{platform:0,z:grade,angle:-2.51+flip});
  const ground=guidePlan&&groundGuide(plan),geometry=liftGeometry(lift);
  const waitX=liftX+(destination==='towerpalace'||destination==='eunma'?1.32:-1.32);
  const waitY=landingDoorY-.76;
  if(ground){
    guide={...ground.start,focus:0};
    go('guideWalk',.7,{}, {focus:1});
    let {x,y,z}=pose;
    for(const {action,delta} of ground.steps){
      const nx=delta.x??x,ny=delta.y??y,nz=delta.z??z;
      if(delta.portal===1)go('guideWalk',1.2,{portal:1});
      // The two documented breaks in the lower floor require a separate
      // handoff, for H1 as well as for the load.
      if(['levelGap','entryGap'].includes(action)&&(nx!==x||ny!==y||nz!==z)){
        skipGuide(action,nx,ny,nz,Math.PI/2);
      }else if(action!=='waitLift'&&(nx!==x||ny!==y)&&
        (nx-bx)*ground.dx+(ny-by)*ground.dy>ground.standOff-.04){
        driveGuide('guideWalk',nx,ny);
      }
      x=nx;y=ny;z=nz;
    }
    driveGuide('guideWalk',waitX,guide.y);
    driveGuide('guideWalk',waitX,waitY);
    turnGuide('guideWalk',Math.PI/2);
    go('guideWalk',1.65,{portal:0}, {focus:0});
  }
  walkToLift(go,plan);
  // Where the handed-off load reappears upstairs: on the destination path, a
  // load length (0.55 m past the landing point) clear of the car door.
  let pathFrom=0,reappear=null;
  if(arrivalPath&&!liftGeometry(lift).fits){
    let need=.55;
    for(let k=0;k<arrivalPath.length-1;k++){
      const [ax,ay]=arrivalPath[k],[bx2,by2]=arrivalPath[k+1],len=Math.hypot(bx2-ax,by2-ay);
      if(len>=need||k===arrivalPath.length-2){
        const f=Math.min(1,need/Math.max(len,1e-6));
        reappear={x:ax+(bx2-ax)*f,y:ay+(by2-ay)*f,heading:Math.atan2(by2-ay,bx2-ax)*180/Math.PI};
        pathFrom=k+1;
        break;
      }
      need-=len;
    }
  }
  if(guide){
    if(!geometry.fits){
      go('board',3.3,{x:liftX,y:landingDoorY-1.45,range:7.4});
      go('board',1.4,{showLoad:0,angle:-1.57});
    }
    // H1 rides an empty car. Its approach stays outside the jamb until it
    // is in line with the opening. The same pose carries through door close
    // and ascent, then it turns while the car is stopped.
    go('board',.7,{range:7.4}, {focus:1});
    const carY=liftY-1.11+geometry.d/2;
    driveGuide('board',liftX,waitY);
    driveGuide('board',liftX,carY);
    go('doors',1.2,{doors:0,portal:0,range:10.3,elevation:-.33});
    go('elevator',4.8,{cabin:upper,angle:-.65}, {z:upper});
    go('doors',1.2,{doors:1,range:7.3,elevation:0,upperRevealed:1});
    turnGuide('exit',-Math.PI/2);
    driveGuide('exit',...guideMouth);
    for(const [x,y] of guidePlan.upper)driveGuide('guideHall',x,y);
    go('guideHall',1.65,{}, {focus:0});
    if(geometry.fits){
      go('doors',1.2,{doors:0});
      go('elevatorReturn',4.8,{cabin:0});
      go('waitLift',1.45,{doors:1}, {focus:0});
    }
  }
  if(geometry.fits){
    // Keep the upper end clamp in front of the rear handrail throughout
    // the turn. The diagonal pose also leaves room for the landing doors.
    go('board',3.3,{y:liftY-.165,range:6.7});
    go('board',1.4,{x:liftX+.06,y:liftY-.075,yaw:60,angle:-1.57});
    go('doors',1.2,{doors:0,portal:0,range:10.3,elevation:-.33});
    go('elevator',4.2,{cabin:upper,z:upper,angle:-.65});
    go('doors',1.2,{doors:1,range:7.3,elevation:0});
    go('exit',1.4,{x:liftX,y:liftY-.165,yaw:90,angle:-1.57});
    if(!arrivalPath)go('exit',3.3,{y:apron,angle:-2.35});
  }else{
    // The cradle does not fit this site's car (lifts.json). It stops a load
    // length short of the landing doors, leaves the scene while the empty car
    // rides, and returns at the same place on the upper landing: a separate
    // handoff, never a ride through the car walls.
    if(!guide){
      go('board',3.3,{x:liftX,y:landingDoorY-1.45,range:7.4});
      go('board',1.4,{showLoad:0,angle:-1.57});
      go('doors',1.2,{doors:0,portal:0,range:10.3,elevation:-.33});
      go('elevator',4.2,{cabin:upper,z:upper,angle:-.65});
      go('doors',1.2,{doors:1,range:7.3,elevation:0});
    }
    if(reappear){
      // Hidden, the load moves to where it reappears on the destination path.
      let yaw=reappear.heading;
      while(yaw-pose.yaw>90)yaw-=180;
      while(yaw-pose.yaw<-90)yaw+=180;
      const staged={...pose,z:upper,x:reappear.x,y:reappear.y,yaw,arrivalFloor:1};
      if(guidePlan?.canCarry&&!guidePlan.canCarry(staged,liftSolids(staged,geometry)))corridorBlocked=true;
      else go('floorTransfer',1.4,{...staged,angle:-.65});
    }else if(guide)go('floorTransfer',1.4,{z:upper});
    if(!corridorBlocked)go('exit',1.4,{showLoad:1,angle:-1.57});
    if(!arrivalPath)go('exit',3.3,{y:apron,yaw:90,angle:-2.35});
  }
  if(arrivalPath) {
    // Follow the destination's own floor from the car to the bedroom door. The
    // load travels lengthwise, turning in place where the path turns. Points
    // between the load and the car (already passed) are skipped.
    let {x,y,yaw,angle}=pose,i=pathFrom;
    let first=true;
    for(;i<arrivalPath.length;i++){
      const [px,py]=arrivalPath[i],d=Math.hypot(px-x,py-y);
      if(d<.05)continue;
      let heading=Math.atan2(py-y,px-x)*180/Math.PI;
      while(heading-yaw>90)heading-=180;
      while(heading-yaw<-90)heading+=180;
      const turn=heading-yaw;
      if(Math.abs(turn)>4){
        angle+=turn*Math.PI/180;
        if(pose.showLoad>0&&!floorMove('turn',.5+Math.abs(turn)/55,{yaw:heading,angle})){
          go('corridorStop',1.1,{});
          go('corridorHandoff',.85,{showLoad:0});
        }
        first=false;
        yaw=heading;
      }
      const next={x:px,y:py,yaw,range:8.6,angle:first?angle-.4:angle};
      if(pose.showLoad>0&&!floorMove(first?'exit':'corridor',.6+d/1.15,next)){
        go('corridorStop',1.1,{});
        go('corridorHandoff',.85,{showLoad:0});
      }
      if(pose.showLoad<=0)resumeFloor(next,x,y,d);
      if(first)angle-=.4;
      first=false;
      x=px;y=py;
    }
    let finalYaw=finish.yaw;
    while(finalYaw-pose.yaw>180)finalYaw-=360;
    while(finalYaw-pose.yaw<-180)finalYaw+=360;
    // A rigid 180° reversal still needs clearance, even when the front
    // and back of the displayed bed look similar.
    if(pose.showLoad<=0||!floorMove('align',2.8,{...finish,yaw:finalYaw,range:7.6,angle})){
      floorHandoff({...finish,range:7.6});
    }
    go('receive',1.65,{destination:1,range:6.6,angle});
  } else {
    go('turn',2.1,{yaw:0,doors:0,angle:-1.95});
    go('corridor',9.5,{x:liftX-16,angle:-.92,range:8.5});
    go('align',2.8,{...finish,range:7.6});
    go('receive',1.65,{destination:1,range:6.6,angle:-.75});
  }
  function at(t) {
    const s=segments.find(v=>v.time+v.seconds>t)??segments.at(-1);
    const f=smooth(clamp((t-s.time)/s.seconds));
    const result={action:s.action};
    for (const key in s.from) result[key]=s.from[key]===s.to[key]?s.from[key]:lerp(s.from[key],s.to[key],f);
    result.arrivalFloor=s.to.arrivalFloor===1;
    // Cross the schematic distance only while the route map fully covers
    // the canvas. The two sampled site runs remain at their exact endpoints.
    if (s.action==='road') {
      const g=smooth(clamp((t-s.time-1.4)/(s.seconds-2.8)));
      for (const k of ['x','bay','angle','range','y','z','grade','yaw','heading','truck','inbound','outbound']) result[k]=lerp(s.from[k],s.to[k],g);
    }
    if(s.action==='ladder'){
      if(station)Object.assign(result,station.sample(f));
      result.range+=11*Math.sin(Math.PI*f);
    }
    if(s.guide){
      const {guide:a,nextGuide:b}=s;
      const visible=a.visible&&b.visible || (a.visible!==b.visible&&(b.visible?f>=1:f<1));
      result.helper={x:lerp(a.x,b.x,f),y:lerp(a.y,b.y,f),z:lerp(a.z,b.z,f),yaw:lerp(a.yaw,b.yaw,f),
        wheelAngle:lerp(a.distance,b.distance,f)/.05,focus:lerp(a.focus,b.focus,f),visible,
        reason:visible?null:'handoff'};
    }
    return result;
  }
  return {duration:time,segments,at,helperStart:ground?.start,corridorBlocked};
}

function fade(group) {
  const materials=new Map();
  group.traverse(o=>{
    if (!o.material || materials.has(o.material)) return;
    const m=o.material;
    materials.set(m,{opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite});
  });
  let last;
  return fraction=>{
    // Rounding a chapter seek to 10 ms can leave a nearly invisible apron
    // writing depth over the next road. Snap both ends and release depth
    // before a departing floor becomes the fainter of the two layers.
    if(fraction<.001)fraction=0;
    if(fraction>.999)fraction=1;
    if (last===fraction && group.parent?.isScene) return;
    last=fraction;
    group.visible=fraction>0;
    for (const [m,{opacity,transparent,depthWrite}] of materials) {
      m.depthWrite=depthWrite&&fraction>=.5;
      m.opacity=fraction*opacity;
      const blend=transparent||fraction<1;
      if(m.transparent!==blend){m.transparent=blend;m.needsUpdate=true;}
    }
  };
}

function room(view,record,bodies) {
  const group=new T.Group();
  group.name='move-room';
  view.scene.add(group);
  group.position.fromArray(record.offset);
  group.rotation.z=(record.yaw??0)*Math.PI/180;
  const location=record.location;
  const rows=location.walls.concat(location.doors);
  view.location=location;
  view.plan={points:location.route.map(([x,y])=>({x,y})),obstruction:record.info.obstruction};
  view.buildRoom(rows,rows.map(bounds),group);
  groundWheels(group,bodies);
  return fade(group);
}

// Recover each hinge axis from the two measured poses. Bongo also has
// a horizontal power gate, which lowers before its doors swing open.
export function rearMotion(model,sill=6.469) {
  const closed=new T.Matrix4(),open=new T.Matrix4(),changes=[],bridges=[];
  model.setMode('closed');
  const stowed=model.truck.children.map(m=>m.count);
  model.setMode('rear_only');
  for(const [j,mesh] of model.truck.children.entries()) {
    if(!stowed[j]&&mesh.count) {
      bridges.push({mesh,count:mesh.count});
      continue;
    }
    for(let i=0;i<mesh.count;i++) {
      mesh.getMatrixAt(i,open);
      changes.push({mesh,i,open:open.clone()});
    }
  }
  model.setMode('closed');
  const leaves=[];
  for(const part of changes) {
    part.mesh.getMatrixAt(part.i,closed);
    if(closed.equals(part.open))continue;
    const delta=part.open.clone().multiply(closed.clone().invert()),e=delta.elements;
    const horizontal=Math.abs(e[2])>.5;
    const angle= Math.atan2(horizontal?-e[2]:e[1],e[0]);
    // Solve (I-R) p = t in the plane normal to the hinge.
    const a=1-Math.cos(angle),b=Math.sin(angle),u=e[12],v=horizontal?-e[14]:e[13];
    const x=(a*u-b*v)/(2*a),y=(b*u+a*v)/(2*a);
    const pivot=new T.Vector3(x,horizontal?0:y,horizontal?-y:0);
    const local=new T.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z).multiply(closed);
    leaves.push({...part,closed:closed.clone(),local,pivot,angle,horizontal});
  }
  const lift=leaves.some(v=>v.horizontal);
  let last=0;
  return fraction=>{
    if(fraction===last)return;
    last=fraction;
    for(const {mesh,count} of bridges) {
      const deployment=smooth(clamp((fraction-.78)/.22));
      mesh.count=deployment>0?count:0;
      mesh.scale.x=deployment;
      mesh.position.x=sill*(1-deployment);
    }
    for(const leaf of leaves) {
      const {mesh,i,pivot,local,angle,horizontal}=leaf;
      const f=lift?(horizontal?clamp(fraction/.45):clamp((fraction-.45)/.55)):fraction;
      if(f===0||f===1)mesh.setMatrixAt(i,f?leaf.open:leaf.closed);
      else {
        if(horizontal)open.makeRotationY(f*angle);
        else open.makeRotationZ(f*angle);
        mesh.setMatrixAt(i,open.setPosition(pivot).multiply(local));
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

// Turn the original boom parallel to the facade so the window transfer
// clears the rails. The extension and scissor lift are illustrative.
// Sample the GLB's joints at the same fractional frame as the virtual deck.
export function ladderStation(data) {
  const group=new T.Group(),drive=ladder(data,group);
  const low=363,extension=.23;
  let a=low,b=625;
  for(let i=0;i<24;i++){
    const t=(a+b)/2;
    if(drive(t).z+extension<top)a=t;else b=t;
  }
  const high=(a+b)/2,anchor=drive(high).clone();
  const y=-2.52;
  group.rotation.z=Math.PI/2;
  group.position.set(xBay+anchor.y-1.62,y-anchor.x,0);
  // Solve the joint pose for each commanded deck height. The descent
  // gets its own eased travel law instead of the deployment clip's timing.
  const levels=[{frame:high,z:anchor.z}];
  for(let frame=Math.ceil(high)-1;frame>=low;frame--) {
    const z=drive(frame).z;
    if(z>=levels.at(-1).z)throw Error('Ladder deck heights must be monotone');
    levels.push({frame,z});
  }
  function sample(f) {
    const target=lerp(anchor.z,levels.at(-1).z,clamp(f));
    let lo=0,hi=levels.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(levels[mid].z>target)lo=mid;else hi=mid;
    }
    const a=levels[lo],b=levels[hi];
    const p=drive(lerp(a.frame,b.frame,(target-a.z)/(b.z-a.z)));
    return {x:xBay+anchor.y-p.y,y,z:p.z+extension};
  }
  const bottom=sample(1);
  return {group,sample,bottom,y,high,low,loadX:bottom.x+2.82};
}

async function approach(read,signal,id,truckId,outgoing,wheelData) {
  const [index,district,buffer,paths,street]=await Promise.all([
    read('v124/'+id+'-routes.json',signal),exteriorData(read,id,signal),
    aerialData(read,id,signal,'gate'),wheelData,exteriorData(read,id,signal,true),
  ]);
  const trial=index.trials.find(t=>t.approach==='inbound'&&t.truck===truckId);
  const entrance=gateData(buffer,id);
  const wheels=paths.wheels[truckId];
  const track=entranceTrack(entrance,fleet[truckId],outgoing,trial.status!=='clear',wheels[0].center[0]);
  const info={site:id,step:['bangbae_grand_xi','hannam'].includes(id)?5:2};
  return {track,entrance,district,street,info,wheels};
}

function surroundings(view,{track,entrance},name) {
  view.approachCut??=new T.Plane();
  view.treeCut??=new T.Plane();
  const {group,open}=entranceModel(entrance,view);
  group.name=name+"-road";
  view.scene.add(group);
  const show=fade(group),matrix=new T.Matrix4();
  // Render the site in truck coordinates, so the same truck and
  // its constrained cargo stay in frame through both changes of context.
  return (opacity,fraction,truck)=>{
    show(opacity);
    if (!group.visible) return;
    open(track.lane,track.pose(fraction).lift);
    const [x,y,z,yaw,pitch,bank]=track.sample(fraction);
    matrix.makeRotationFromEuler(new T.Euler(bank,pitch*Math.PI/180,yaw*Math.PI/180,'ZYX')).setPosition(x,y,z);
    truck.updateMatrix();
    matrix.invert().premultiply(truck.matrix).decompose(group.position,group.quaternion,group.scale);
  };
}

function equipment(view,data,runs,station,spec,source,target,destination,liftProfile,arrivalRoute,arrivalPlace) {
  const {deck,sill}=spec,{loadX,y:berth}=station;
  const plan=landingPlan(destination,liftX,liftY);
  const {bay:[bx,by],heading,grade}=plan;
  const startY=berth-sill-2.389239,endY=by-heading*(sill+2.389239);
  const group=new T.Group();
  group.name='move-equipment';
  view.scene.add(group);
  const colors=new Map();
  const steel='#344956', honey='#d68437', trim='#a6bab7', wall='#d0dad7', floor='bedroom';
  colors.set(floor,architecturalMaterial(source,source.floor));
  // This handoff has no surveyed lobby finish. Use the destination's
  // mineral tile instead of repeating the bedroom floor inside the lift.
  colors.set('landing',architecturalMaterial(target,'porcelain'));
  function block(parent,size,p,color) {
    if (!colors.has(color)) colors.set(color,equipmentMaterial(color));
    const mesh=new T.Mesh(view.box,colors.get(color));
    mesh.scale.fromArray(size);
    mesh.position.fromArray(p);
    mesh.castShadow=true;
    mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  function unit() { const u=new T.Group();group.add(u);return u; }
  const table=unit(),sled=unit(),platform=unit(),cabin=unit(),hall=unit(),front=unit();
  const support=block(group,[1.86,1.86,1],[bx,by,0],trim);
  block(group,[138,132,.18],[0,-40,grade-.12],'#bac7c6');
  if(grade<0)block(group,[38,42,-grade],[0,-9,grade/2-.03],'#bac7c6');
  const originSurface=block(group,originApron.size,originApron.center,'#8e9a9d');
  originSurface.name='origin-apron';
  for (let i=0;i<7;i++) block(group,[.12,2,.004],[xBay-2.65,-4-4*i,-.003],'#f2e7bd');
  // Removable sash, open span 4 m, sill 359 mm and head 2247 mm.
  // The table is flush with the finish floor at rest. Leave a real opening
  // through the slab and a small expansion joint around its moving deck.
  for(const side of [-1,1]) {
    block(group,[3.58,6.91,.2],[xBay+side*3.21,3.545,11.9],floor);
  }
  block(group,[2.84,3.93,.2],[xBay,5.035,11.9],floor);
  const facade=unit();
  for (const side of [-1,1]) block(facade,[3,.18,2.75],[xBay+3.5*side,0,13.375],wall);
  block(group,[4,.18,.359],[xBay,0,12+.359/2],wall);
  block(facade,[4,.18,.503],[xBay,0,14.4985],wall);
  // Cut the near side when orbiting outside. The same planes follow the
  // load and the camera in both the apartment and the transfer scene.
  const facadeFinish=equipmentMaterial(wall);
  facadeFinish.clippingPlanes=[view.cut];
  facadeFinish.clipShadows=true;
  for(const part of facade.children)part.material=facadeFinish;
  // Complete the jamb of the removable window, flush with its inner edge.
  const frame=architecturalMaterial(source,source.palette.pvc?'pvc':'aluminum');
  frame.clippingPlanes=[view.cut];
  frame.clipShadows=true;
  for(const side of [-1,1]){
    block(facade,[.055,.22,1.888],[xBay+side*1.9725,0,13.303],trim).material=frame;
  }
  for(const z of [12.34,14.27])block(facade,[4,.22,.038],[xBay,0,z],trim).material=frame;
  for (let i=0;i<4;i++) {
    const z=3*i;
    block(group,[10,.24,1.05],[xBay,.04,z+.525],wall);
    block(group,[10,.1,1.95],[xBay,.04,z+2.025],'#658998');
    for (let j=-2;j<=2;j++) block(group,[.22,.22,1.95],[xBay+2.4*j,0,z+2.025],trim);
  }
  block(table,[2.82,2.96,.08],[xBay,1.58,-.04],steel);
  block(table,[2.5,2.6,.44],[xBay,1.58,-.30],honey);
  block(group,[2.76,.2,.04],[xBay,0,top-.02],honey);
  finishLadder(station.group);
  group.add(station.group);
  // A removable bridge joins the sill and the side of the extension.
  block(group,[2.8,-berth-1.52,.055],[xBay,(berth+1.32)/2,top-.0275],steel);
  const ladderTray=block(sled,[2.8,2.84,.068],[0,0,-.034],steel);
  for(const sign of [-1,1])block(sled,[.756,.08,.072],[-1.014,sign*.412,-.104],trim);
  ladderTray.name='ladder-transfer-tray';
  const lift=unit();
  const liftPlate=block(lift,originPlateSize,[0,0,-originPlateSize[2]/2],steel);
  liftPlate.name='origin-transfer-plate';
  block(group,[2.6,2.5,.1],[loadX,berth,.05],steel);
  const braces=[];
  for(const side of [-1,1])for(const sign of [-1,1])for(let level=0;level<2;level++) {
    const arm=block(group,[1,.085,.11],[loadX,berth+side*(1+sign*.05),0],trim);
    braces.push({arm,level,sign});
  }
  block(platform,[2.8,2.84,.14],[0,0,-.07],steel);
  for (const p of [platform,lift]) {
    for (const s of [-1,1]) block(p,[.09,2.84,.005],[s*1.34,0,.0025],honey);
  }
  const ramps=[berth,by].map((y,i)=>block(group,[1.38,1,.024],[i?bx:loadX,y,deck-.012+(i?grade:0)],honey));
  const model=buildTruck(data,surface('enamel'));
  const rear=rearMotion(model,sill);
  const truck=model.truck;
  finishTruck(truck);
  const drive=truckDrive(truck,runs,runs[0].wheels,spec.axle);
  truck.name="moving-truck";
  view.scene.add(truck);
  const [outgoing,incoming]=runs.map((run,i)=>surroundings(view,run,i?'approach':'departure'));
  // The two landing openings face the apron. A cutaway shows the bed
  // rotating inside the car before the two door panels close.
  // Car and landing doors take the destination's lift profile (lifts.json):
  // interior width, depth and height and the door opening. The car front
  // stays 0.18 m behind the landing door line at every site.
  const g=liftGeometry(liftProfile),carFront=-1.14,mid=carFront+.03+g.d/2;
  const shaftX=Math.max(1.26,g.w/2+.26,g.dw/2+.61),shaftD=Math.max(2.72,g.d+.5);
  const leaves=[];
  for (const side of [-1,1]) {
    block(cabin,[.08,g.d,g.h],[side*(g.w/2+.04),mid,g.h/2],trim);
    block(cabin,[.07,g.d+.04,.12],[side*(g.w/2+.04),mid,g.h+.05],'lift-trim');
    for (const h of [0,upper]) {
      block(front,[.56,.14,g.dh+.33],[liftX+side*(g.dw/2+.28),liftY-1.32,h+(g.dh+.33)/2],'lift-trim');
      const leaf=block(front,[g.dw/2,.06,g.dh],[liftX,liftY-1.32,h+g.dh/2],'#879eaa');
      leaves.push({side,h,leaf});
    }
    block(group,[.11,shaftD,5.95],[liftX+side*shaftX,liftY-1.36+shaftD/2,2.975],'lift-trim');
  }
  block(cabin,[g.w+.16,g.d+.06,.12],[0,mid,-.06],'landing');
  block(cabin,[g.w,.08,g.h],[0,carFront+.06+g.d,g.h/2],trim);
  block(cabin,[g.w-.12,.065,.08],[0,carFront+g.d-.03,1],'lift-trim');
  for (const h of [0,upper]) {
    block(front,[g.dw+1.12,.16,.33],[liftX,liftY-1.32,h+g.dh+.165],trim);
    block(group,[g.dw+.75,.29,.04],[liftX,liftY-1.245,h-.02],'lift-trim');
  }
  if(arrivalRoute) {
    // The destination's floor: its 0.5.5 interior colliders near the path from
    // the lift to the bedroom, placed with the bedroom (placeArrival). The car
    // and shaft stay the scene's own; the bedroom rows come with the room.
    const floor=new T.Group();
    floor.position.fromArray(arrivalPlace.offset);
    floor.rotation.z=arrivalPlace.yaw*Math.PI/180;
    hall.add(floor);
    const rows=arrivalRoute.rows,matrix=new T.Matrix4();
    const mat=new T.MeshStandardMaterial({roughness:.83,side:T.DoubleSide});
    mat.clippingPlanes=[view.cut,view.skirting];
    mat.clipIntersection=true;
    const walls=new T.InstancedMesh(view.box,mat,rows.length);
    rows.forEach(([id,[x,y,z],[w,d,h],a],i)=>{
      matrix.set(a[0]*2*w,a[1]*2*d,a[2]*2*h,x, a[3]*2*w,a[4]*2*d,a[5]*2*h,y, a[6]*2*w,a[7]*2*d,a[8]*2*h,z, 0,0,0,1);
      walls.setMatrixAt(i,matrix);
      const top=z+h,low=z-h,door=/(^|:)D4[124]_/.test(id);
      walls.setColorAt(i,new T.Color(door?(/jamb|header|stop/.test(id)?'#715541':'#cd945b'):top<=.02?'#d8d6cc':low>1.96||top<.14?'#91a39f':'#c9d2cf'));
    });
    walls.castShadow=walls.receiveShadow=true;
    floor.add(walls);
    // A plain slab under the whole path so no part of the floor is missing.
    const xs=arrivalRoute.path.map(p=>p[0]),ys=arrivalRoute.path.map(p=>p[1]);
    const slab=block(floor,[Math.max(...xs)-Math.min(...xs)+4,Math.max(...ys)-Math.min(...ys)+4,.06],
      [(Math.max(...xs)+Math.min(...xs))/2,(Math.max(...ys)+Math.min(...ys))/2,-.045],'landing');
    slab.receiveShadow=true;
    const trace=new T.Line(new T.BufferGeometry().setFromPoints(arrivalRoute.path.map(([x,y])=>new T.Vector3(x,y,.026))),
      new T.LineDashedMaterial({color:'#45484e',dashSize:.16,gapSize:.10}));
    trace.name='arrival-route';
    trace.computeLineDistances();
    floor.add(trace);
  } else {
    block(hall,[22.6,4.4,.18],[liftX-9.55,apron+.03,upper-.09],'landing');
    block(hall,[19.5,.16,2.6],[liftX-11.1,apron+2.2,upper+1.3],wall);
    block(hall,[22.6,.14,.22],[liftX-9.55,apron-2.1,upper+.11],trim);
    for (const gap of [-4,-13]) {
      block(hall,[.16,1.47,2.4],[liftX+gap,apron+1.42,upper+1.2],wall);
      block(hall,[.16,1.41,.23],[liftX+gap,apron-1.39,upper+.115],trim);
      block(hall,[.17,1.39,.21],[liftX+gap,apron,upper+2.32],trim);
    }
  }
  // Independently fade the floor and landing screens in front of the car.
  for (const part of [hall,front]) {
    const finishes=new Map();
    part.traverse(o=>{
      const source=o.material;
      if(!source)return;
      if(!finishes.has(source)) {
        // Material.clone drops the metre-based texture projection hooks.
        const mat=source.clone();
        mat.onBeforeCompile=source.onBeforeCompile;
        mat.customProgramCacheKey=source.customProgramCacheKey;
        mat.depthWrite=false;
        finishes.set(source,mat);
      }
      o.material=finishes.get(source);
    });
  }
  const lobbyParts=[];
  const slide=buildLobby(view,unit,(parent,size,pos,color)=>{
    const part=block(parent,size,pos,color);
    if(size[2]>.033)lobbyParts.push(part);
    return part;
  },colors,plan);
  let lobbyPortal,lobbyBoxes;
  function lobbySolids(p){
    if(p.portal===lobbyPortal&&lobbyBoxes)return lobbyBoxes;
    lobbyPortal=p.portal;
    slide(p.portal);
    group.updateMatrixWorld(true);
    lobbyBoxes=lobbyParts.map(part=>{
      const box=new T.Box3().setFromObject(part);
      return {min:box.min,max:box.max,reason:'lobby'};
    });
    return lobbyBoxes;
  }
  view.scene.add(hall);
  const show=fade(group),floorCut=fade(hall),doorCut=fade(front);
  // Solids H1 must keep clear of at the destination kerb: the raised platform
  // and its column, the ramp while it bridges the truck, and the parked truck.
  function unloadSolids(p){
    const out=[];
    if(p.platform>.02){
      out.push(solidAt(bx,by,grade+p.platform-.07,1.4,1.42,.07,'platform'));
      const column=Math.max(.001,p.platform-.14);
      out.push(solidAt(bx,by,grade+column/2,.93,.93,column/2,'platform'));
    }
    if(p.bridge>0&&p.truck===endY){
      const length=.88*p.bridge;
      out.push(solidAt(bx,by-heading*(1.42+length/2),deck-.012+grade,.69,length/2,.012,'ramp'));
    }
    // The truck from its spec: the body behind the rear sill and the sweep of
    // both rear doors. The instanced truck model also holds stowed parts, so
    // its mesh bounds would cover the whole kerb.
    const c=Math.round(Math.cos(p.heading*Math.PI/2)),s=Math.round(Math.sin(p.heading*Math.PI/2));
    for(const [lx0,lx1,ly,height] of [[spec.sill-spec.length,spec.sill,1.25,3.4],[spec.sill-1.2,spec.sill+1.2,2.45,3.2]]){
      let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity;
      for(const x of [lx0,lx1])for(const y of [-ly,ly]){
        const wx=p.bay+x*c-y*s,wy=p.truck+x*s+y*c;
        x0=Math.min(x0,wx);x1=Math.max(x1,wx);y0=Math.min(y0,wy);y1=Math.max(y1,wy);
      }
      out.push({min:{x:x0,y:y0,z:p.grade},max:{x:x1,y:y1,z:p.grade+height},reason:'truck'});
    }
    return out;
  }
  const update=p=>{
    const opacity=clamp(1-p.source-p.destination-p.outbound-p.inbound);
    show(opacity);
    const landing=Math.max(p.upperRevealed,smooth(clamp((p.cabin-upper+.6)/.6)));
    floorCut(clamp(1-p.source-p.outbound-p.inbound)*landing);
    truck.visible=p.source+p.destination<1;
    truck.position.set(p.bay,p.truck,p.grade);
    truck.rotation.z=p.heading*Math.PI/2;
    rear(p.rear);
    drive(p);
    outgoing(p.outbound,p.departure,truck);
    incoming(p.inbound,p.approach,truck);
    if (!group.visible) return;
    doorCut(opacity*(.17+.83*Math.pow(Math.abs(1-2*p.cabin/upper),4)));
    support.scale.z=Math.max(.001,p.platform-.14);
    support.position.z=grade+support.scale.z*.5;
    table.position.z=12+p.table;
    const tray=station.sample(p.sled);
    sled.position.set(tray.x,tray.y,tray.z);
    lift.position.set(loadX,berth,p.lower);
    const rise=(p.lower-.24)/2;
    for(const {arm,sign,level} of braces){
      arm.scale.x=Math.hypot(2.3,rise);
      arm.rotation.y=sign*Math.atan2(rise,2.3);
      arm.position.z=.1+(level+.5)*rise;
    }
    platform.position.set(bx,by,p.platform+grade);
    slide(p.portal);
    ramps.forEach((mesh,i)=>{
      mesh.visible=p.bridge>0 && (i ? p.truck===endY : p.truck===startY);
      mesh.scale.y=.88*p.bridge;
      mesh.position.y=(i?by:berth)-(i?heading:1)*(1.42+mesh.scale.y/2);
    });
    cabin.position.set(liftX,liftY,p.cabin);
    for (const {side,h,leaf} of leaves) {
      leaf.position.x=landingDoorX(side,h,p,g);
    }
  };
  update.unloadSolids=unloadSolids;
  update.lobbySolids=lobbySolids;
  return update;
}

// Stabilise the inspection camera on the carrier. The drive module can
// rotate under its yoke without spinning the observer with the wheels.
export function moduleCamera(view,bodies) {
  const center=bodies[2].position,yaw=view.moduleYaw??-.86;
  const outward=new T.Vector3(Math.cos(yaw),Math.sin(yaw),0).applyQuaternion(bodies[1].quaternion);
  outward.z=0;
  outward.normalize();
  const aspect=view.clientWidth/view.clientHeight,zoom=Number(view.dataset.zoom)||1;
  const distance=.53/Math.min(1,aspect/1.22)/zoom;
  view.camera.position.copy(center).addScaledVector(outward,distance);
  view.camera.position.z+=view.moduleHeight??.117;
  view.cut.set(outward.clone().negate(),outward.dot(center)+.205);
  view.foreground.copy(view.cut).negate();
  view.sun.target.position.copy(center);
  view.sun.position.copy(center).add(new T.Vector3(3,-4,10));
  view.renderFrame(center);
}

export async function prepareMove(read,signal,origin,destination,truckId=defaultTruck,ladderId='07',route) {
  if(!Object.hasOwn(fleet,truckId)||!['06','07'].includes(ladderId))throw Error('Unknown vehicle');
  // The P0, rig and vehicle decoders fetch data themselves. Limit these reads
  // separately from the room queue. No slot waits for a nested job on itself.
  const asset=journeyReader(task=>task(),signal,2);
  const wheelData=read('v125/departures.json',signal);
  const useRandomSeed=Boolean(route&&route.obstacleSeed!=null&&Number.isFinite(route.obstacleSeed));
  // Per-site lift profiles (v1.2.20). Without the file the earlier illustrative car is drawn.
  const liftProfiles=read('v1220/lifts.json',signal).catch(error=>{if(error.name==='AbortError')throw error;return null});
  // The destination's own floor from the lift to the bedroom (v1.2.20).
  // The obstacle lab uses its original, shared lane so the same seed tests
  // the same reference obstacles even when the destination model changes.
  const arrivalFile=route?.referenceCorridor?null:read('v1220/routes/'+destination+'.json',signal)
    .catch(error=>{if(error.name==='AbortError')throw error;return null});
  // Attach handlers to optional reads immediately. Cancelling a failed scene
  // must not leave a second rejection for a profile or a route in flight.
  const [lifts,candidate,rigging,fixedActors,meta,studio,truck,boom,runs,...files]=await Promise.all([
    liftProfiles,arrivalFile,loadRigging(read,signal),
    route&&!useRandomSeed?asset(()=>p0Index(signal)).then(index=>Promise.all(['H01','D02'].map(id=>asset(()=>loadP0(index,id,signal))))):[],
    read('v125/replay.json',signal),asset(()=>unpack('studio-rig',signal)),asset(()=>loadModel(truckId,signal,'v124')),
    asset(()=>unpack('ladder-'+ladderId,signal)),
    Promise.all([origin,destination].map((id,i)=>approach(read,signal,id,truckId,i===0,wheelData))),
    ...[origin,destination].map(id=>Promise.all([read('v125/'+id+'.bin',signal,true),readRoom(read,signal,'v125/',id)])),
  ]);
  const arrivalRoute=candidate?.site===destination&&['stored','grid'].includes(candidate.source?.kind)&&
    candidate.path?.length>1&&candidate.path.every(p=>p.length===2&&p.every(Number.isFinite))&&
    candidate.anchor?.length===2&&candidate.anchor.every(Number.isFinite)&&Number.isFinite(candidate.yaw)&&
    Array.isArray(candidate.rows)?candidate:null;
  const arrivalPlace=arrivalRoute?placeArrival(arrivalRoute):null;
  signal.throwIfAborted();
  const spec=fleet[truckId],station=ladderStation(boom);
  const [first,last]=files.map(([frames,location],i)=>roomRecord(frames,location,meta.cases[i?destination:origin],i,i?arrivalPlace:null));
  const seconds=runs.map(({track})=>clamp(track.length/3.2,7,13));
  const entry=planBedroomEntry(last,files[1][0]);
  const lift=lifts?.sites?.[destination]??null,liftShape=liftGeometry(lift);
  const firstBoxes=roomStaticBoxes(first),lastBoxes=roomStaticBoxes(last);
  const floorBoxes=arrivalRoute?placedBoxes(arrivalRoute.rows,arrivalPlace):[];
  const upperBoxes=[...floorBoxes,...lastBoxes].filter(b=>b.max.z>upper+.008);
  const upperPath=arrivalPlace?.path??[[liftX,landingDoorY-.90],[liftX,apron],[liftX-16,apron],[last.endpoint.x,last.endpoint.y]];
  const checkHelper=helperObstruction(createHelperH1());
  const probe=Array.from({length:16},()=>new T.Group());
  const canCarry=arrivalRoute?arrivalClearance(last,meta.parts,upperBoxes):null;
  const preview=transfer(first.endpoint,last.endpoint,seconds,spec,station,destination,lift,arrivalPlace?.path,{upper:[],canCarry});
  const parkFrames=[];
  const addParkFrame=()=>parkFrames.push({x:probe[1].position.x,y:probe[1].position.y,oriented:loadSolids(probe)});
  const lastRide=preview.segments.findLast(s=>s.action==='elevator');
  for(let t=lastRide.time;t<preview.duration;t+=.06){
    const q=preview.at(t);
    if(q.z<upper-.01||q.showLoad<=0)continue;
    positionRig(probe,last,last,q,1);
    addParkFrame();
  }
  for(let t=0;t<=entry.duration+.06;t+=.06){
    entry.sample(probe,t);
    addParkFrame();
  }
  const upperGuideSolids=[...upperBoxes,...liftSolids({cabin:0,doors:0},liftShape)];
  const guidePlan=planUpperGuide([guideMouth,...upperPath],
    pose=>checkHelper(pose,{solids:upperGuideSolids.filter(({min,max})=>
      min.x<pose.x+.5&&max.x>pose.x-.5&&min.y<pose.y+.5&&max.y>pose.y-.5),oriented:[]}),
    pose=>parkFrames.some(f=>Math.hypot(f.x-pose.x,f.y-pose.y)<1.65&&
      checkHelper(pose,{solids:[],oriented:f.oriented})));
  const path=transfer(first.endpoint,last.endpoint,seconds,spec,station,destination,lift,arrivalPlace?.path,{...guidePlan,canCarry});
  const road=path.segments.find(s=>s.action==='road');
  const originData=new Float32Array(files[0][0]);
  const stride=108;
  let lastStage0Time=18.0;
  for(let i=0;i+stride<=originData.length;i+=stride){
    if(Math.round(originData[i+1])===0)lastStage0Time=originData[i];
  }
  const liftEnd=clamp(lastStage0Time/5,0.5,Math.max(0.5,first.duration-0.5));
  // H1 drives in, then the recorded fastening runs at its own speed on the
  // bed of this room. The lift starts on the next frame of the same clock.
  const approachDuration=2.6;
  const prepDuration=approachDuration+rigging.length;
  const originEnd=prepDuration+first.duration;
  const arrival=originEnd+path.duration;
  const duration=arrival+entry.duration;
  const originChapters=[
    {action:'pickupApproach',time:0},
    ...rigging.chapters.map(({action,time})=>({action,time:approachDuration+time})),
    {action:'floorLift',time:prepDuration},
    {action:'bedroom',time:prepDuration+liftEnd},
  ];
  const chapters=[
    ...originChapters,
    ...path.segments.map(s=>({action:s.action,time:originEnd+s.time,
      // The guide has its own motion clock while the cradle waits, and a
      // handoff relocates the hidden load without a simulated drive.
      scripted:!s.from.showLoad||s.action==='corridorHandoff'||(s.guide?.focus>0&&
        s.from.x===s.to.x&&s.from.y===s.to.y&&s.from.z===s.to.z&&s.from.yaw===s.to.yaw)})),
    ...entry.chapters.map(({action,time})=>({action,time:arrival+time})),
  ];
  const scratch=Array.from({length:16},()=>new T.Group());
  const splitAxisX=new T.Vector3();
  const roomWallsOnly=(boxes,floorZ=0)=>boxes.filter(b=>{
    const z0=b.min.z-floorZ,z1=b.max.z-floorZ;
    if(z1<0.08||z0>1.45)return false;
    if((z1-z0)<0.06&&(b.max.x-b.min.x)>2.0)return false;
    return true;
  });
  function computeHelperSide(sampleFn,sampleAt,boxes,floorZ=0){
    sampleFn(scratch,sampleAt);
    const frame=scratch[1];
    const cx=frame.position.x,cy=frame.position.y,cz=frame.position.z;
    splitAxisX.set(1,0,0).applyQuaternion(frame.quaternion).setZ(0);
    if(splitAxisX.lengthSq()<1e-6)splitAxisX.set(1,0,0);
    else splitAxisX.normalize();
    const ux=splitAxisX.x,uy=splitAxisX.y,vx=-uy,vy=ux;
    const yaw=Math.atan2(uy,ux);
    const walls=roomWallsOnly(boxes,floorZ);
    const sweepSide=sign=>{
      let maxClear=0;
      for(let step=1;step<=49;step++){
        const d=step*0.02;
        let blocked=false;
        for(const lx of [-0.68,0.0,0.68]){
          for(const lyOff of [0.0,0.22]){
            const ly=sign*(0.78+d+lyOff);
            const wx=cx+lx*ux+ly*vx,wy=cy+lx*uy+ly*vy;
            for(const b of walls){
              if(wx>=b.min.x-0.04&&wx<=b.max.x+0.04&&wy>=b.min.y-0.04&&wy<=b.max.y+0.04){
                blocked=true;
                break;
              }
            }
            if(blocked)break;
          }
          if(blocked)break;
        }
        if(blocked)break;
        maxClear=d;
      }
      return maxClear;
    };
    const clearM=sweepSide(-1),clearP=sweepSide(1);
    const sign=clearP>=clearM?1:-1;
    const bestClear=Math.max(clearM,clearP);
    const ly=sign*(0.78+clamp(bestClear-0.025,0.305,0.34));
    return {cx,cy,cz,yaw,ux,uy,vx,vy,sign,ly,bestClear};
  }
  const originHelper=computeHelperSide((b,at)=>first.sample(b,at),0,firstBoxes,first.offset[2]);
  // Bed axes at the pickup. H1 works from the side with more floor, so the
  // terminals are fitted on that side and stay there for the whole move.
  first.sample(scratch,0);
  const bedStart={position:scratch[15].position.clone(),quaternion:scratch[15].quaternion.clone()};
  const bedX=new T.Vector3(1,0,0).applyQuaternion(bedStart.quaternion),bedY=new T.Vector3(0,1,0).applyQuaternion(bedStart.quaternion);
  const alongSign=Math.sign(bedX.x*originHelper.ux+bedX.y*originHelper.uy)||1;
  const rigSide=originHelper.sign*(Math.sign(bedY.x*originHelper.vx+bedY.y*originHelper.vy)||1);
  const rigReach=originHelper.sign*(0.78+clamp(originHelper.bestClear-0.025,0.305,0.40));
  let actors=!arrivalRoute&&!useRandomSeed?fixedActors:[],crossings=actors.map(actor=>crossing(actor,{x:liftX,y:apron,z:upper}));
  if(useRandomSeed||(arrivalRoute&&route)){
    const candidateSegments=[];
    path.segments.forEach((seg,segIdx)=>{
      if((seg.action!=='corridor'&&seg.action!=='walkway')||seg.from.showLoad!==1||seg.to.showLoad!==1)return;
      if(Math.abs(seg.to.z-seg.from.z)>0.05)return;
      const len=Math.hypot(seg.to.x-seg.from.x,seg.to.y-seg.from.y);
      if(len<7.5)return;
      candidateSegments.push({
        segmentIndex:segIdx,
        chapterIndex:segIdx+originChapters.length,
        action:seg.action,
        zone:seg.action==='corridor'?'corridor':'walkway',
        x0:seg.from.x,y0:seg.from.y,x1:seg.to.x,y1:seg.to.y,
        z:seg.from.z,
        length:len,
      });
    });
    const lane=candidateSegments.filter(s=>s.zone==='corridor').sort((a,b)=>b.length-a.length)[0]??
      candidateSegments.filter(s=>s.zone==='walkway').sort((a,b)=>b.length-a.length)[0];
    const specs=useRandomSeed?planRealisticObstacles(route.obstacleSeed,candidateSegments):fixedActors.flatMap((actor,i)=>lane?[{
      ...lane,dataset:'p0',id:actor.id,category:i?'dog':'human',anchorX:i?1.9:2.04,anchorY:0,
      station:lane.length*(i?.77:.56),side:i?-1:1,relAngle:i?.98:1.01,
    }]:[]);
    const neededSets=new Set(specs.map(sp=>sp.dataset||'p0'));
    const [p0Idx,p1Idx,p2Idx]=await Promise.all([
      neededSets.has('p0')?asset(()=>p0Index(signal)):null,
      neededSets.has('p1')?asset(()=>obstacleIndex('p1',signal)):null,
      neededSets.has('p2')?asset(()=>obstacleIndex('p2',signal)):null,
    ]);
    const loadedActors=useRandomSeed?await Promise.all(specs.map(sp=>{
      const ds=sp.dataset||'p0';
      if(ds==='p1')return asset(()=>loadDriveObstacle('p1',sp.id,signal,p1Idx));
      if(ds==='p2')return asset(()=>loadDriveObstacle('p2',sp.id,signal,p2Idx));
      return asset(()=>loadP0(p0Idx,sp.id,signal));
    })):fixedActors;
    signal.throwIfAborted();
    const resolved=[];
    specs.forEach((sp,i)=>{
      const cr=crossing(loadedActors[i],null,sp);
      if(cr)resolved.push({actor:loadedActors[i],cross:cr});
    });
    resolved.sort((a,b)=>(a.cross.chapterIndex-b.cross.chapterIndex)||(a.cross.stop-b.cross.stop));
    actors=resolved.map(r=>r.actor);
    crossings=resolved.map(r=>r.cross);
  }
  const coastMove=(u,ramp=0.12)=>{
    const t=clamp(u);
    if(t<ramp)return t*t/(2*ramp*(1-ramp));
    if(t>1-ramp)return 1-(1-t)**2/(2*ramp*(1-ramp));
    return (t-ramp/2)/(1-ramp);
  };
  const lerpAngle=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;
  function sampleBed(bodies,time,p){
    // This route starts with a prepared load. Keep its recorded restraints attached.
    if(time<=originEnd)first.sample(bodies,Math.max(0,time-prepDuration));
    else if(time>=arrival)entry.sample(bodies,time-arrival);
    else positionRig(bodies,first,last,p,p.arrivalFloor?1:(time-originEnd)/path.duration);
  }
  const bedPt=(info,lx,ly,zOff=0)=>({
    x:info.cx+lx*info.ux+ly*info.vx,
    y:info.cy+lx*info.uy+ly*info.vy,
    z:info.cz+zOff,
  });
  const exteriorOriginActions=new Set(['align','level','sill','window','ladder','sideLift','lower','stand','turn','load','secure','separate','dispatch']);
  const originHold={
    x:station.loadX+originPlateSize[0]/2+.53,
    y:station.y-.45,
    z:originApron.center[2]+originApron.size[2]/2,
    yaw:Math.PI,
  };
  const isOriginStaging=(time,action)=>time<originEnd+road.time&&exteriorOriginActions.has(action);
  const exteriorDestActions=new Set(['open','unload','platform']);
  const originStepOutCap=Math.max(0,Math.min(0.14,originHelper.bestClear-(Math.abs(originHelper.ly)-0.78)-0.06));
  function helperPose(time,p,bodies){
    const scanAngle=time*2.2;
    const faceBedOrigin=originHelper.yaw-originHelper.sign*Math.PI/2;
    if(time<approachDuration){
      const u=coastMove(clamp(time/approachDuration),0.15);
      const lx=lerp(0.72,0,u);
      const pos=bedPt(originHelper,lx,originHelper.ly);
      return {...pos,yaw:faceBedOrigin,slideZ:0.65,reach:0,gripOpen:0.9,wheelAngle:lx/0.05,scanAngle,visible:true,tool:true};
    }
    if(time<prepDuration){
      const clock=time-approachDuration;
      const {tip,station:work,baseX}=toolTip(rigging,clock,rigSide);
      const leave=work.leave??0,hold=smooth(clamp((clock-.15)/1.1))*(1-leave);
      const pos=bedPt(originHelper,alongSign*baseX,lerp(originHelper.ly,rigReach,smooth(clamp(clock/1.1))*(1-leave)));
      const grip=new T.Vector3(tip[0],rigSide*(tip[1]+toolReach),tip[2]).applyQuaternion(bedStart.quaternion).add(bedStart.position);
      return {...pos,yaw:faceBedOrigin,slideZ:lerp(.65,.58,leave),reach:0,gripOpen:lerp(.9,.12,smooth(clamp(clock/.8)))+.73*leave,
        wheelAngle:baseX/.05,scanAngle,visible:true,rigging:true,tool:true,target:{x:grip.x,y:grip.y,z:grip.z},targetBlend:hold};
    }
    if(time<originEnd){
      const u=coastMove(clamp((time-prepDuration)/Math.min(liftEnd,1.2)),0.2);
      const stepOut=u*originStepOutCap;
      const pos=bedPt(originHelper,0,originHelper.ly+originHelper.sign*stepOut);
      const watchYaw=originHelper.bestClear>=0.42
        ?Math.atan2(bodies[1].position.y-pos.y,bodies[1].position.x-pos.x)
        :faceBedOrigin;
      const yawU=smooth(clamp((time-prepDuration-liftEnd*0.4)/2.0));
      return {
        ...pos,yaw:lerpAngle(faceBedOrigin,watchYaw,yawU),
        slideZ:lerp(0.58,0.68,u),reach:0,gripOpen:0.85,wheelAngle:stepOut/0.05,scanAngle,visible:true,
      };
    }
    if(p.action==='handoff'||p.action==='road'||p.action.endsWith('Terrain')||p.outbound>0.02||p.inbound>0.02){
      return {visible:false};
    }
    if(time<originEnd+road.time){
      // The illustrated bridge carries the load along its centreline. Stage
      // H1 separately on the apron beside the lift and the loading lane.
      if(!isOriginStaging(time,p.action))return {visible:false};
      return {...originHold,slideZ:.68,reach:0,gripOpen:.85,wheelAngle:0,scanAngle,
        visible:true,reason:'origin-apron'};
    }
    const at=p.helper??((exteriorDestActions.has(p.action)||p.action==='separate')?path.helperStart:null);
    if(!at?.visible)return {visible:false,reason:at?.reason};
    return {...at,slideZ:.68,reach:0,gripOpen:.85,wheelAngle:at.wheelAngle??0,scanAngle,visible:true};
  }
  const releaseFrom=entry.blocked?Infinity:arrival+entry.unrigStart+1.2;
  const fastened=rigging.connect(rigging.length),loosened=rigging.connect(0);
  function riggingState(time){
    if(time<approachDuration)return {stage:null,row:loosened};
    if(time<prepDuration)return {stage:'connect',clock:time-approachDuration,row:rigging.connect(time-approachDuration)};
    const open=time-releaseFrom;
    if(open<0)return {stage:null,row:fastened};
    return {stage:open<=rigging.releaseLength+1.5?'release':null,clock:open,row:rigging.release(rigging.data.release.start+Math.min(open,rigging.releaseLength))};
  }
  function measure(time,action){
    const p=path.at(time-originEnd);
    if(action==='road'){
      const u=smooth(clamp((time-originEnd-road.time-1.35)/(road.seconds-2.7)));
      return {position:new T.Vector3(u*route.metres,0,0),quaternion:new T.Quaternion()};
    }
    if(action==='departure'||action==='approach'){
      const inbound=action==='approach';
      const [x,y,z,yaw,pitch,roll]=runs[+inbound].track.sample(inbound?p.approach:p.departure);
      return {position:new T.Vector3(x,y,z),quaternion:new T.Quaternion().setFromEuler(
        new T.Euler(roll,pitch*Math.PI/180,yaw*Math.PI/180,'ZYX'))};
    }
    sampleBed(scratch,time,p);
    return {position:scratch[15].position.clone(),quaternion:scratch[15].quaternion.clone()};
  }
  const drive=route?simulate({duration,chapters,measure,crossings,issues:{
    bedroom:!first.info.passed&&'pickup',arrival:entry.blocked&&'placement',
    window:!Number.isFinite(route.alignment)?'missing':route.alignment<0?'reach':route.alignment>20?'alignment':null,
    separate:'cargo',entryGap:'closed',levelGap:'step',road:route.heightConflict&&'height',
    departure:runs[0].track.exterior&&'gate',approach:runs[1].track.exterior&&'gate',
  }}):null;
  const gateBoxes=runs.map(r=>gateStaticBoxes(r.entrance));
  const decisionTimeline=(drive?.chapters??chapters).map(c=>({at:c.time,action:c.action}));
  return view=>{
    for(const actor of crossings)view.scene.add(actor.root);
    const bodies=createRig(view,meta.parts,null,meta.names);
    studioRig(studio)(bodies,meta);
    dressBed(bodies[15],meta);
    const kit=riggingKit(bodies[15],rigSide);
    const helper=createHelperH1();
    view.scene.add(helper.root);
    const clearanceBodies=Array.from({length:16},()=>new T.Group());
    let unloadSolids=()=>[],lobbySolids=()=>[];
    function clearanceSample(time){
      const p=path.at(time-originEnd);
      sampleBed(clearanceBodies,time,p);
      const pose=helperPose(time,p,clearanceBodies);
      let solids=[];
      if(time<originEnd)solids=firstBoxes;
      else if(pose.visible&&time>=originEnd+road.time){
        const car=liftSolids(p,liftShape);
        solids=pose.z>=upper-.01?[...upperBoxes,...car]:
          [...unloadSolids(p),...lobbySolids(p).filter(b=>b.max.z>pose.z+.008),...car];
      }
      return {pose,solids,oriented:pose.visible&&p.showLoad>0?loadSolids(clearanceBodies):[]};
    }
    const safeHelper=helperTrack(clearanceSample,checkHelper);
    function helperAt(time){
      if(time<originEnd)return safeHelper('origin',0,time);
      const frame=clearanceSample(time),reason=checkHelper(frame.pose,frame);
      return {reason:reason??frame.pose.reason,pose:reason?{...frame.pose,visible:false}:frame.pose};
    }
    view.scene.environmentRotation.x=Math.PI/2;
    view.scene.environmentIntensity=.85;
    const from=room(view,first,bodies),to=room(view,last,bodies),update=equipment(view,truck,runs,station,spec,
      first.location.surfaces.finishes,last.location.surfaces.finishes,destination,lift,arrivalRoute,arrivalPlace);
    unloadSolids=update.unloadSolids;
    lobbySolids=update.lobbySolids;
    const relief=districtPass(view,runs,signal,exteriorScene,exteriorPose);
    const cargo=new T.Group();
    cargo.name='move-load';
    view.scene.add(cargo);
    cargo.add(...bodies.slice(1));
    const showLoad=fade(cargo);
    const worldBoxes=()=>{
      const out=[],box3=new T.Box3();
      const equip=view.scene.getObjectByName('move-equipment');
      if(equip){
        equip.updateMatrixWorld(true);
        equip.traverse(o=>{
          if(!o.isMesh||!o.visible||o.scale.z<=.05||o.scale.z>50)return;
          box3.setFromObject(o);
          if(box3.max.z-box3.min.z<=.05)return;
          out.push({min:{x:box3.min.x,y:box3.min.y,z:box3.min.z},max:{x:box3.max.x,y:box3.max.y,z:box3.max.z},actor:null});
        });
      }
      return out;
    };
    let onboard=null,lastYaw=0;
    const capture=view.renderer?cameraRig(view.renderer,view.scene,()=>onboard,signal):null;
    const probeBodies=Array.from({length:16},()=>new T.Group());
    function computePose(clock){
      const reading=drive?drive.sample(clock):{time:clock,key:'pickup',error:null,angle:null,waiting:false,event:null};
      const time=reading.time,t=time-originEnd,p=path.at(t);
      return {reading,time,t,p};
    }
    function chapterAction(time,fallback){
      if(time<approachDuration)return 'pickupApproach';
      if(time<prepDuration)return originChapters.findLast(chapter=>chapter.time<=time+1e-6).action;
      if(time<prepDuration+liftEnd)return 'floorLift';
      if(time<originEnd)return 'bedroom';
      if(time>=arrival){
        for(let i=entry.chapters.length-1;i>=0;i--){
          if(time>=arrival+entry.chapters[i].time)return entry.chapters[i].action;
        }
      }
      return fallback;
    }
    const nominalLoads=[255.7,148.1,255.7,209.8];
    function buildActuators(mode,action,isVehicle,waiting,stopHandoff,speedMps,errorMm,angleDeg,guardState,widthState,p){
      const inRoad=action==='road'||action.endsWith('Terrain');
      const onLift=['ladder','elevator','sideLift','lower','sill','window'].includes(action);
      const podActive=!inRoad&&!isVehicle&&!onLift;
      const braked=waiting||stopHandoff||action==='doors'||action==='waitLift';
      const vPod=podActive&&!braked?Math.min(.45,speedMps):0;
      const omega=clamp((angleDeg??0)*Math.PI/180*-.65,-.3,.3);
      const steerRad=clamp((angleDeg??0)*Math.PI/180*.45,-.78,.78);
      const steerDeg=Number((steerRad*180/Math.PI).toFixed(2));
      const baseRad=vPod/.05;
      const diffRad=omega*.115/.05;
      const status=!podActive?(isVehicle||inRoad?'TRANSPORT':'IDLE'):stopHandoff?'VETO_LOCK':waiting?'BRAKE_HOLD':'DRIVE';
      const pitchBias=waiting?-28:vPod>0?12:0;
      const rollBias=(errorMm??0)*.35;
      const pods=['POD0_FL','POD1_FR','POD2_RL','POD3_RR'].map((id,i)=>{
        const lr=i%2===0?1:-1;
        const fb=i<2?-1:1;
        const leftR=Number((podActive&&!braked?clamp(baseRad-diffRad*.5,-9,9):0).toFixed(2));
        const rightR=Number((podActive&&!braked?clamp(baseRad+diffRad*.5,-9,9):0).toFixed(2));
        const torque=podActive?(waiting?-.85:stopHandoff?-.45:braked?0:clamp(vPod*.95+(errorMm??0)*.012*lr,-2,2)):0;
        const force=clamp(nominalLoads[i]+fb*pitchBias+lr*rollBias,40,980);
        return {
          id,
          status,
          steerDeg:podActive?Number((steerDeg+lr*1.5*(errorMm?Math.sign(errorMm):0)).toFixed(2)):0,
          wheelLeftRadS:leftR,
          wheelRightRadS:rightR,
          torqueNm:Number(torque.toFixed(2)),
          jackMm:podActive||onLift?12.0:0.0,
          jackForceN:Number(force.toFixed(1)),
        };
      });
      const triggerReason=mode==='YIELD_PERSON'?'PEDESTRIAN_CROSSING'
        :mode==='YIELD_ANIMAL'?'ANIMAL_LOW_GUARD'
        :mode==='YIELD_VEHICLE'?'WHEELED_OBSTACLE_CROSSING'
        :mode==='VERIFY_CLEAR'?'CLEARANCE_RECHECK'
        :mode==='HANDOFF_HOLD'?'HANDOFF_DISCONTINUITY'
        :mode==='LIFT_BOARD'||widthState==='narrow'?'LIFT_DOOR_ALIGNMENT'
        :isVehicle?'GATE_CLEARANCE'
        :null;
      return {
        pods,
        auxiliary:{
          df1Lifter:{
            active:['pickupApproach',...rigActions,'floorLift','bedroom','handoff','receive','roomSettle','helperUnrig','roomRelease'].includes(action),
            state:stopHandoff?'HOLD_SEPARATE':action==='pickupApproach'?'WEDGE_APPROACH':rigActions.has(action)?'WAIT_FOR_LOCKS':action==='floorLift'?'COG_LIFT':action==='bedroom'?'LIFT_CARRY':action==='roomSettle'?'SOFT_TOUCHDOWN':action==='helperUnrig'?'STANDBY':action==='roomRelease'?'STANDBY':action==='receive'?'LOWER_PLACE':'STANDBY',
            forceN:action==='floorLift'?680:action==='roomSettle'?520:(action==='roomRelease'||rigActions.has(action)||action==='helperUnrig')?0:['pickupApproach','bedroom','handoff','receive'].includes(action)?420:0,
          },
          ladderSled:{
            active:['window','sill','ladder','sideLift','lower'].includes(action),
            progressPct:Math.round(clamp(p.sled)*100),
            heightM:Number((p.lower??0).toFixed(2)),
          },
          truckPlatform:{
            active:['load','secure','open','unload','platform'].includes(action)||isVehicle,
            heightM:Number((p.platform??0).toFixed(2)),
            rearDoorPct:Math.round(clamp(p.rear)*100),
          },
          elevatorCar:{
            active:['waitLift','doors','board','elevator'].includes(action),
            heightM:Number((p.cabin??0).toFixed(2)),
            doorsOpenPct:Math.round(clamp(p.doors)*100),
          },
        },
        limits:{maxTorqueNm:2.0,maxJackForceN:1050,maxSlipMm:25,maxTiltDeg:6.0},
        estimatedSlipMm:Number((podActive?(waiting?0.22:0.14+Math.abs(errorMm??0)*.03):0.05).toFixed(2)),
        estimatedTiltDeg:Number((onLift?.45:podActive?.12+Math.abs(angleDeg??0)*.04:.08).toFixed(2)),
        aiTriggerRecommended:triggerReason!==null,
        aiTriggerReason:triggerReason,
      };
    }
    function sense(clock){
      const {reading,time,t,p}=computePose(clock);
      const action=chapterAction(time,p.action);
      const inRoad=action==='road'||action.endsWith('Terrain');
      if(inRoad){
        const roadMode=action==='road'?'ROAD_CRUISE':'TERRAIN_TRANSIT';
        return {
          scan:null,near:null,timeline:decisionTimeline,
          actuators:buildActuators(roadMode,action,false,false,false,action==='road'?11.1:3.2,reading.error,reading.angle,'na','ok',p),
          decision:{
            mode:roadMode,
            action,stageKey:reading.key,activeSource:'map-route',
            speedMps:action==='road'?11.1:3.2,errorMm:reading.error,angleDeg:reading.angle,
            frontMm:null,leftMm:null,rightMm:null,nearestMm:null,nearestHeightMm:null,nearestActor:null,
            interlocks:{guard:'na',freshness:'ok',permit:'ok',width:'ok'},
            summaryKo:action==='road'?'서울 도로 후보 경로를 따라 목적지 단지로 이동 중입니다.':'단지 지형 고도 변화를 통과 중입니다 (2D 광역 경로 구간).',
            summaryEn:action==='road'?'Following the candidate Seoul road link toward the destination complex.':'Transiting complex terrain relief (macro route segment).',
          },
        };
      }
      const isVehicle=p.outbound>0||p.inbound>0;
      let ox,oy,oz,yaw,boxes;
      if(isVehicle){
        const incoming=p.inbound>0;
        const tr=runs[+incoming].track;
        const f=incoming?p.approach:p.departure;
        const sp=tr.sample(f);
        ox=sp[0];oy=sp[1];oz=sp[2];
        yaw=incoming?0:Math.PI;
        boxes=gateBoxes[+incoming].slice();
        if(tr.pose(f).lift<.55){
          boxes.push({min:{x:-.6,y:incoming?1.4:3.2,z:.8},max:{x:-.15,y:incoming?4.8:5.6,z:1.3},actor:'BARRIER'});
        }
      }else{
        sampleBed(probeBodies,time,p);
        const pos=probeBodies[1].position;
        ox=pos.x;oy=pos.y;oz=Math.max(0,pos.z-.08);
        const dt=.08,t1=clamp(time+dt,0,duration),p1=path.at(t1-originEnd);
        sampleBed(probeBodies,t1,p1);
        const dx=probeBodies[1].position.x-ox,dy=probeBodies[1].position.y-oy;
        if(Math.hypot(dx,dy)>.004)yaw=Math.atan2(dy,dx);
        else{
          const t0=clamp(time-dt,0,duration),p0=path.at(t0-originEnd);
          sampleBed(probeBodies,t0,p0);
          const bx=ox-probeBodies[1].position.x,by=oy-probeBodies[1].position.y;
          yaw=Math.hypot(bx,by)>.004?Math.atan2(by,bx):p.yaw*Math.PI/180;
        }
        sampleBed(probeBodies,time,p);
        boxes=p.source>0?firstBoxes:p.destination>0?upperBoxes:p.z===upper?[...upperBoxes,...liftSolids(p,liftShape)]:worldBoxes();
        for(let i=0;i<crossings.length;i++){
          const act=crossings[i],raw=actors[i],ev=drive?.events[i];
          if(!ev||!raw)continue;
          const at=clock-ev.start;
          if(at>=0&&at<act.duration){
            raw.scan(at,b=>{
              boxes.push({min:{x:b.min.x,y:b.min.y,z:b.min.z},max:{x:b.max.x,y:b.max.y,z:b.max.z},actor:act.id});
            });
            act.draw(at);
          }
        }
      }
      const c=Math.cos(yaw),s=Math.sin(yaw);
      const fwd=isVehicle?spec.length*.5:.654,sideBase=isVehicle?.2:0.489,lat=isVehicle?1.1:.312,guardFwd=isVehicle?spec.length*.5:.659;
      const frontRes=scanWorld(boxes,ox+c*fwd,oy+s*fwd,oz+.155,yaw,frontRays,6);
      const leftRes=scanWorld(boxes,ox+c*sideBase-s*lat,oy+s*sideBase+c*lat,oz+.155,yaw,[[0,1]],6);
      const rightRes=scanWorld(boxes,ox+c*sideBase+s*lat,oy+s*sideBase-c*lat,oz+.155,yaw,[[0,-1]],6);
      const guardRes=sensorHeights.map(h=>scanWorld(boxes,ox+c*guardFwd,oy+s*guardFwd,oz+h,yaw,guardRays,4));
      let near=null;
      const checkNear=(res,rays,level)=>{
        for(let i=0;i<rays.length;i++){
          const mm=res.hits[i];
          if(mm<=0)continue;
          const d=mm*.001,x=d*rays[i][0],off=d*rays[i][1];
          const actor=res.actors[i];
          if(x>1.15||Math.abs(off)>.45)continue;
          if(!near||(actor&&!near.actor)||(!(!actor&&near.actor)&&x<near.x)){
            near={level,index:i,x,offset:off,heightMm:level<0?155:Math.round(sensorHeights[level]*1000),actor};
          }
        }
      };
      checkNear(frontRes,frontRays,-1);
      guardRes.forEach((res,j)=>checkNear(res,guardRays,j));
      if(!near&&reading.waiting&&reading.event){
        const ev=reading.event;
        const gapM=Math.min(ev.lower,ev.load);
        const cat=ev.category||(ev.id?.startsWith('D')?'dog':ev.id?.startsWith('W')?'cart':'human');
        const hMm=cat==='dog'?85:cat==='human'?1220:440;
        near={level:cat==='dog'?1:cat==='human'?4:3,index:90,x:Math.max(.2,gapM),offset:0,heightMm:hMm,actor:ev.id};
      }
      const frontMm=frontRes.hits[304],leftMm=leftRes.hits[0],rightMm=rightRes.hits[0];
      const stopHandoff=(action==='handoff'&&siteBlocked(first))||(action==='receive'&&entry.blocked)||
        ['entryGap','levelGap','separate','floorTransfer','corridorStop','corridorHandoff'].includes(action)||
        (action==='arrive'&&(destination==='apgujeong'||siteInboundBlocked(runs[1])));
      const evCat=reading.event?.category||(reading.event?.id?.startsWith('D')?'dog':reading.event?.id?.startsWith('W')?'cart':'human');
      const mode=reading.waiting?(evCat==='human'?'YIELD_PERSON':(evCat==='dog'||evCat==='bird')?'YIELD_ANIMAL':reading.event?'YIELD_VEHICLE':'VERIFY_CLEAR')
        :stopHandoff?'HANDOFF_HOLD'
        :isVehicle?(p.inbound>0?'GATE_APPROACH':'GATE_DEPARTURE')
        :action==='pickupApproach'?'FLOOR_PICKUP'
        :rigActions.has(action)?'HELPER_RIGGING'
        :action==='floorLift'?'FLOOR_LIFT'
        :action==='roomSettle'?'FLOOR_DROP'
        :action==='helperUnrig'?'HELPER_UNRIG'
        :action==='roomRelease'?'UNDOCK_RELEASE'
        :action==='board'||action==='waitLift'||action==='doors'?'LIFT_BOARD'
        :action==='elevator'?'LIFT_RIDE'
        :action==='corridor'?'CORRIDOR_DRIVE'
        :action==='bedroom'?'BEDROOM_EXIT'
        :action.startsWith('room')||action==='arrival'?'ROOM_PLACE'
        :['window','sill','ladder','sideLift','lower'].includes(action)?'WINDOW_TRANSFER'
        :['load','secure','open','unload','platform'].includes(action)?'TRUCK_OP'
        :'LOBBY_NAV';
      const activeSource=rigActions.has(action)||['helperUnrig','pickupApproach','roomRelease'].includes(action)?'illustration':
        ['floorLift','bedroom','roomSettle'].includes(action)?'recorded':stopHandoff?'handoff-assumed':'web-closed-loop';
      const guardState=near&&reading.waiting?'trigger':near?'trigger':'clear';
      const permitState=stopHandoff?'hold':action==='doors'&&p.doors<.5?'hold':'ok';
      const widthState=stopHandoff?'blocked':(leftMm>0&&rightMm>0&&leftMm+rightMm<150)?'narrow':'ok';
      const speedMps=reading.waiting||stopHandoff?0:isVehicle?3.2:['ladder','elevator'].includes(action)?1.0:.45;
      const nearestMm=near?Math.round(near.x*1000):(frontMm>0?frontMm:null);
      let summaryKo,summaryEn;
      if(reading.waiting&&reading.event){
        const ev=reading.event;
        const zoneKo=ev.zone==='walkway'?'단지 보행로':'층 복도';
        const zoneEn=ev.zone==='walkway'?'complex walkway':'corridor';
        const who=ev.nameKo?`${ev.nameKo}(${ev.id})`:(ev.id==='H01'?'보행자(H01)':'반려견(D02)');
        const whoEn=ev.nameEn?`${ev.nameEn} (${ev.id})`:(ev.id==='H01'?'pedestrian (H01)':'dog (D02)');
        const hMm=near?.heightMm??(evCat==='dog'?85:evCat==='bird'?185:evCat==='human'?1220:440);
        summaryKo=clock<ev.clear
          ?`${zoneKo} · 높이 ${hMm} mm 보조 감지면에서 ${who}가 통과 영역(${Math.round((near?.x??.35)*1000)} mm)에 들어와 제동 대기 중입니다.`
          :`${zoneKo} · ${who} 이탈 후 0.6초 안전 여유를 재확인한 뒤 주행을 재개합니다.`;
        summaryEn=clock<ev.clear
          ?`${zoneEn}: Guard plane at ${hMm} mm detects ${whoEn} inside the travel envelope (${Math.round((near?.x??.35)*1000)} mm); braking.`
          :`${zoneEn}: Rechecking 0.6 s clearance buffer after ${whoEn} exits before resuming.`;
      }else if(stopHandoff){
        summaryKo='기준 경로가 단절되거나 간섭이 확인돼 현재 안전 자세에서 정지·별도 인계합니다.';
        summaryEn='Reference path blocked or discontinuous; holding safe pose for separate handoff.';
      }else if(rigActions.has(action)){
        const {row}=riggingState(time);
        const done=['bar','left','right'].filter(key=>row['pin_'+key]>.031).length;
        summaryKo=`H1이 v1.2.18 기록의 순서와 시간으로 체결합니다. 잠금핀 ${done}/3개, 웨빙 장력 왼쪽 ${row.T_left.toFixed(0)} N · 오른쪽 ${row.T_right.toFixed(0)} N. 세 핀이 모두 잠기기 전에는 들어올리지 않습니다.`;
        summaryEn=`H1 fastens in the order and timing of the v1.2.18 record. Locking pins ${done}/3, webbing ${row.T_left.toFixed(0)} N left and ${row.T_right.toFixed(0)} N right. Lifting waits for all three pins.`;
      }else if(action==='helperUnrig'){
        summaryKo='침대가 바닥에 놓인 뒤 전동 너트가 웨빙을 풀고 잠금핀을 뺍니다. 순서와 시간은 v1.2.18 기록입니다.';
        summaryEn='With the bed on the floor, the nuts pay out the webbing and the pins withdraw, as recorded in v1.2.18.';
      }else if(isOriginStaging(time,action)){
        summaryKo='화물의 이송을 재생하는 동안 H1은 하부 판 옆 지면에 대기합니다.';
        summaryEn='H1 waits on the apron beside the lift plate during the illustrated cargo transfer.';
      }else if(isLiftAction(action)){
        summaryKo='모형에서 H1이 빈 승강기로 먼저 이동합니다. 크래들은 별도로 이동하거나 인계합니다.';
        summaryEn='In the model H1 goes first in the empty car. The cradle travels separately or uses a handoff.';
      }else if(isVehicle){
        summaryKo=`단지 ${p.inbound>0?'진입':'출차'} 중 · 전방 ${frontMm>0?(frontMm/1000).toFixed(2)+' m':'개방'} 및 문주 여유를 감시하며 주행합니다.`;
        summaryEn=`${p.inbound>0?'Entering':'Leaving'} complex; monitoring gate clearance (${frontMm>0?(frontMm/1000).toFixed(2)+' m ahead':'clear'}).`;
      }else{
        const err=reading.error!=null?reading.error.toFixed(1)+' mm':'—';
        summaryKo=`전방 155 mm LiDAR 및 6단 보조 감지면이 이상 없음을 확인하고 추종 오차 ${err}로 주행 중입니다.`;
        summaryEn=`Front 155 mm LiDAR & 6-layer guard planes clear; closed-loop tracking error ${err}.`;
      }
      return {
        scan:{front:frontRes.hits,sides:[leftMm,rightMm],guard:guardRes.map(g=>g.hits)},
        near,timeline:decisionTimeline,
        actuators:buildActuators(mode,action,isVehicle,reading.waiting,stopHandoff,speedMps,reading.error,reading.angle,guardState,widthState,p),
        decision:{
          mode,action,stageKey:reading.key,activeSource,speedMps,
          errorMm:reading.error,angleDeg:reading.angle,
          frontMm:frontMm>0?frontMm:null,leftMm:leftMm>0?leftMm:null,rightMm:rightMm>0?rightMm:null,
          nearestMm,nearestHeightMm:near?.heightMm??null,nearestActor:near?.actor??null,
          interlocks:{guard:guardState,freshness:'ok',permit:permitState,width:widthState},
          summaryKo,summaryEn,
        },
      };
    }
    function siteBlocked(rec){return !rec.info.passed}
    function siteInboundBlocked(r){return r.track.exterior}
    function draw(clock) {
      onboard=null;
      const time=drive?drive.sample(clock).time:clock;
      crossings.forEach((actor,i)=>actor.draw(clock-drive.events[i].start));
      const t=time-originEnd;
      const p=path.at(t);
      const r=t-road.time,end=r-road.seconds;
      const left=r<road.seconds/2;
      const distance=left?-r:end;
      const opacity=distance>=-1.38?smooth(clamp((4.5-distance)/1.35)):0;
      relief(left?0:1,(left?4.5+r:1.38+end)/5.88,opacity);
      if(opacity===1||(r>=1.35&&end<=-1.35)){helper.setPose({visible:false});return;}
      showLoad(p.showLoad);
      from(p.source);
      to(p.destination);
      update(p);
      sampleBed(bodies,time,p);
      const rig=riggingState(time);
      kit.update(rig.row);
      helper.setPose(opacity>.06?{visible:false}:helperAt(time).pose);
      if(opacity===0&&p.action!=='road'){
        if(p.outbound>0||p.inbound>0){
          onboard={x:p.bay,y:p.truck,z:p.grade+1.85,
            yaw:p.heading*Math.PI/2+Math.PI,along:spec.length*.52,across:1.15};
        }else{
          const pos=bodies[1].position;
          const dt=.08,t1=clamp(time+dt,0,duration);
          sampleBed(probeBodies,t1,path.at(t1-originEnd));
          const dx=probeBodies[1].position.x-pos.x,dy=probeBodies[1].position.y-pos.y;
          const yaw=Math.hypot(dx,dy)>.004?Math.atan2(dy,dx):lastYaw;
          lastYaw=yaw;
          onboard={x:pos.x,y:pos.y,z:pos.z+1.15,yaw,along:1.38,across:.84};
        }
      }
      const incoming=p.inbound>0,track=runs[Number(incoming)].track;
      const f=incoming?p.approach:p.departure;
      const weight=p.outbound+p.inbound;
      const pose=track.sample(f),pitch=weight*pose[4]*Math.PI/180,bank=weight*pose[5];
      // The bedroom's 8 m shadow map would crop even a single portal.
      const shot=rig.stage==='connect'?riggingShot(rigging,rig.clock,rigSide):releaseFrom-time<1.4?releaseShot(rigging.releaseLength,time-releaseFrom,rigSide):null;
      const shadow=view.sun.shadow.camera,edge=shot?lerp(4,1.7,shot.weight):lerp(4,23,weight);
      if(shadow.right!==edge) {
        Object.assign(shadow,{left:-edge,right:edge,bottom:-edge,top:edge});
        shadow.updateProjectionMatrix();
        view.sun.shadow.normalBias=.005+.026*weight;
      }
      view.camera.up.set(-Math.cos(pitch)*Math.sin(bank),-Math.sin(pitch),Math.cos(pitch)*Math.cos(bank));
      if(view.dataset.view==='module'&&(t<=0||time>=arrival)) {
        moduleCamera(view,bodies);
        return;
      }
      const portal=entranceShot(incoming?destination:origin,!incoming,track.pose(f).center);
      const aim=bodies[1].position.clone();
      if(p.helper?.focus>0&&p.helper.visible){
        aim.lerp(new T.Vector3(p.helper.x,p.helper.y,p.helper.z+.35),p.helper.focus);
      }
      if(p.action==='ladder') {
        const span=Math.sin(Math.PI*p.sled);
        aim.z-=span*2.45;
        aim.y-=span*1.4;
      }
      if(weight>0) {
        aim.x-=p.heading*portal.side*weight;
        aim.y+=p.heading*((incoming?-1:1)*portal.along+spec.length/2-(spec.cargo??spec.sill/2))*weight;
        aim.z+=portal.rise*weight;
      }
      const narrow=clamp((1.78-view.clientWidth/view.clientHeight)/.78);
      const frame=portal.range*(1+narrow*(portal.range===26?.78:.37));
      const angle=lerp(p.angle,portal.angle+(p.heading<0?Math.PI:0),weight),range=lerp(p.range,frame,weight),offset=lerp(p.elevation,portal.offset,weight);
      if(shot)drawShot(view,roomFrame(view,aim,angle,range,offset),bodies[15],rigSide,shot);
      else camera(view,aim,angle,range,offset);
    }
    return {info:{capture,sense,rigging:clock=>{
      const state=riggingState(drive?drive.sample(clock).time:clock);
      return {stage:state.stage,phase:state.stage==='connect'?rigging.phase(state.clock):state.stage==='release'?rigging.releasePhase(Math.max(0,state.clock)):null,row:state.row,source:rigging.data.source};
    },helperAt:clock=>helperAt(drive?drive.sample(clock).time:clock),duration:drive?.duration??duration,chapters:drive?.chapters??chapters,source:chapters,drive,entryBlocked:entry.blocked,contours:runs.map(r=>r.info.step),truckId,ladderId,obstacleSeed:useRandomSeed?route.obstacleSeed:null,
      lift:lift?{car:lift.car,door:lift.door,cradleFits:liftShape.fits,grade:lift.grade,cradle:lifts.cradle}:null,
      route:arrivalRoute?{kind:arrivalRoute.source.kind,length:arrivalRoute.length_m,clearance:arrivalRoute.source.clearance_m??null,
        item:arrivalRoute.source.item??null,blocked:path.corridorBlocked,helperReached:guidePlan.reached}:null},draw};
  };
}
