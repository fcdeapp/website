import * as T from './three.module.min.js';
import {equipmentMaterial,surface} from './surfaces.js';
import {camera,createRig,positionRig,recording} from './journey-v121.js';
import {loadHousings} from './enclosure-v122.js';
import {bounds} from './journey-motion.js';
import {buildTruck,loadModel,makeTrack,buildSite} from './truck-v122.js';

const {lerp}=T.MathUtils;
const clamp=(v,low=0,high=1)=>T.MathUtils.clamp(v,low,high);
const smooth=t=>t*t*(3-2*t);
const truckId='03_mighty_24_high';
// Local coordinates for the illustrative transfer, in metres. The bedroom
// geometry and all 15 bodies move together into this coordinate system.
const xBay=2.25, top=12.44, berth=-7.3, deck=1.04;
const startY=berth-8.858239, endY=-46, apron=endY+8.858239;
const liftX=-4.95, liftY=apron+3.62, upper=3.2;
const stations=[[3.04,4.754,12],[liftX-18.59,apron-.52,upper]];

export function roomRecord(frames,room,info,index) {
  const trace=new Float32Array(frames);
  const [x,y,z]=stations[index];
  return recording(trace,room,info,[x-trace.at(-105),y-trace.at(-104),z]);
}

// A single seekable clock drives the bed, wheels, door leaves, platforms,
// truck, camera and map. Only the endpoints are recorded physical trials.
export function transfer(start,finish,access=[9,9]) {
  let pose={...start,source:1,destination:0,angle:-.75,range:6.6,elevation:0,
    outbound:0,inbound:0,departure:0,approach:0,table:0,sled:0,truck:startY,rear:1,bridge:0,platform:deck,cabin:0,doors:0};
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
  go('align',2.6,{x:xBay,y:1.58,yaw:0,angle:-2.08});
  go('level',2.6,{roll:0,angle:-2.6});
  go('level',1.4,{axis:.43});
  go('sill',1.6,{table:top-12,z:top,range:8.7});
  go('window',3.6,{y:-1.52,angle:-2.25,range:10,elevation:-.21});
  go('ladder',7.6,{y:berth,z:deck,sled:1,range:11,angle:-3.06,elevation:-.12});
  go('stand',1.3,{axis:1.005,elevation:0,range:8.4});
  go('stand',2.6,{roll:90,angle:-3.25});
  go('turn',2.2,{yaw:90,bridge:1,angle:-3.55});
  go('load',4.4,{y:startY+4.33,range:10.5,angle:-4.13});
  go('secure',1.65,{bridge:0,rear:0,angle:-3.92,range:11.5});
  if (access[0]) {
    go('dispatch',1.6,{outbound:1,angle:-3.65,range:17});
    go('departure',access[0],{departure:1,angle:-3.25});
  }
  go('road',13,{y:endY+4.33,truck:endY,angle:-3.35,range:17,outbound:0,inbound:1});
  go('approach',access[1],{approach:1,angle:-3.83});
  go('arrive',1.6,{inbound:0,range:12});
  go('open',1.75,{rear:1,bridge:1,angle:-3.55,range:10.5});
  go('unload',4.4,{y:apron,range:8.6});
  go('platform',1.1,{bridge:0,angle:-3.32});
  go('platform',2.2,{platform:0,z:0,angle:-2.51});
  go('turn',2.1,{yaw:0,rear:0,angle:-1.91});
  go('lobby',5.4,{x:liftX,range:7.8,angle:-1.02});
  go('turn',2.1,{yaw:90,doors:1,angle:-1.28});
  // Keep the upper end clamp in front of the rear handrail throughout
  // the turn. The diagonal pose also leaves room for the landing doors.
  go('board',3.3,{y:liftY-.165,range:6.7});
  go('board',1.4,{x:liftX+.06,y:liftY-.075,yaw:60,angle:-1.57});
  go('doors',1.2,{doors:0,range:10.3,elevation:-.33});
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
      for (const k of ['y','truck','inbound','outbound']) result[k]=lerp(s.from[k],s.to[k],g);
    }
    if (s.action==='ladder') result.range+=6*Math.sin(Math.PI*f);
    return result;
  }
  return {duration:time,segments,at};
}

function fade(group) {
  const materials=new Map();
  group.traverse(o=>{
    if (!o.material || materials.has(o.material)) return;
    const m=o.material;
    materials.set(m,m.opacity);
    m.transparent=true;
  });
  let last;
  return fraction=>{
    if (last===fraction && group.parent?.isScene) return;
    last=fraction;
    group.visible=fraction>0;
    for (const [m,opacity] of materials) m.opacity=fraction*opacity;
  };
}

function room(view,record) {
  const group=new T.Group();
  view.scene.add(group);
  group.position.fromArray(record.offset);
  const location=record.location;
  const rows=location.walls.concat(location.doors);
  view.location=location;
  view.plan={points:location.route.map(([x,y])=>({x,y})),obstruction:record.info.obstruction};
  view.buildRoom(rows,rows.map(bounds),group);
  return fade(group);
}

// Pivot only the moving instances of the 03 rear leaves. Their measured
// hinge coordinates and 112 degree travel are shared by releases 0.3.0 and 0.6.0.
export function rearMotion(model) {
  const closed=new T.Matrix4(), open=new T.Matrix4(), changes=[],bridges=[];
  model.setMode('closed');
  const stowed=model.truck.children.map(m=>m.count);
  model.setMode('rear_only');
  for (const [j,mesh] of model.truck.children.entries()) {
    if (!stowed[j] && mesh.count) {
      bridges.push({mesh,count:mesh.count});
      continue;
    }
    for (let i=0;i<mesh.count;i++) {
      mesh.getMatrixAt(i,open);
      if (open.elements[12]>6.48) changes.push({mesh,i,open:open.clone()});
    }
  }
  model.setMode('closed');
  const leaves=[];
  for (const {mesh,i,open} of changes) {
    mesh.getMatrixAt(i,closed);
    // Some 0.6.0 meshes use the vehicle origin. Recover hinge direction
    // from the signed rotation between measured poses, independent of origin.
    if (closed.equals(open)) continue;
    const rotation=open.clone().multiply(closed.clone().invert());
    leaves.push({mesh,i,side:Math.sign(rotation.elements[1]),matrix:closed.clone()});
  }
  let last=0;
  return fraction=>{
    if (fraction===last) return;
    last=fraction;
    for (const {mesh,count} of bridges) {
      const deployment=smooth(clamp((fraction-.78)/.22));
      mesh.count=deployment>0?count:0;
      mesh.scale.x=deployment;
      mesh.position.x=6.469*(1-deployment);
    }
    for (const {mesh,i,side,matrix} of leaves) {
      open.makeTranslation(-6.547,-side*.981,0).multiply(matrix);
      open.premultiply(closed.makeRotationZ(side*fraction*112*Math.PI/180));
      open.premultiply(closed.makeTranslation(6.547,side*.981,0));
      mesh.setMatrixAt(i,open);
      mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

async function approach(read,signal,id) {
  const [index,world]=await Promise.all([read('v124/'+id+'-routes.json',signal),read('v124/'+id+'-routes.bin',signal,true)]);
  const trial=index.trials.find(t=>t.approach==='inbound'&&t.truck===truckId);
  const start=index.worldCount*20;
  const poses=new Float32Array(world,4*(start+trial.offset*5),trial.count*5);
  const track=makeTrack(poses,{axle:4.68,length:6.57},index.gate);
  return {track,trial,rows:new Float32Array(world,0,start)};
}

function surroundings(view,{rows,trial,track}) {
  const group=new T.Group();
  view.scene.add(group);
  buildSite(group,rows,trial.highlight,new T.MeshLambertMaterial(),track,trial.status==='clear');
  const show=fade(group),matrix=new T.Matrix4();
  // Render the measured road in truck coordinates, so the same truck and
  // its constrained cargo stay in frame through both changes of context.
  return (opacity,fraction,truck)=>{
    show(opacity);
    if (!group.visible) return;
    const [x,y,z,yaw,pitch]=track.sample(fraction);
    matrix.makeRotationFromEuler(new T.Euler(0,pitch*Math.PI/180,yaw*Math.PI/180,'ZYX')).setPosition(x,y,z);
    truck.updateMatrix();
    matrix.invert().premultiply(truck.matrix).decompose(group.position,group.quaternion,group.scale);
  };
}

function equipment(view,data,runs) {
  const group=new T.Group();
  view.scene.add(group);
  const colors=new Map();
  const steel='#344956', honey='#d68437', trim='#a6bab7', wall='#d0dad7', floor='#e1d9c9';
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
  const support=block(group,[1.86,1.86,1],[xBay,apron,0],trim);
  block(group,[54,65,.18],[-6,-21,-.12],'#bac7c6');
  block(group,[6.8,52,.04],[xBay,-27,-.03],'#8e9a9d');
  for (let i=0;i<12;i++) block(group,[.12,2,.01],[xBay-2.65,-4-4*i,-.005],'#f2e7bd');
  // Removable sash, open span 4 m, sill 359 mm and head 2247 mm.
  block(group,[10,7,.2],[xBay,3.5,11.9],floor);
  for (const side of [-1,1]) block(group,[3,.18,2.75],[xBay+3.5*side,0,13.375],wall);
  block(group,[4,.18,.359],[xBay,0,12+.359/2],wall);
  block(group,[4,.18,.50],[xBay,0,14.497],wall);
  for (let i=0;i<4;i++) {
    const z=3*i;
    block(group,[10,.24,1.05],[xBay,.04,z+.525],wall);
    block(group,[10,.1,1.95],[xBay,.11,z+2.025],'#658998');
    for (let j=-2;j<=2;j++) block(group,[.22,.22,1.95],[xBay+2.4*j,0,z+2.025],trim);
  }
  block(table,[2.82,2.96,.08],[xBay,1.58,-.04],steel);
  block(table,[2.5,2.6,.44],[xBay,1.58,-.30],honey);
  block(group,[2.76,.22,.04],[xBay,0,top-.02],honey);
  block(sled,[2.8,2.84,.14],[0,0,-.07],steel);
  block(platform,[2.8,2.84,.14],[0,0,-.07],steel);
  for (const p of [sled,platform]) {
    for (const s of [-1,1]) block(p,[.09,2.84,.06],[s*1.34,0,-.025],honey);
  }
  const railAngle=Math.atan2(top-deck,-1.52-berth);
  for (const side of [-1,1]) {
    block(group,[.11,Math.hypot(top-deck,-1.52-berth),.16],
      [xBay+1.45*side,(berth-1.52)/2,(top+deck)/2-.12],honey).rotation.x=railAngle;
    block(group,[.10,Math.hypot(top-deck,-1.52-berth),.10],
      [xBay+1.45*side,(berth-1.52)/2+1.48,(top+deck)/2-.32],steel).rotation.x=railAngle;
    block(group,[.21,1.9,.96],[xBay+1.22*side,berth,.48],steel);
    block(group,[.15,4.7,.24],[xBay+1.84*side,-5.34,.12],steel);
  }
  for (let i=0;i<16;i++) {
    const f=i/15;
    const y=lerp(berth,-1.52,f),z=lerp(deck,top,f);
    if (z>2.34) block(group,[2.94,.09,.08],[xBay,y+1.48,z-.32],steel).rotation.x=railAngle;
    for (const side of [-1,1]) {
      block(group,[.07,1.5,.06],[xBay+1.45*side,y+.74,z-.22],steel).rotation.x=-.134;
    }
  }
  block(group,[2.36,4.8,.43],[xBay,-4.85,.38],steel);
  block(group,[2.26,1.73,1.62],[xBay,-2.68,1.03],honey);
  block(group,[2.28,1.42,.7],[xBay,-2.51,1.36],'#334b59');
  const wheel=new T.CylinderGeometry(.43,.43,.26,24).rotateZ(Math.PI/2);
  for (const x of [-1.12,1.12]) for (const y of [-2.9,-5.9]) {
    const tire=new T.Mesh(wheel,colors.get(steel));
    tire.position.set(xBay+x,y,.43);
    group.add(tire);
  }
  const ramps=[berth,apron].map(y=>block(group,[1.66,1,.024],[xBay,y,deck-.012],honey));
  const model=buildTruck(data,surface('enamel'));
  const rear=rearMotion(model);
  const truck=model.truck;
  truck.rotation.z=Math.PI/2;
  view.scene.add(truck);
  const [outgoing,incoming]=runs.map(run=>surroundings(view,run));
  // The two landing openings face the apron. A cutaway shows the bed
  // rotating inside the car before the two door panels close.
  const leaves=[];
  for (const side of [-1,1]) {
    block(cabin,[.08,2.22,2.28],[side*1.04,0,1.14],trim);
    block(cabin,[.07,2.26,.12],[side*1.04,0,2.33],steel);
    for (const h of [0,upper]) {
      block(front,[.56,.14,2.48],[liftX+side*.93,liftY-1.32,h+1.24],steel);
      const leaf=block(front,[.65,.06,2.15],[liftX,liftY-1.32,h+1.075],'#879eaa');
      leaves.push({side,h,leaf});
    }
    block(group,[.11,2.72,5.95],[liftX+side*1.26,liftY,2.975],steel);
  }
  block(cabin,[2.16,2.28,.12],[0,0,-.06],honey);
  block(cabin,[2,.08,2.28],[0,1.14,1.14],wall);
  block(cabin,[1.88,.065,.08],[0,1.05,1],steel);
  for (const h of [0,upper]) {
    block(front,[2.42,.16,.33],[liftX,liftY-1.32,h+2.315],trim);
    block(group,[2.05,.29,.04],[liftX,liftY-1.245,h-.02],steel);
  }
  block(hall,[22.6,4.4,.18],[liftX-9.55,apron+.03,upper-.09],floor);
  block(hall,[19.5,.16,2.6],[liftX-11.1,apron+2.2,upper+1.3],wall);
  block(hall,[22.6,.14,.22],[liftX-9.55,apron-2.1,upper+.11],trim);
  for (const gap of [-4,-13]) {
    block(hall,[.16,1.47,2.4],[liftX+gap,apron+1.42,upper+1.2],wall);
    block(hall,[.16,1.41,.23],[liftX+gap,apron-1.39,upper+.115],trim);
    block(hall,[.17,1.39,.21],[liftX+gap,apron,upper+2.32],trim);
  }
  // Independently fade the floor and landing screens in front of the car.
  for (const part of [hall,front]) part.traverse(o=>{
    if (o.material) {o.material=o.material.clone();o.material.depthWrite=false;}
  });
  const show=fade(group),floorCut=fade(hall),doorCut=fade(front);
  return p=>{
    const opacity=clamp(1-p.source-p.destination-p.outbound-p.inbound);
    show(opacity);
    truck.visible=p.source+p.destination<1;
    truck.position.set(xBay,p.truck,0);
    rear(p.rear);
    outgoing(p.outbound,1-p.departure,truck);
    incoming(p.inbound,p.approach,truck);
    if (!group.visible) return;
    const lift=smooth(clamp((p.cabin-upper+.6)/.6));
    floorCut(opacity*lift);
    doorCut(opacity*(.17+.83*Math.pow(Math.abs(1-2*p.cabin/upper),4)));
    support.scale.z=Math.max(.001,p.platform-.14);
    support.position.z=support.scale.z*.5;
    table.position.z=12+p.table;
    sled.position.set(xBay,lerp(-1.52,berth,p.sled),lerp(top,deck,p.sled));
    platform.position.set(xBay,apron,p.platform);
    ramps.forEach((mesh,i)=>{
      mesh.visible=p.bridge>0 && (i ? p.truck===endY : p.truck===startY);
      mesh.scale.y=.88*p.bridge;
      mesh.position.y=(i?apron:berth)-1.42-mesh.scale.y/2;
    });
    cabin.position.set(liftX,liftY,p.cabin);
    for (const {side,h,leaf} of leaves) {
      leaf.position.x=liftX+side*(.325+(p.cabin===h?p.doors*.65:0));
    }
  };
}

export async function prepareMove(read,signal,origin,destination) {
  const [meta,mount,truck,runs,...files]=await Promise.all([
    read('v125/replay.json',signal),loadHousings(signal,'v122'),loadModel(truckId,signal,'v124'),
    Promise.all([origin,destination].map(id=>approach(read,signal,id))),
    ...[origin,destination].map(id=>Promise.all([read('v125/'+id+'.bin',signal,true),read('v125/'+id+'.json',signal)])),
  ]);
  const [first,last]=files.map(([frames,location],i)=>roomRecord(frames,location,meta.cases[i?destination:origin],i));
  const seconds=runs.map(({trial},i)=>i===0&&trial.status!=='clear'?0:clamp(trial.travel/6,7,20));
  const path=transfer(first.endpoint,last.endpoint,seconds);
  const arrival=first.duration+path.duration;
  const duration=arrival+last.duration;
  const chapters=[{action:'bedroom',time:0},...path.segments.map(({action,time})=>({action,time:first.duration+time})),
    {action:'arrival',time:arrival}];
  return view=>{
    const bodies=createRig(view,meta.parts,mount,meta.names);
    const from=room(view,first),to=room(view,last),update=equipment(view,truck,runs);
    function draw(time) {
      const t=time-first.duration;
      const p=path.at(t);
      if (p.action==='road' && p.inbound>0 && p.inbound<1) return;
      from(p.source);
      to(p.destination);
      update(p);
      if (t<=0) first.sample(bodies,time);
      else if (time>=arrival) last.sample(bodies,duration-time);
      else positionRig(bodies,first,last,p,t/path.duration);
      camera(view,bodies[1].position,p.angle,p.range,p.elevation);
    }
    return {info:{duration,chapters},draw};
  };
}
