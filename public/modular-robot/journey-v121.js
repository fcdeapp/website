import * as T from './three.module.min.js';
import {studioRig,groundWheels} from './studio-rig.js';
import {dressBed} from './bed-finish.js';
import {unpack} from './mechanics-v125.js';
import {rigMaterial} from './surfaces.js';
import {bounds} from './journey-motion.js';
import {loadHousings} from './enclosure-v122.js';
import {bangbae, bridge, hannam, isCabin, mix, ramp, sash, speed, toRad, transferPath} from './route-v121.js';

const stride = 108; // time, stage, roll, then 15 world poses (xyz, wxyz)
const zAxis = new T.Vector3(0,0,1);
const xAxis = new T.Vector3(1,0,0);
const yAxis = new T.Vector3(0,1,0);

function readRotation(q, data, i) {
  return q.set(data[i+1],data[i+2],data[i+3],data[i]).normalize();
}

export function createRig(view, parts, mount, names) {
  const bodies = Array.from({length:16},()=>new T.Group());
  const cylinder = new T.CylinderGeometry(1,1,2,24).rotateX(Math.PI/2);
  const sphere = new T.SphereGeometry(1,12,8);
  for (const [index,[body,type,rgb,center,size,quat]] of parts.entries()) {
    // Housing anchors moved when the additional wheel caps were introduced.
    // The compact stepped pods have no matching production enclosure.
    const name=names?.[index];
    const anchor=names ? name.startsWith('column') ? 3 :
      /^housing\d$/.test(name)&&size[0]===.16&&size[1]===.092&&names.length===131 ? 9 : null : index;
    const shell = anchor==null?null:mount?.(anchor,center);
    if (shell) {
      bodies[body].add(shell);
      continue;
    }
    const color = '#'+new T.Color().setRGB(...rgb,T.SRGBColorSpace).getHexString();
    const mesh = new T.Mesh(type===6 ? view.box : type===5 ? cylinder : sphere,rigMaterial(index,body,color,name));
    mesh.position.fromArray(center);
    if (type===6) mesh.scale.fromArray(size).multiplyScalar(2);
    else if (type===5) mesh.scale.set(size[0],size[0],size[1]);
    else mesh.scale.setScalar(size[0]);
    readRotation(mesh.quaternion,quat,0);
    mesh.castShadow = mesh.receiveShadow = true;
    bodies[body].add(mesh);
  }
  view.scene.add(...bodies.slice(1));
  return bodies;
}

// turnDeg places a recording that is not aligned with the scene: positions and
// rotations turn about z before the offset is added (the destination room of
// move-v123.js when its site's lift faces another axis).
export function recording(data, location, info, offset, turnDeg = 0) {
  const frames = new Float32Array(data);
  const turn = new T.Quaternion().setFromAxisAngle(zAxis, turnDeg*toRad);
  if (frames.length!==info.frames*stride) throw new Error('Incomplete replay');
  const end = (info.frames-1)*stride;
  const duration = frames[end]/speed;
  const origin = new T.Vector3(...offset);
  const q = new T.Quaternion(), position = new T.Vector3();
  function sample(bodies,seconds) {
    const t = T.MathUtils.clamp(seconds*speed,frames[0],frames[end]);
    let lo=0, hi=info.frames-1;
    while (hi-lo>1) {
      const mid = (lo+hi)>>1;
      if (frames[mid*stride]<=t) lo=mid;
      else hi=mid;
    }
    const a=lo*stride, b=hi*stride, f=(t-frames[a])/(frames[b]-frames[a]);
    for (let i=1;i<bodies.length;i++) {
      const j=a+3+(i-1)*7, k=j+stride;
      bodies[i].position.fromArray(frames,j).lerp(position.fromArray(frames,k),f).applyQuaternion(turn).add(origin);
      readRotation(bodies[i].quaternion,frames,j+3).slerp(readRotation(q,frames,k+3),f).premultiply(turn);
    }
    return {stage:frames[a+1],roll:mix(frames[a+2],frames[b+2],f)};
  }
  // Store each endpoint in a level carrier frame, retaining its small measured
  // offsets and wheel angles. The continuation matches both endpoints exactly.
  const yaw = new T.Euler().setFromQuaternion(readRotation(q,frames,end+6),'ZYX').z;
  const inverse = new T.Quaternion().setFromAxisAngle(zAxis,-yaw);
  const center = new T.Vector3(frames[end+3],frames[end+4],0);
  const local = Array.from({length:15},(_,i)=>{
    const j=end+3+i*7;
    return {p:new T.Vector3().fromArray(frames,j).sub(center).applyQuaternion(inverse),
      q:readRotation(new T.Quaternion(),frames,j+3).premultiply(inverse)};
  });
  const placed = center.clone().applyQuaternion(turn);
  const endpoint = {x:placed.x+origin.x,y:placed.y+origin.y,z:origin.z,yaw:yaw/toRad+turnDeg,axis:1.005,roll:90};
  return {info,location,duration,offset,yaw:turnDeg,sample,local,endpoint};
}

export function positionRig(bodies,from,to,pose,t) {
  const root = new T.Quaternion().setFromAxisAngle(zAxis,pose.yaw*toRad);
  if (pose.pitch) root.multiply(new T.Quaternion().setFromAxisAngle(yAxis,pose.pitch));
  const roll = new T.Quaternion().setFromAxisAngle(xAxis,(pose.roll-90)*toRad);
  const center = new T.Vector3(pose.x,pose.y,pose.z);
  for (let i=1;i<bodies.length;i++) {
    const a=from.local[i-1],b=to.local[i-1],body=bodies[i];
    body.position.copy(a.p).lerp(b.p,t);
    if (i>=14) body.position.z += pose.axis-1.005;
    body.position.applyQuaternion(root).add(center);
    body.quaternion.copy(a.q).slerp(b.q,t).premultiply(root);
    if (i===15) body.quaternion.multiply(roll);
  }
}

const isShaft = id => /^H200151[789]$/.test(id);

function building(view,record,through) {
  const {location,offset,info} = record;
  const group = new T.Group();
  group.position.fromArray(offset);
  view.scene.add(group);
  const arrival = offset===hannam;
  const rows = location.walls.concat(through ? location.doors[1] : location.doors).filter(([id])=>{
    if (!through) return true;
    return arrival ? !isCabin(id) && !isShaft(id) : !sash(id);
  });
  view.location = location;
  view.plan = {points:location.route.map(([x,y])=>({x,y})),obstruction:info.obstruction};
  const {structure,leaves} = view.buildRoom(rows,rows.map(bounds),group);
  if (!arrival) return group;
  // Keep the cut through the upper walls fixed to their own floor as it
  // fades in. Otherwise the entire floor flashes into view at once.
  structure.material.clippingPlanes[1] = new T.Plane(new T.Vector3(0,0,-1),hannam[2]+.2);
  return opacity=>{
    group.visible = opacity>0;
    if (structure.material.transparent!==(opacity<1)) {
      structure.material.transparent = opacity<1;
      structure.material.needsUpdate = true;
    }
    structure.material.opacity = opacity;
    leaves.material.opacity = .28*opacity;
  };
}

// Context below the surveyed apartment. Keep the street and other storeys
// behind the opening, independent of the cut through the furnished rooms.
function exterior(view) {
  const blocks = [];
  const frame = '#dae2df', glass = '#60818c';
  blocks.push([[14.4,10,11.96],[7.2,5.09,5.98],'#bdc9c7']);
  for (let floor=0;floor<4;floor++) {
    const base = floor*3;
    blocks.push([[14.4,.19,.23],[7.2,.01,base+2.84],frame]);
    for (const [x,width] of [[1.94,2.55],[5.06,1.95],[7.10,1.95],[10.08,2.55],[13.14,1.65]]) {
      blocks.push([[width,.075,1.7],[x,.05,base+1.38],glass],
        [[.055,.09,1.7],[x,0,base+1.38],frame],
        [[width+.085,.17,.09],[x,0,base+.525],frame]);
    }
  }
  const mesh = new T.InstancedMesh(view.box,view.material('#ffffff'),blocks.length);
  const matrix = new T.Matrix4();
  blocks.forEach(([size,position,color],i)=>{
    mesh.setMatrixAt(i,matrix.makeScale(...size).setPosition(...position));
    mesh.setColorAt(i,new T.Color(color));
  });
  mesh.receiveShadow = true;
  view.scene.add(mesh);
  view.block(view.scene,[90,90,.15],[-5,-22,-.145],'#b7c9ba').receiveShadow = true;
}

function equipment(view,to,ground,revealFloor) {
  const block = view.block.bind(view);
  exterior(view);
  const site = new T.Group();
  site.position.set(hannam[0],hannam[1],0);
  view.scene.add(site);
  const lobby = [...ground];
  for (const [id,[x,y],half,axes] of to.location.walls) {
    // The same shaft spans both storeys. Crop its display at the upper ceiling.
    if (isShaft(id)) lobby.push([id,[x,y,3],[half[0],half[1],3],axes]);
  }
  view.buildRoom(lobby,lobby.map(bounds),site);
  const cabin = new T.Group();
  site.add(cabin);
  const cabinRows = to.location.walls.filter(([id])=>isCabin(id));
  view.buildRoom(cabinRows,cabinRows.map(bounds),cabin);
  const doors = [];
  for (const level of [0,hannam[2]]) {
    for (const side of [-1,1]) {
      const leaf = new T.Group();
      site.add(leaf);
      leaf.position.set(25.05,5.15,level+1.075);
      const panel = block(leaf,[.65,.055,2.15],[0,0,0],'#57717c');
      panel.material = new T.MeshStandardMaterial({color:'#57717c',transparent:true,depthWrite:false});
      panel.castShadow = false;
      const edge = block(leaf,[.026,.06,2.15],[-side*.31,0,0],'#57717c');
      edge.material = panel.material.clone();
      doors.push({leaf,panel,edge,side,level});
    }
  }
  // The inspection cut exposes the car, but the landing doors still open
  // and close at their own floor and remain shut while the car is in transit.
  for (const x of [23.93,26.17]) {
    block(site,[.055,.1,6.1],[x,6.35,3.05],'#475861');
    block(cabin,[.035,.035,3.2],[x,6.35,3.95],'#253842');
  }
  const steel = '#445966', gold = '#d28a2b';
  const table = new T.Group();
  view.scene.add(table);
  table.position.set(5.06,1.58,12);
  block(table,[1.88,2.88,.06],[0,0,-.03],steel);
  const legs = [-1,1].map(x=>block(view.scene,[.1,2.3,1],[5.06+x*.76,1.58,12],gold));
  block(view.scene,[1.86,.32,.042],[5.06,-.02,12.579],gold);
  const ladder = new T.Group();
  view.scene.add(ladder);
  block(ladder,[2.02,3,.12],[0,0,-.06],steel);
  for (const sign of [-1,1]) {
    block(ladder,[.06,3,.19],[sign*.98,0,.035],gold);
    block(ladder,[.11,.13,.42],[sign*.81,1.41,-.32],steel);
    block(ladder,[.11,1.12,.105],[sign*.81,.91,-.26],steel).rotation.x = -.28;
  }
  const run = 5.82, drop = 11.78;
  const incline = Math.atan2(drop,run);
  for (const x of [-.81,.81]) {
    const rail = block(view.scene,[.14,Math.hypot(run,drop),.16],[5.06+x,-.24-run/2,12.16-drop/2],steel);
    rail.rotation.x = incline;
    block(view.scene,[.18,.29,.21],[5.06+x,-.145,12.16],gold);
  }
  for (let i=0;i<=23;i++) {
    block(view.scene,[1.55,.076,.07],[5.06,-.24-run*i/23,12.16-drop*i/23],gold);
  }
  block(view.scene,[2.25,4.9,.39],[5.06,-4.85,.37],steel);
  block(view.scene,[2.18,1.66,1.48],[5.06,-2.42,.96],'#bb702e');
  block(view.scene,[2.2,.96,.55],[5.06,-2.12,1.35],'#304858');
  block(view.scene,[4.6,.35,.24],[5.06,-5.1,.24],steel);
  for (const x of [2.94,7.18]) block(view.scene,[.38,.51,.13],[x,-5.1,.05],gold);
  const truck = new T.Group();
  view.scene.add(truck);
  block(truck,[2.26,3,.18],[0,0,.73],steel);
  block(truck,[2.25,1.55,2.15],[0,-2.3,1.45],'#42756f');
  block(truck,[2.26,1.32,.78],[0,-2.43,1.89],'#243e48');
  for (const x of [-.8,.8]) block(truck,[.38,.04,.17],[x,-3.1,.91],'#f7da91');
  const gate = block(view.scene,[2.16,3,.025],[5.06,-38,.8075],'#8e9da0');
  gate.material = gate.material.clone();
  gate.material.polygonOffset = true;
  gate.material.polygonOffsetFactor = gate.material.polygonOffsetUnits = -2;
  const links = [-1,1].map(side=>block(view.scene,[.075,.1,1],[5.06+side*1.075,-39.55,.4],gold));
  const wheel = new T.CylinderGeometry(.36,.36,.24,24).rotateZ(Math.PI/2);
  for (const sign of [-1,1]) {
    for (const y of [-2.35,.85,-2.58,-5.55]) {
      const tyre = new T.Mesh(wheel,view.material('#202e35'));
      if (y < -2.4) {
        tyre.position.set(5.06+sign*1.03,y,.36);
        view.scene.add(tyre);
      } else {
        tyre.position.set(sign*1.03,y,.36);
        truck.add(tyre);
      }
      const hub = new T.Mesh(new T.CylinderGeometry(.18,.18,.26,12).rotateZ(Math.PI/2),view.material('#95a4a9'));
      hub.position.copy(tyre.position);
      tyre.parent.add(hub);
    }
  }
  const street = block(view.scene,[11,61,.22],[5.06,-26,-.135],'#96a29e');
  street.receiveShadow = true;
  for (let i=0;i<20;i++) block(view.scene,[.09,1.35,.012],[7.2,-1.8-i*2.6,-.019],'#fcf3d8');
  for (const x of [-.2,10.32]) {
    block(view.scene,[.4,22,.16],[x,-21,.025],'#dee1da');
    for (let i=0;i<6;i++) {
      block(view.scene,[.16,.16,1.5],[x,-12-i*3.4,.8],'#857563');
      const tree = new T.Mesh(new T.IcosahedronGeometry(.85,1),view.material('#6a9581'));
      tree.position.set(x,-12-i*3.4,2.19);
      view.scene.add(tree);
    }
  }
  // Bridge the two measured 15/25 mm sills, retaining the original colliders.
  const walkway = new T.Group();
  site.add(walkway);
  const deck = block(walkway,[3.45,.91,.01],[18.525,2.85,3.231],steel);
  deck.material = deck.material.clone();
  deck.material.transparent = true;
  for (const start of [14.8,20.25]) {
    for (let i=0;i<12;i++) {
      const x=start+i/6, a=bridge(x), b=bridge(x+1/6);
      const plate = block(walkway,[Math.hypot(1/6,b-a),.91,.006],[x+1/12,2.85,3.197+(a+b)/2],steel);
      plate.rotation.y = -Math.atan2(b-a,1/6);
      plate.material = deck.material;
    }
  }
  return pose=>{
    table.position.z = 12.001+pose.table*(.599/.6);
    for (const leg of legs) {
      leg.scale.z = Math.max(.001,pose.table-.06);
      leg.position.z = 12+leg.scale.z/2;
      leg.visible = pose.table>.06;
    }
    ladder.position.set(5.06,-1.68-run*pose.ladder,12.6-drop*pose.ladder);
    truck.position.set(5.06,pose.truck,0);
    gate.visible = pose.extension>0;
    gate.scale.y = Math.max(.001,3*pose.extension);
    gate.position.set(5.06,pose.truck+1.5+1.5*pose.extension,pose.gate-.0125);
    for (const link of links) {
      link.visible = pose.extension>0;
      link.scale.z = .9-pose.gate;
      link.position.z = pose.gate+link.scale.z/2;
    }
    cabin.position.z = pose.cabin;
    const upper = ramp(pose.cabin,1.65,hannam[2]);
    revealFloor(upper);
    walkway.visible = upper>0;
    deck.material.opacity = upper;
    for (const {leaf,side,level,panel,edge} of doors) {
      const open = Math.abs(pose.cabin-level)<.001 ? pose.doors : 0;
      leaf.position.x = 25.05 + side*(.325+.66*open);
      const opacity = level ? upper : 1;
      panel.material.opacity = opacity*(.14+.61*open);
      edge.material.opacity = opacity*.76;
    }
  };
}

export function camera(view,p,followAngle,distance,offset) {
  const target = new T.Vector3(p.x,p.y,p.z+.86);
  const overhead = view.dataset.view==='plan';
  const angle = followAngle+view.azimuth;
  const direction = new T.Vector3(Math.cos(angle),Math.sin(angle),0);
  const zoom = Number(view.dataset.zoom)||1;
  const aspect = view.clientWidth/view.clientHeight;
  const d = distance / zoom / Math.min(1.05,aspect);
  view.skirting.constant = p.z+.2;
  view.aboveSkirting.constant = -p.z-.2;
  if (overhead) {
    view.camera.position.copy(target).add(new T.Vector3(0,-.001,d*1.6));
    view.cut.set(new T.Vector3(0,0,-1),p.z+.5);
  } else {
    const elevation = Math.max(.12,view.elevation+offset);
    view.camera.position.copy(target).addScaledVector(direction,d*Math.cos(elevation));
    view.camera.position.z += d*Math.sin(elevation);
    view.cut.set(direction.clone().negate(),direction.dot(target)+.38);
  }
  view.foreground.copy(view.cut).negate();
  if(view.approachCut) {
    view.treeCut.copy(view.cut);
    view.treeCut.constant+=1.9;
    view.approachCut.copy(view.cut);
    view.approachCut.constant+=Math.min(5,d*.65);
  }
  view.sun.target.position.set(p.x,p.y,p.z);
  view.sun.position.set(p.x+3,p.y-4,p.z+10);
  view.renderFrame(target);
}

// Both carrier widths use the same installed apartment. The collision rows
// and the measured body transforms stay independent of the display surfaces.
export async function readRoom(read,signal,folder,id) {
  if(!folder.startsWith('v125/')) return read(folder+id+'.json',signal);
  const [room,surfaces,finishes]=await Promise.all([
    read(folder+id+'.json',signal),read('v125/'+id+'-surfaces.json',signal),
    read('v125/'+id+'-finishes.json',signal)
  ]);
  return {...room,surfaces:{...surfaces,finishes}};
}

export async function prepareTransport(read,signal,site,through,release="v122") {
  const names = through ? ['bangbae_grand_xi','hannam'] : [site];
  // The continuous illustration retains its original room and endpoint pair.
  // Standalone bedroom trials use the selected release's collision scenes.
  const folder = through ? 'v121/' : release+'/';
  const current=folder.startsWith('v125/');
  const [meta,ground,mount,...files] = await Promise.all([
    read(folder+'replay.json',signal),through ? read('v121/ground.json',signal) : null,
    // The recorded solid envelopes remain a fallback if display assets fail.
    current?unpack('studio-rig',signal):loadHousings(signal,through?'v121':'v122').catch(error=>{
      if (signal.aborted) throw error;
      return null;
    }),
    ...names.map(id=>Promise.all([readRoom(read,signal,through?'':folder,id),read(folder+id+'.bin',signal,true)])),
  ]);
  const records = files.map(([location,data],i)=>recording(data,location,meta.cases[names[i]],
    through ? [bangbae,hannam][i] : [0,0,0]));
  const [first,last] = records;
  const route = through ? transferPath(first.endpoint,last.endpoint) : null;
  const arrival = first.duration+(route?.duration ?? 0);
  const duration = arrival+(last?.duration ?? 0);
  const chapters = through ? ['window','ladder','road','lobby','boarding','elevator','entrance'].map(action=>{
    const leg = route.segments.find(s=>s.action===action);
    return {action,time:first.duration+leg.start};
  }) : [];
  if (through) chapters.push({action:'arrival',time:arrival});
  return view=>{
    const bodies = createRig(view,meta.parts,current?null:mount,meta.names);
    const room=building(view,first,through);
    if(current) {
      studioRig(mount)(bodies,meta);
      dressBed(bodies[15],meta);
      groundWheels(room,bodies);
      view.scene.environmentRotation.x=Math.PI/2;
      view.scene.environmentIntensity=.85;
    }
    const update = through ? equipment(view,last,ground,building(view,last,through)) : null;
    const info = {duration,chapters,record:first.info,frames:meta.frames,bench:meta.bench,
      exits:Object.values(meta.cases).filter(c=>c.passed).length,total:Object.keys(meta.cases).length};
    if (!through) {
      const frames = new Float32Array(files[0][1]);
      info.times = Array.from({length:first.info.frames},(_,i)=>frames[i*stride]/speed);
      const seen = new Set();
      info.times.forEach((time,i)=>{
        const action = meta.stages[frames[i*stride+1]];
        if (!seen.has(action) && action!=='park') chapters.push({action,time});
        seen.add(action);
      });
    }
    function draw(time) {
      const middle = time-first.duration;
      const transfer = route?.at(middle);
      let action,tilt,source,position;
      if (transfer) update(transfer);
      if (through && middle>0 && time<arrival) {
        positionRig(bodies,first,last,transfer,middle/route.duration);
        action = transfer.action;
        tilt = transfer.roll;
        position = transfer;
        source = 'model';
      } else {
        const reverse = through && time>=arrival;
        const record = reverse ? last : first;
        const {stage,roll} = record.sample(bodies,reverse ? duration-time : time);
        action = meta.stages[stage];
        if (reverse && action==='tilt') action='restore';
        if (reverse && action==='lift') action='lower';
        if (time>=duration-.00001) action = through ? 'placed' : record.info.passed ? 'clear':'blocked';
        tilt = roll;
        position = bodies[1].position;
        source = reverse ? 'reverse' : 'record';
      }
      const height = ['table','ladder','gate','elevator'].includes(action) ? position.z.toFixed(2) : undefined;
      const detail = {action,tilt:Math.round(tilt),source,height};
      if (action!==view.last?.action || detail.tilt!==view.last?.tilt || source!==view.last?.source || height!==view.last?.height) {
        view.last = detail;
        view.dispatchEvent(new CustomEvent('journey-pose',{bubbles:true,detail}));
      }
      const angle = transfer?.angle ?? (first.info.heading*toRad-.43);
      camera(view,position,angle,transfer?.range ?? 6.6,transfer?.elevation ?? 0);
    }
    return {info,draw};
  };
}
