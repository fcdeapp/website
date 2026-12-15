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
import {simulate,crossing} from './autonomy.js';
import {p0Index,loadP0} from './p0.js';
import {ladder,unpack} from './mechanics-v125.js';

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
// Local coordinates for the illustrative transfer, in metres. The bedroom
// geometry and all 15 bodies move together into this coordinate system.
const xBay=2.25, top=12.44;
const apron=-46+8.858239;
const liftX=-4.95, liftY=apron+3.62, upper=3.2;
const stations=[[3.04,4.754,12],[liftX-18.59,apron-.52,upper]];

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
  block(group,[14,28,.025],[xBay+2,-15,-.0175],'#8e9a9d');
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
  block(sled,[2.8,2.84,.08],[0,0,-.04],steel);
  const lift=unit();
  block(lift,[2.8,2.84,.14],[0,0,-.07],steel);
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
      leaf.position.x=liftX+side*(.325+(p.cabin===h?p.doors*.65:0));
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
  const [actors,meta,studio,truck,boom,runs,...files]=await Promise.all([
    route?p0Index(signal).then(index=>Promise.all(['H01','D02'].map(id=>loadP0(index,id,signal)))):[],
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
  const arrival=first.duration+path.duration;
  const duration=arrival+entry.duration;
  const chapters=[{action:'bedroom',time:0},...path.segments.map(({action,time})=>({action,time:first.duration+time})),
    ...entry.chapters.map(({action,time})=>({action,time:arrival+time}))];
  const crossings=actors.map(actor=>crossing(actor,{x:liftX,y:apron,z:upper}));
  const scratch=Array.from({length:16},()=>new T.Group());
  function sampleBed(bodies,time,p){
    if(time<=first.duration)first.sample(bodies,time);
    else if(time>=arrival)entry.sample(bodies,time-arrival);
    else positionRig(bodies,first,last,p,(time-first.duration)/path.duration);
  }
  function measure(time,action){
    const p=path.at(time-first.duration);
    if(action==='road'){
      const u=smooth(clamp((time-first.duration-road.time-1.35)/(road.seconds-2.7)));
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
  return view=>{
    for(const actor of crossings)view.scene.add(actor.root);
    const bodies=createRig(view,meta.parts,null,meta.names);
    studioRig(studio)(bodies,meta);
    dressBed(bodies[15],meta);
    view.scene.environmentRotation.x=Math.PI/2;
    view.scene.environmentIntensity=.85;
    const from=room(view,first,bodies),to=room(view,last,bodies),update=equipment(view,truck,runs,station,spec,
      first.location.surfaces.finishes,last.location.surfaces.finishes,destination);
    const relief=districtPass(view,runs,signal,aerialModel);
    const cargo=new T.Group();
    view.scene.add(cargo);
    cargo.add(...bodies.slice(1));
    const showLoad=fade(cargo);
    let onboard=null;
    const capture=view.renderer?cameraRig(view.renderer,view.scene,()=>onboard,signal):null;
    function draw(clock) {
      onboard=null;
      const time=drive?drive.sample(clock).time:clock;
      crossings.forEach((actor,i)=>actor.draw(clock-drive.events[i].start));
      const t=time-first.duration;
      const p=path.at(t);
      const r=t-road.time,end=r-road.seconds;
      const left=r<road.seconds/2;
      const distance=left?-r:end;
      const opacity=distance>=-1.38?smooth(clamp((4.5-distance)/1.35)):0;
      relief(left?0:1,(left?4.5+r:1.38+end)/5.88,opacity);
      if(opacity===1||(r>=1.35&&end<=-1.35))return;
      showLoad(p.showLoad);
      from(p.source);
      to(p.destination);
      update(p);
      sampleBed(bodies,time,p);
      if(p.showLoad===1&&!p.inbound&&!p.outbound&&p.action!=='road'&&opacity===0){
        const pos=bodies[1].position;
        const yaw=new T.Euler().setFromQuaternion(bodies[1].quaternion,'ZYX').z;
        onboard={x:pos.x,y:pos.y,z:pos.z+1.15,yaw,along:1.38,across:.84};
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
    return {info:{capture,duration:drive?.duration??duration,chapters:drive?.chapters??chapters,source:chapters,drive,entryBlocked:entry.blocked,contours:runs.map(r=>r.info.step),truckId,ladderId},draw};
  };
}
