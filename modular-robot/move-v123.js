import * as T from './three.module.min.js';
import {architecturalMaterial,equipmentMaterial,surface} from './surfaces.js';
import {camera,createRig,positionRig,recording,readRoom} from './journey-v121.js';
import {studioRig,groundWheels} from './studio-rig.js';
import {dressBed} from './bed-finish.js';
import {finishTruck,finishLadder} from './vehicle-finish.js';
import {bounds} from './journey-motion.js';
import {buildTruck,loadModel} from './truck-v122.js';

import {entranceModel,gateData,entranceTrack,entranceShot} from './entrance-v126.js';
import {truckDrive} from './truck-drive.js';
import {landingPlan,walkToLift,buildLobby} from './lobby-v129.js';
import {planBedroomEntry} from './bedroom-entry.js';
import {districtPass} from './district-v125.js';
import {aerialData,aerialModel} from './aerial-v126.js';
import {cameraRig} from './sight.js';
import {simulate,crossing,planRealisticObstacles} from './autonomy.js';
import {p0Index,loadP0} from './p0.js';
import {obstacleIndex,loadDriveObstacle} from './obstacles.js';
import {ladder,unpack} from './mechanics-v125.js';
import {createHelperH1} from './helper-h1.js?v=1213ik';
import {helperObstruction,helperTrack} from './helper-clearance.js?v=1214a';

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
const defaultTruck='03_mighty_24_high';
const sensorHeights=[.035,.085,.186,.44,1.22,1.76];
const makeFan=(n,deg)=>Array.from({length:n},(_,i)=>{
  const a=deg*(2*i/(n-1)-1)*Math.PI/180;
  return [Math.abs(Math.cos(a))<1e-9?0:Math.cos(a),Math.sin(a)];
});
const frontRays=makeFan(609,76),guardRays=makeFan(181,90);

function roomStaticBoxes(record){
  const [ox,oy,oz]=record.offset,rows=record.location.walls.concat(record.location.doors);
  const out=[];
  for(const row of rows){
    const b=bounds(row);
    if(b.z1<=.005||b.z0>=2.6)continue;
    out.push({min:{x:b.x0+ox,y:b.y0+oy,z:b.z0+oz},max:{x:b.x1+ox,y:b.y1+oy,z:b.z1+oz},actor:null,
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
const landingDoorX=(side,h,p)=>liftX+side*(.325+(p.cabin===h?p.doors*.65:0));
const isLiftAction=action=>['waitLift','board','doors','elevator','exit'].includes(action);

function solidAt(x,y,z,hx,hy,hz,reason){
  return {min:{x:x-hx,y:y-hy,z:z-hz},max:{x:x+hx,y:y+hy,z:z+hz},reason};
}

function liftSolids(p){
  return [-1,1].flatMap(side=>[0,upper].flatMap(h=>[
    solidAt(landingDoorX(side,h,p),landingDoorY,h+1.075,.325,.03,1.075,'door'),
    solidAt(liftX+side*.93,landingDoorY,h+1.24,.28,.07,1.24,'structure'),
  ]));
}

export function roomRecord(frames,room,info,index) {
  const trace=new Float32Array(frames);
  const [x,y,z]=stations[index];
  return recording(trace,room,info,[x-trace.at(-105),y-trace.at(-104),z]);
}

// A single seekable clock drives the bed, wheels, door leaves, platforms,
// truck, camera and map. Source recordings and planned segments are labeled separately.
export function transfer(start,finish,access=[9,9],spec=fleet[defaultTruck],station,destination) {
  const {deck,sill,cargo}=spec;
  const berth=station?.y??-7.3;
  const plan=landingPlan(destination,liftX,liftY);
  const {bay:[bx,by],heading,grade}=plan;
  const startY=berth-sill-2.389239,endY=by-heading*(sill+2.389239);
  const loadX=station?.loadX??xBay;
  const lowered=station?.bottom.z??deck;
  let pose={...start,source:1,destination:0,angle:-.75,range:6.6,elevation:0,
    outbound:0,inbound:0,departure:0,approach:0,table:0,sled:0,truck:startY,bay:loadX,showLoad:1,lower:lowered,rear:cargo?1:0,bridge:0,platform:deck,cabin:0,doors:0,portal:0,heading:1,grade:0};
  let time=0;
  const segments=[];
  function go(action,seconds,delta) {
    const next={...pose,...delta};
    segments.push({action,time,seconds,from:pose,to:next});
    time+=seconds;
    pose=next;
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
  walkToLift(go,plan);
  // Keep the upper end clamp in front of the rear handrail throughout
  // the turn. The diagonal pose also leaves room for the landing doors.
  go('board',3.3,{y:liftY-.165,range:6.7});
  go('board',1.4,{x:liftX+.06,y:liftY-.075,yaw:60,angle:-1.57});
  go('doors',1.2,{doors:0,portal:0,range:10.3,elevation:-.33});
  go('elevator',4.2,{cabin:upper,z:upper,angle:-.65});
  go('doors',1.2,{doors:1,range:7.3,elevation:0});
  go('exit',1.4,{x:liftX,y:liftY-.165,yaw:90,angle:-1.57});
  go('exit',3.3,{y:apron,angle:-2.35});
  go('turn',2.1,{yaw:0,doors:0,angle:-1.95});
  go('corridor',9.5,{x:liftX-16,angle:-.92,range:8.5});
  go('align',2.8,{...finish,range:7.6});
  go('receive',1.65,{destination:1,range:6.6,angle:-.75});
  function at(t) {
    const s=segments.find(v=>v.time+v.seconds>t)??segments.at(-1);
    const f=smooth(clamp((t-s.time)/s.seconds));
    const result={action:s.action};
    for (const key in s.from) result[key]=s.from[key]===s.to[key]?s.from[key]:lerp(s.from[key],s.to[key],f);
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
    return result;
  }
  return {duration:time,segments,at};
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
  group.name='move-equipment';
  view.scene.add(group);
  group.position.fromArray(record.offset);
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
  const [index,district,buffer,paths]=await Promise.all([
    read('v124/'+id+'-routes.json',signal),aerialData(read,id,signal),
    aerialData(read,id,signal,'gate'),wheelData,
  ]);
  const trial=index.trials.find(t=>t.approach==='inbound'&&t.truck===truckId);
  const entrance=gateData(buffer,id);
  const wheels=paths.wheels[truckId];
  const track=entranceTrack(entrance,fleet[truckId],outgoing,trial.status!=='clear',wheels[0].center[0]);
  const info={step:['bangbae_grand_xi','hannam'].includes(id)?5:2};
  return {track,entrance,district,info,wheels};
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

function equipment(view,data,runs,station,spec,source,target,destination) {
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
  const ladderTray=block(sled,[2.8,2.84,.08],[0,0,-.04],steel);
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
  const leaves=[];
  for (const side of [-1,1]) {
    block(cabin,[.08,2.22,2.28],[side*1.04,0,1.14],trim);
    block(cabin,[.07,2.26,.12],[side*1.04,0,2.33],'lift-trim');
    for (const h of [0,upper]) {
      block(front,[.56,.14,2.48],[liftX+side*.93,liftY-1.32,h+1.24],'lift-trim');
      const leaf=block(front,[.65,.06,2.15],[liftX,liftY-1.32,h+1.075],'#879eaa');
      leaves.push({side,h,leaf});
    }
    block(group,[.11,2.72,5.95],[liftX+side*1.26,liftY,2.975],'lift-trim');
  }
  block(cabin,[2.16,2.28,.12],[0,0,-.06],'landing');
  block(cabin,[2,.08,2.28],[0,1.14,1.14],trim);
  block(cabin,[1.88,.065,.08],[0,1.05,1],'lift-trim');
  for (const h of [0,upper]) {
    block(front,[2.42,.16,.33],[liftX,liftY-1.32,h+2.315],trim);
    block(group,[2.05,.29,.04],[liftX,liftY-1.245,h-.02],'lift-trim');
  }
  block(hall,[22.6,4.4,.18],[liftX-9.55,apron+.03,upper-.09],'landing');
  block(hall,[19.5,.16,2.6],[liftX-11.1,apron+2.2,upper+1.3],wall);
  block(hall,[22.6,.14,.22],[liftX-9.55,apron-2.1,upper+.11],trim);
  for (const gap of [-4,-13]) {
    block(hall,[.16,1.47,2.4],[liftX+gap,apron+1.42,upper+1.2],wall);
    block(hall,[.16,1.41,.23],[liftX+gap,apron-1.39,upper+.115],trim);
    block(hall,[.17,1.39,.21],[liftX+gap,apron,upper+2.32],trim);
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
  const slide=buildLobby(view,unit,block,colors,plan);
  const show=fade(group),floorCut=fade(hall),doorCut=fade(front);
  return p=>{
    const opacity=clamp(1-p.source-p.destination-p.outbound-p.inbound);
    show(opacity);
    truck.visible=p.source+p.destination<1;
    truck.position.set(p.bay,p.truck,p.grade);
    truck.rotation.z=p.heading*Math.PI/2;
    rear(p.rear);
    drive(p);
    outgoing(p.outbound,p.departure,truck);
    incoming(p.inbound,p.approach,truck);
    if (!group.visible) return;
    const landing=smooth(clamp((p.cabin-upper+.6)/.6));
    floorCut(opacity*landing);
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
      leaf.position.x=landingDoorX(side,h,p);
    }
  };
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
  const wheelData=read('v125/departures.json',signal);
  const useRandomSeed=Boolean(route&&route.obstacleSeed!=null&&Number.isFinite(route.obstacleSeed));
  const [fixedActors,meta,studio,truck,boom,runs,...files]=await Promise.all([
    route&&!useRandomSeed?p0Index(signal).then(index=>Promise.all(['H01','D02'].map(id=>loadP0(index,id,signal)))):[],
    read('v125/replay.json',signal),unpack('studio-rig',signal),loadModel(truckId,signal,'v124'),
    unpack('ladder-'+ladderId,signal),
    Promise.all([origin,destination].map((id,i)=>approach(read,signal,id,truckId,i===0,wheelData))),
    ...[origin,destination].map(id=>Promise.all([read('v125/'+id+'.bin',signal,true),readRoom(read,signal,'v125/',id)])),
  ]);
  signal.throwIfAborted();
  const spec=fleet[truckId],station=ladderStation(boom);
  const [first,last]=files.map(([frames,location],i)=>roomRecord(frames,location,meta.cases[i?destination:origin],i));
  const seconds=runs.map(({track})=>clamp(track.length/3.2,7,13));
  const entry=planBedroomEntry(last,files[1][0]);
  const path=transfer(first.endpoint,last.endpoint,seconds,spec,station,destination);
  const road=path.segments.find(s=>s.action==='road');
  const originData=new Float32Array(files[0][0]);
  const stride=108;
  let lastStage0Time=18.0;
  for(let i=0;i+stride<=originData.length;i+=stride){
    if(Math.round(originData[i+1])===0)lastStage0Time=originData[i];
  }
  const liftEnd=clamp(lastStage0Time/5,0.5,Math.max(0.5,first.duration-0.5));
  const approachDuration=2.6;
  const rigDuration=5.4;
  const prepDuration=approachDuration+rigDuration;
  const originEnd=prepDuration+first.duration;
  const arrival=originEnd+path.duration;
  const duration=arrival+entry.duration;
  const unrigStartAbs=entry.unrigStart===null?Infinity:arrival+entry.unrigStart;
  const releaseStartAbs=entry.releaseStart===null?Infinity:arrival+entry.releaseStart;
  const originChapters=[
    {action:'pickupApproach',time:0},
    {action:'helperRigging',time:approachDuration},
    {action:'floorLift',time:prepDuration},
    {action:'bedroom',time:prepDuration+liftEnd},
  ];
  const chapters=[
    ...originChapters,
    ...path.segments.map(({action,time})=>({action,time:originEnd+time})),
    ...entry.chapters.map(({action,time})=>({action,time:arrival+time})),
  ];
  const firstBoxes=roomStaticBoxes(first),lastBoxes=roomStaticBoxes(last);
  const scratch=Array.from({length:16},()=>new T.Group());
  const approachAxis=new T.Vector3(0,1,0),approachQuat=new T.Quaternion(),podFwd=new T.Vector3(),splitAxisX=new T.Vector3();
  const isWheel=i=>i>2&&i<14&&i%3!==2;
  const roomWallsOnly=(boxes,floorZ=0)=>boxes.filter(b=>{
    const z0=b.min.z-floorZ,z1=b.max.z-floorZ;
    if(z1<0.08||z0>1.45)return false;
    if((z1-z0)<0.06&&(b.max.x-b.min.x)>2.0)return false;
    return true;
  });
  function computeSplitClearance(sampleFn,sampleAt,boxes,floorZ=0){
    sampleFn(scratch,sampleAt);
    const frame=scratch[1];
    const cx=frame.position.x,cy=frame.position.y;
    splitAxisX.set(1,0,0).applyQuaternion(frame.quaternion).setZ(0);
    if(splitAxisX.lengthSq()<1e-6)splitAxisX.set(1,0,0);
    else splitAxisX.normalize();
    const ux=splitAxisX.x,uy=splitAxisX.y,vx=-uy,vy=ux;
    const walls=roomWallsOnly(boxes,floorZ);
    const sweepEnd=sign=>{
      let maxClear=0;
      for(let step=1;step<=28;step++){
        const d=step*0.02;
        let blocked=false;
        for(const lxOff of [0.0,-0.15,-0.30]){
          for(const ly of [-0.23,0.0,0.23]){
            const lx=sign*(1.136+d+lxOff);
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
    return [sweepEnd(-1),sweepEnd(1)];
  }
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
  const originSplit=computeSplitClearance((b,at)=>first.sample(b,at),0,firstBoxes,first.offset[2]);
  const destClearanceAt=entry.unrigStart??entry.duration;
  const destSplit=computeSplitClearance((b,at)=>entry.sample(b,at),destClearanceAt,lastBoxes,last.offset[2]);
  const originHelper=computeHelperSide((b,at)=>first.sample(b,at),0,firstBoxes,first.offset[2]);
  const destHelper=computeHelperSide((b,at)=>entry.sample(b,at),destClearanceAt,lastBoxes,last.offset[2]);
  function indexRigSplitParts(bodies){
    const leftFrame=[],rightFrame=[],leftCradle=[],rightCradle=[];
    let tie=null;
    for(const mesh of bodies[1].children){
      if(mesh.name==='tie')tie={mesh,baseScaleX:mesh.scale.x||1};
      else if(mesh.position.x<-0.5)leftFrame.push({mesh,baseX:mesh.position.x,baseZ:mesh.position.z});
      else if(mesh.position.x>0.5)rightFrame.push({mesh,baseX:mesh.position.x,baseZ:mesh.position.z});
    }
    for(const mesh of bodies[14].children){
      if(mesh.position.x<-0.5)leftCradle.push({mesh,baseX:mesh.position.x,baseZ:mesh.position.z});
      else if(mesh.position.x>0.5)rightCradle.push({mesh,baseX:mesh.position.x,baseZ:mesh.position.z});
    }
    const makeStrap=idx=>{
      let top=null,clampMesh=null;
      const edges=[];
      for(const mesh of bodies[15].children){
        if(mesh.name===`clamp${idx}`)clampMesh=mesh;
        else if(mesh.name===`webbing_top${idx}`){
          top={mesh,basePosY:mesh.position.y,baseScaleY:mesh.scale.y||1};
        }else if(mesh.name&&mesh.name.startsWith(`webbing_edge${idx}_`)){
          edges.push({mesh,basePosZ:mesh.position.z,baseScaleZ:mesh.scale.z||1});
        }
      }
      return {top,edges,clampMesh};
    };
    return {
      leftFrame,rightFrame,leftCradle,rightCradle,tie,
      strap0:makeStrap(0),strap1:makeStrap(1),
    };
  }
  function applyStrapState(strap,frac,helperSign){
    const f=clamp(frac,0,1);
    if(strap.top){
      const vis=f>0.01;
      strap.top.mesh.visible=vis;
      if(vis){
        const sy=clamp(f/0.72,0.05,1);
        strap.top.mesh.scale.y=strap.top.baseScaleY*sy;
        strap.top.mesh.position.y=strap.top.basePosY+helperSign*0.781*(1-sy);
      }
    }
    for(const edge of strap.edges){
      const vis=f>0.45;
      edge.mesh.visible=vis;
      if(vis){
        const sz=clamp((f-0.45)/0.40,0.05,1);
        edge.mesh.scale.z=edge.baseScaleZ*sz;
        edge.mesh.position.z=edge.basePosZ+0.155*(1-sz);
      }
    }
    if(strap.clampMesh)strap.clampMesh.visible=f>0.80;
  }
  function applyRigSplit(bodies,parts,d0,d1,cradleDrop,tieFrac,strap0Frac,strap1Frac,helperSign=1){
    splitAxisX.set(1,0,0).applyQuaternion(bodies[1].quaternion).setZ(0);
    if(splitAxisX.lengthSq()<1e-6)splitAxisX.set(1,0,0);
    else splitAxisX.normalize();
    if(d0>0){
      for(let i=2;i<=7;i++){
        bodies[i].position.x-=splitAxisX.x*d0;
        bodies[i].position.y-=splitAxisX.y*d0;
        if(isWheel(i)){
          const pod=bodies[i-(i%3+1)];
          podFwd.set(1,0,0).applyQuaternion(pod.quaternion);
          const dot=-splitAxisX.x*podFwd.x-splitAxisX.y*podFwd.y;
          const sign=Math.abs(dot)>1e-4?Math.sign(dot):1;
          bodies[i].quaternion.multiply(approachQuat.setFromAxisAngle(approachAxis,sign*d0/0.05));
        }
      }
    }
    if(d1>0){
      for(let i=8;i<=13;i++){
        bodies[i].position.x+=splitAxisX.x*d1;
        bodies[i].position.y+=splitAxisX.y*d1;
        if(isWheel(i)){
          const pod=bodies[i-(i%3+1)];
          podFwd.set(1,0,0).applyQuaternion(pod.quaternion);
          const dot=splitAxisX.x*podFwd.x+splitAxisX.y*podFwd.y;
          const sign=Math.abs(dot)>1e-4?Math.sign(dot):1;
          bodies[i].quaternion.multiply(approachQuat.setFromAxisAngle(approachAxis,sign*d1/0.05));
        }
      }
    }
    if(parts){
      for(const item of parts.leftFrame)item.mesh.position.x=item.baseX-d0;
      for(const item of parts.rightFrame)item.mesh.position.x=item.baseX+d1;
      for(const item of parts.leftCradle){
        item.mesh.position.x=item.baseX-d0;
        item.mesh.position.z=item.baseZ-cradleDrop;
      }
      for(const item of parts.rightCradle){
        item.mesh.position.x=item.baseX+d1;
        item.mesh.position.z=item.baseZ-cradleDrop;
      }
      if(parts.tie){
        parts.tie.mesh.visible=tieFrac>0.01;
        if(parts.tie.mesh.visible){
          parts.tie.mesh.scale.x=parts.tie.baseScaleX*clamp(tieFrac,0.05,1);
        }
      }
      applyStrapState(parts.strap0,strap0Frac,helperSign);
      applyStrapState(parts.strap1,strap1Frac,helperSign);
    }
  }

  let actors=fixedActors;
  let crossings=actors.map(actor=>crossing(actor,{x:liftX,y:apron,z:upper}));
  if(useRandomSeed){
    const candidateSegments=[];
    path.segments.forEach((seg,segIdx)=>{
      if(seg.action!=='corridor'&&seg.action!=='walkway')return;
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
    const specs=planRealisticObstacles(route.obstacleSeed,candidateSegments);
    const neededSets=new Set(specs.map(sp=>sp.dataset||'p0'));
    const [p0Idx,p1Idx,p2Idx]=await Promise.all([
      neededSets.has('p0')?p0Index(signal):null,
      neededSets.has('p1')?obstacleIndex('p1',signal):null,
      neededSets.has('p2')?obstacleIndex('p2',signal):null,
    ]);
    const loadedActors=await Promise.all(specs.map(sp=>{
      const ds=sp.dataset||'p0';
      if(ds==='p1')return loadDriveObstacle('p1',sp.id,signal,p1Idx);
      if(ds==='p2')return loadDriveObstacle('p2',sp.id,signal,p2Idx);
      return loadP0(p0Idx,sp.id,signal);
    }));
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
  const helperProbe=Array.from({length:16},()=>new T.Group());
  const helperProbe2=Array.from({length:16},()=>new T.Group());
  const coastMove=(u,ramp=0.12)=>{
    const t=clamp(u);
    if(t<ramp)return t*t/(2*ramp*(1-ramp));
    if(t>1-ramp)return 1-(1-t)**2/(2*ramp*(1-ramp));
    return (t-ramp/2)/(1-ramp);
  };
  const lerpAngle=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;
  const bodyWorldPt=(body,lx,ly,lz)=>{
    const v=new T.Vector3(lx,ly,lz).applyQuaternion(body.quaternion).add(body.position);
    return {x:v.x,y:v.y,z:v.z};
  };
  const strapWorldTarget=(body,strapX,frac,sign)=>{
    if(frac<=0.45){
      const sy=clamp(frac/0.72,0.05,1);
      return bodyWorldPt(body,strapX,sign*lerp(0.781,0.66,sy),0.285);
    }
    const sz=clamp((frac-0.45)/0.40,0.05,1);
    return bodyWorldPt(body,strapX,sign*0.781,lerp(0.277,0.06,sz));
  };
  function rigState(r){
    const tieFrac=smooth(clamp((r-0.04)/0.16));
    const cradleDrop=(1-smooth(clamp((r-0.06)/0.16)))*0.03;
    const strap0Frac=smooth(clamp((r-0.42)/0.12));
    const strap1Frac=smooth(clamp((r-0.86)/0.11));
    return {tieFrac,cradleDrop,strap0Frac,strap1Frac};
  }
  function unrigState(r){
    const strap1Frac=1-smooth(clamp((r-0.04)/0.13));
    const strap0Frac=1-smooth(clamp((r-0.52)/0.12));
    const tieFrac=1-smooth(clamp((r-0.85)/0.12));
    const cradleDrop=smooth(clamp((r-0.90)/0.10))*0.03;
    return {tieFrac,cradleDrop,strap0Frac,strap1Frac};
  }
  function sampleBed(bodies,time,p,parts=null){
    if(time<approachDuration){
      first.sample(bodies,0);
      const u=clamp(time/approachDuration);
      const factor=1-smooth(u);
      applyRigSplit(bodies,parts,factor*originSplit[0],factor*originSplit[1],0.03,0,0,0,originHelper.sign);
    }else if(time<prepDuration){
      first.sample(bodies,0);
      const r=clamp((time-approachDuration)/rigDuration);
      const {tieFrac,cradleDrop,strap0Frac,strap1Frac}=rigState(r);
      applyRigSplit(bodies,parts,0,0,cradleDrop,tieFrac,strap0Frac,strap1Frac,originHelper.sign);
    }else if(time<unrigStartAbs){
      if(time<=originEnd)first.sample(bodies,time-prepDuration);
      else if(time>=arrival)entry.sample(bodies,time-arrival);
      else positionRig(bodies,first,last,p,(time-originEnd)/path.duration);
      applyRigSplit(bodies,parts,0,0,0,1,1,1,1);
    }else if(time<releaseStartAbs){
      entry.sample(bodies,time-arrival);
      const r=clamp((time-unrigStartAbs)/entry.unrigDuration);
      const {tieFrac,cradleDrop,strap0Frac,strap1Frac}=unrigState(r);
      applyRigSplit(bodies,parts,0,0,cradleDrop,tieFrac,strap0Frac,strap1Frac,destHelper.sign);
    }else{
      entry.sample(bodies,time-arrival);
      const s=smooth(clamp((time-releaseStartAbs)/entry.releaseDuration));
      applyRigSplit(bodies,parts,s*destSplit[0],s*destSplit[1],0.03,0,0,0,destHelper.sign);
    }
  }
  const bedPt=(info,lx,ly,zOff=0)=>({
    x:info.cx+lx*info.ux+ly*info.vx,
    y:info.cy+lx*info.uy+ly*info.vy,
    z:info.cz+zOff,
  });
  const startLift=originEnd+path.segments.find(s=>s.action==='board').time;
  const waitLift=path.segments.find(s=>s.action==='waitLift');
  const liftStart=waitLift?originEnd+waitLift.time:startLift;
  const liftExit=path.segments.findLast(s=>s.action==='exit');
  const liftEndTime=originEnd+liftExit.time+liftExit.seconds;
  const destPlan=landingPlan(destination,liftX,liftY);
  const [destBx,destBy]=destPlan.bay;
  const destHeading=destPlan.heading||1;
  const walkwaySeg=path.segments.find(s=>s.action==='walkway');
  const walkwayStartAbs=walkwaySeg?originEnd+walkwaySeg.time:liftStart;
  sampleBed(helperProbe,Math.min(liftStart-0.01,walkwayStartAbs+1.5),path.at(Math.min(liftStart-0.01,walkwayStartAbs+1.5)-originEnd));
  const initWdx=helperProbe[1].position.x-destBx,initWdy=helperProbe[1].position.y-destBy;
  const initWlen=Math.hypot(initWdx,initWdy)||1;
  const initWalkUx=initWlen>0.05?initWdx/initWlen:0;
  const initWalkUy=initWlen>0.05?initWdy/initWlen:destHeading;
  const initWalkYaw=Math.atan2(initWalkUy,initWalkUx);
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
  const destStepOutCap=Math.max(0,Math.min(0.14,destHelper.bestClear-(Math.abs(destHelper.ly)-0.78)-0.06));
  const destReleaseCap=Math.max(0.02,Math.min(0.22,destHelper.bestClear-(Math.abs(destHelper.ly)-0.78)-0.06));
  function helperPose(time,p,bodies){
    const scanAngle=time*2.2;
    const faceBedOrigin=originHelper.yaw-originHelper.sign*Math.PI/2;
    const faceBedDest=destHelper.yaw-destHelper.sign*Math.PI/2;
    if(time<approachDuration){
      const u=coastMove(clamp(time/approachDuration),0.15);
      const lx=lerp(0.72,0,u);
      const pos=bedPt(originHelper,lx,originHelper.ly);
      return {...pos,yaw:faceBedOrigin,slideZ:0.65,reach:0,gripOpen:0.9,wheelAngle:lx/0.05,scanAngle,visible:true};
    }
    if(time<prepDuration){
      const r=clamp((time-approachDuration)/rigDuration);
      const {tieFrac,strap0Frac,strap1Frac}=rigState(r);
      if(r<0.24){
        const pos=bedPt(originHelper,0,originHelper.ly);
        const blend=r<0.05?smooth(r/0.05):r<0.19?1:1-smooth((r-0.19)/0.05);
        const target=bodyWorldPt(bodies[15],lerp(-0.14,0.14,tieFrac),originHelper.sign*0.765,0.0);
        return {...pos,yaw:faceBedOrigin,slideZ:0.30,reach:0,gripOpen:lerp(0.85,0.15,blend),wheelAngle:0,scanAngle,target,targetBlend:blend,rigging:true,visible:true};
      }
      if(r<0.40){
        const u=coastMove((r-0.24)/0.16,0.15);
        const lx=lerp(0,-0.68,u);
        const pos=bedPt(originHelper,lx,originHelper.ly);
        return {...pos,yaw:faceBedOrigin,slideZ:lerp(0.30,0.58,u),reach:0,gripOpen:0.85,wheelAngle:lx/0.05,scanAngle,target:null,targetBlend:0,rigging:false,visible:true};
      }
      if(r<0.56){
        const pos=bedPt(originHelper,-0.68,originHelper.ly);
        const blend=r<0.43?smooth((r-0.40)/0.03):r<0.53?1:1-smooth((r-0.53)/0.03);
        const target=strapWorldTarget(bodies[15],-0.68,strap0Frac,originHelper.sign);
        return {...pos,yaw:faceBedOrigin,slideZ:0.58,reach:0,gripOpen:lerp(0.85,0.20,blend),wheelAngle:-0.68/0.05,scanAngle,target,targetBlend:blend,rigging:true,visible:true};
      }
      if(r<0.84){
        const u=coastMove((r-0.56)/0.28,0.12);
        const lx=lerp(-0.68,0.68,u);
        const pos=bedPt(originHelper,lx,originHelper.ly);
        return {...pos,yaw:faceBedOrigin,slideZ:0.58,reach:0,gripOpen:0.85,wheelAngle:lx/0.05,scanAngle,target:null,targetBlend:0,rigging:false,visible:true};
      }
      const pos=bedPt(originHelper,0.68,originHelper.ly);
      const blend=r<0.87?smooth((r-0.84)/0.03):r<0.96?1:1-smooth((r-0.96)/0.04);
      const target=strapWorldTarget(bodies[15],0.68,strap1Frac,originHelper.sign);
      return {...pos,yaw:faceBedOrigin,slideZ:0.58,reach:0,gripOpen:lerp(0.85,0.20,blend),wheelAngle:0.68/0.05,scanAngle,target,targetBlend:blend,rigging:true,visible:true};
    }
    if(time<originEnd){
      const u=coastMove(clamp((time-prepDuration)/Math.min(liftEnd,1.2)),0.2);
      const stepOut=u*originStepOutCap;
      const pos=bedPt(originHelper,0.68,originHelper.ly+originHelper.sign*stepOut);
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
    if(time>=liftStart&&time<liftEndTime){
      // H1 waits outside the landing doors during the illustrated transfer.
      return {x:liftX+1.03,y:landingDoorY-.63,z:0,yaw:Math.PI/2,slideZ:.68,
        reach:0,gripOpen:.85,wheelAngle:0,scanAngle,visible:true,reason:'landing'};
    }
    if(time>=liftEndTime&&time<arrival)return {visible:false,reason:'landing'};
    if(time<originEnd+road.time){
      // The illustrated bridge carries the load along its centreline. Stage
      // H1 separately on the apron beside the lift and the loading lane.
      if(!isOriginStaging(time,p.action))return {visible:false};
      return {...originHold,slideZ:.68,reach:0,gripOpen:.85,wheelAngle:0,scanAngle,
        visible:true,reason:'origin-apron'};
    }
    const ax=destBx+initWalkUx*1.58,ay=destBy+initWalkUy*1.58;
    if(exteriorDestActions.has(p.action)||p.action==='separate'){
      return {x:ax,y:ay,z:destPlan.grade,yaw:initWalkYaw,slideZ:0.68,reach:0,gripOpen:0.85,wheelAngle:0,scanAngle,visible:true};
    }
    if(time>=walkwayStartAbs&&time<liftStart){
      const bx=bodies[1].position.x,by=bodies[1].position.y,bz=bodies[1].position.z;
      const tPrev=clamp(time-0.9,walkwayStartAbs,liftStart-0.01);
      const tNext=clamp(time+0.9,walkwayStartAbs,liftStart-0.01);
      sampleBed(helperProbe,tPrev,path.at(tPrev-originEnd));
      sampleBed(helperProbe2,tNext,path.at(tNext-originEnd));
      const dx=helperProbe2[1].position.x-helperProbe[1].position.x;
      const dy=helperProbe2[1].position.y-helperProbe[1].position.y;
      const pathYaw=Math.hypot(dx,dy)>0.02?Math.atan2(dy,dx):initWalkYaw;
      const ux=Math.cos(pathYaw),uy=Math.sin(pathYaw);
      const lx=bx+ux*1.58,ly=by+uy*1.58,lz=bz;
      const cx=liftX+1.03,cy=landingDoorY-.63,cz=0,cyaw=Math.PI/2;
      const wIn=smooth(clamp((time-walkwayStartAbs)/1.8));
      const wOut=smooth(clamp((time-(liftStart-2.8))/2.8));
      const mx=lerp(ax,lx,wIn),my=lerp(ay,ly,wIn),mz=lerp(destPlan.grade,lz,wIn),myaw=lerpAngle(initWalkYaw,pathYaw,wIn);
      return {
        x:lerp(mx,cx,wOut),y:lerp(my,cy,wOut),z:lerp(mz,cz,wOut),
        yaw:lerpAngle(myaw,cyaw,wOut),slideZ:0.68,reach:0,gripOpen:0.85,wheelAngle:time*7,scanAngle,visible:true,
      };
    }
    if(time<arrival)return {visible:false};
    if(time<unrigStartAbs){
      const pos=bedPt(destHelper,0.68,destHelper.ly+destHelper.sign*destStepOutCap);
      return {...pos,yaw:faceBedDest,slideZ:0.68,reach:0,gripOpen:0.85,wheelAngle:0,scanAngle,visible:true};
    }
    if(time<releaseStartAbs){
      const r=clamp((time-unrigStartAbs)/entry.unrigDuration);
      const {tieFrac,strap0Frac,strap1Frac}=unrigState(r);
      if(r<0.20){
        const stepIn=1-smooth(clamp(r/0.04));
        const pos=bedPt(destHelper,0.68,destHelper.ly+destHelper.sign*stepIn*destStepOutCap);
        const blend=r<0.05?smooth((r-0.02)/0.03):r<0.17?1:1-smooth((r-0.17)/0.03);
        const target=strapWorldTarget(bodies[15],0.68,strap1Frac,destHelper.sign);
        return {...pos,yaw:faceBedDest,slideZ:0.58,reach:0,gripOpen:lerp(0.85,0.20,blend),wheelAngle:stepIn*destStepOutCap/0.05,scanAngle,target,targetBlend:blend,rigging:true,visible:true};
      }
      if(r<0.49){
        const u=coastMove((r-0.20)/0.29,0.12);
        const lx=lerp(0.68,-0.68,u);
        const pos=bedPt(destHelper,lx,destHelper.ly);
        return {...pos,yaw:faceBedDest,slideZ:0.58,reach:0,gripOpen:0.85,wheelAngle:lx/0.05,scanAngle,target:null,targetBlend:0,rigging:false,visible:true};
      }
      if(r<0.67){
        const pos=bedPt(destHelper,-0.68,destHelper.ly);
        const blend=r<0.52?smooth((r-0.49)/0.03):r<0.64?1:1-smooth((r-0.64)/0.03);
        const target=strapWorldTarget(bodies[15],-0.68,strap0Frac,destHelper.sign);
        return {...pos,yaw:faceBedDest,slideZ:0.58,reach:0,gripOpen:lerp(0.85,0.20,blend),wheelAngle:-0.68/0.05,scanAngle,target,targetBlend:blend,rigging:true,visible:true};
      }
      if(r<0.82){
        const u=coastMove((r-0.67)/0.15,0.12);
        const lx=lerp(-0.68,0,u);
        const pos=bedPt(destHelper,lx,destHelper.ly);
        return {...pos,yaw:faceBedDest,slideZ:lerp(0.58,0.30,u),reach:0,gripOpen:0.85,wheelAngle:lx/0.05,scanAngle,target:null,targetBlend:0,rigging:false,visible:true};
      }
      const pos=bedPt(destHelper,0,destHelper.ly);
      const blend=r<0.85?smooth((r-0.82)/0.03):r<0.96?1:1-smooth((r-0.96)/0.04);
      const target=bodyWorldPt(bodies[15],lerp(-0.14,0.14,tieFrac),destHelper.sign*0.765,0.0);
      return {...pos,yaw:faceBedDest,slideZ:0.30,reach:0,gripOpen:lerp(0.85,0.15,blend),wheelAngle:0,scanAngle,target,targetBlend:blend,rigging:true,visible:true};
    }
    const v=coastMove(clamp((time-releaseStartAbs)/entry.releaseDuration),0.15);
    const backOff=v*destReleaseCap;
    const pos=bedPt(destHelper,0,destHelper.ly+destHelper.sign*backOff);
    return {...pos,yaw:faceBedDest,slideZ:lerp(0.30,0.68,v),reach:0,gripOpen:0.85,wheelAngle:backOff/0.05,scanAngle,visible:true};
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
    if(action==='helperRigging'||action==='helperUnrig'){
      const hp=helperPose(time,p,scratch);
      const b=hp.target&&hp.targetBlend?clamp(hp.targetBlend):0;
      const mx=b?lerp(hp.x,hp.target.x,b):hp.x;
      const my=b?lerp(hp.y,hp.target.y,b):hp.y;
      const mz=(b?lerp(hp.z,hp.target.z,b):hp.z)+((hp.slideZ??0.68)-0.68)*0.5;
      const progress=(action==='helperRigging'?(time-approachDuration):(time-unrigStartAbs))*0.02;
      return {position:new T.Vector3(mx,my,mz+progress),quaternion:new T.Quaternion().setFromAxisAngle(splitAxisX.set(0,0,1),hp.yaw)};
    }
    let bodyIdx=15;
    if(action==='pickupApproach')bodyIdx=originSplit[1]>=originSplit[0]?8:2;
    else if(action==='roomRelease')bodyIdx=destSplit[1]>=destSplit[0]?8:2;
    return {position:scratch[bodyIdx].position.clone(),quaternion:scratch[bodyIdx].quaternion.clone()};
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
    const splitParts=indexRigSplitParts(bodies);
    const helper=createHelperH1();
    view.scene.add(helper.root);
    const checkHelper=helperObstruction(createHelperH1());
    const clearanceBodies=Array.from({length:16},()=>new T.Group());
    const one=new T.Vector3(1,1,1);
    function oriented(box,body){
      return {...box,inverse:new T.Matrix4().compose(body.position,body.quaternion,one).invert()};
    }
    function clearanceSample(time){
      const p=path.at(time-originEnd);
      sampleBed(clearanceBodies,time,p);
      const pose=helperPose(time,p,clearanceBodies);
      const solids=time<originEnd?firstBoxes:time>=arrival?lastBoxes:isLiftAction(p.action)?liftSolids(p):[];
      if(!pose.visible||p.showLoad<=0)return {pose,solids,oriented:[]};
      const cargo=[oriented(solidAt(0,0,.016,1.046,.783,.256,'bed'),clearanceBodies[15])];
      for(const pod of [2,5,8,11]){
        cargo.push(oriented(solidAt(0,0,0,.17,.129,.06,'structure'),clearanceBodies[pod]));
      }
      return {pose,solids,oriented:cargo};
    }
    const safeHelper=helperTrack(clearanceSample,checkHelper);
    function helperAt(time){
      const segment=time<originEnd?['origin',0]:time>=arrival?['destination',arrival]:
        time>=liftStart&&time<liftEndTime?['landing',liftStart]:null;
      if(segment)return safeHelper(...segment,time);
      const frame=clearanceSample(time),reason=checkHelper(frame.pose,frame);
      return {reason:reason??frame.pose.reason,pose:reason?{...frame.pose,visible:false}:frame.pose};
    }
    view.scene.environmentRotation.x=Math.PI/2;
    view.scene.environmentIntensity=.85;
    const from=room(view,first,bodies),to=room(view,last,bodies),update=equipment(view,truck,runs,station,spec,
      first.location.surfaces.finishes,last.location.surfaces.finishes,destination);
    const relief=districtPass(view,runs,signal,aerialModel);
    const cargo=new T.Group();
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
      if(time<prepDuration)return 'helperRigging';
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
            active:['pickupApproach','helperRigging','floorLift','bedroom','handoff','receive','roomSettle','helperUnrig','roomRelease'].includes(action),
            state:stopHandoff?'HOLD_SEPARATE':action==='pickupApproach'?'WEDGE_APPROACH':action==='helperRigging'?'H1_FRAME_STRAP_RIG':action==='floorLift'?'COG_LIFT':action==='bedroom'?'LIFT_CARRY':action==='roomSettle'?'SOFT_TOUCHDOWN':action==='helperUnrig'?'H1_UNSTRAP_UNRIG':action==='roomRelease'?'EXTRACT_UNDOCK':action==='receive'?'LOWER_PLACE':'STANDBY',
            forceN:action==='floorLift'?680:action==='roomSettle'?520:(action==='roomRelease'||action==='helperRigging'||action==='helperUnrig')?0:['pickupApproach','bedroom','handoff','receive'].includes(action)?420:0,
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
        boxes=p.source>0?firstBoxes:p.destination>0?lastBoxes:worldBoxes();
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
      const stopHandoff=(action==='handoff'&&siteBlocked(first))||(action==='receive'&&entry.blocked)||['entryGap','levelGap','separate'].includes(action)||(action==='arrive'&&(destination==='apgujeong'||siteInboundBlocked(runs[1])));
      const evCat=reading.event?.category||(reading.event?.id?.startsWith('D')?'dog':reading.event?.id?.startsWith('W')?'cart':'human');
      const mode=reading.waiting?(evCat==='human'?'YIELD_PERSON':(evCat==='dog'||evCat==='bird')?'YIELD_ANIMAL':reading.event?'YIELD_VEHICLE':'VERIFY_CLEAR')
        :stopHandoff?'HANDOFF_HOLD'
        :isVehicle?(p.inbound>0?'GATE_APPROACH':'GATE_DEPARTURE')
        :action==='pickupApproach'?'FLOOR_PICKUP'
        :action==='helperRigging'?'HELPER_RIGGING'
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
      const activeSource=['helperRigging','helperUnrig','pickupApproach','roomRelease'].includes(action)?'illustration':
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
      }else if(action==='helperRigging'){
        summaryKo='연결 골조와 스트랩의 체결 순서를 보여 주는 예시입니다. 결속과 기립의 물리 기록은 연구 시험에서 확인할 수 있습니다.';
        summaryEn='Illustrated tie-bar and strap sequence. The research trials provide the physics replay of rigging and upright lift.';
      }else if(action==='helperUnrig'){
        summaryKo='바닥에 내려놓은 뒤 스트랩을 풀고 골조를 해체하는 순서의 예시입니다.';
        summaryEn='Illustrated strap release and frame removal after setting the bed down.';
      }else if(isOriginStaging(time,action)){
        summaryKo='화물의 이송을 재생하는 동안 H1은 하부 판 옆 지면에 대기합니다.';
        summaryEn='H1 waits on the apron beside the lift plate during the illustrated cargo transfer.';
      }else if(isLiftAction(action)){
        summaryKo='이 이사 경로 예시에서는 H1이 아래층 승강장에 대기합니다. 문과 침대 간섭을 시험한 기록은 v1.2.13-a에서 볼 수 있습니다.';
        summaryEn='H1 waits at the lower landing in this route illustration. See v1.2.13-a for the door closure, H1 autonomy, and bed carry trials.';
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
      sampleBed(bodies,time,p,splitParts);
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
      const shadow=view.sun.shadow.camera,edge=lerp(4,23,weight);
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
      const shot=entranceShot(incoming?destination:origin,!incoming,track.pose(f).center);
      const aim=bodies[1].position.clone();
      if(p.action==='ladder') {
        const span=Math.sin(Math.PI*p.sled);
        aim.z-=span*2.45;
        aim.y-=span*1.4;
      }
      if(weight>0) {
        aim.x-=p.heading*shot.side*weight;
        aim.y+=p.heading*((incoming?-1:1)*shot.along+spec.length/2-(spec.cargo??spec.sill/2))*weight;
        aim.z+=shot.rise*weight;
      }
      const narrow=clamp((1.78-view.clientWidth/view.clientHeight)/.78);
      const frame=shot.range*(1+narrow*(shot.range===26?.78:.37));
      camera(view,aim,lerp(p.angle,shot.angle+(p.heading<0?Math.PI:0),weight),lerp(p.range,frame,weight),lerp(p.elevation,shot.offset,weight));
    }
    return {info:{capture,sense,helperAt:clock=>helperAt(drive?drive.sample(clock).time:clock),duration:drive?.duration??duration,chapters:drive?.chapters??chapters,source:chapters,drive,entryBlocked:entry.blocked,contours:runs.map(r=>r.info.step),truckId,ladderId,obstacleSeed:useRandomSeed?route.obstacleSeed:null},draw};
  };
}
