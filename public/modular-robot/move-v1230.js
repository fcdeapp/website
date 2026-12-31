import {cameraRig} from './sight.js';
import {bearing,recordedScan,virtualScanner} from './record-sensors.js?v=dock1';
import {separateFloors} from './record-surfaces.js?v=1230surface2';
// Replays one recorded v1.2.30 or v1.2.32-a run. Every position is a joint coordinate MuJoCo wrote.
// Furniture, wheel modules and the truck cab are existing models placed on those bodies.
import * as T from './three.module.min.js';
import {surface} from './surfaces.js';
import {lightPayload} from './catalog-finish.js?v=1226';
import {productShell} from './study-v126.js?v=1230final';
import {buildTruck,loadModel} from './truck-v122.js';
import {finishTruck} from './vehicle-finish.js';
import {rollingPod} from './cargo-v1225.js?v=1230final';
import {sceneFiles} from './scene-input-v1225.js';
import {unpack,sha256,bindRig,verifyRig} from './record-v1230.js?v=1232a';
import {exteriorData} from './site-v060.js?v=1230final';
import {estateLayer} from './estate-v1230.js?v=1230surface2';

const base='/modular-robot/journey/v1230/',truckID='01_porter2_high',cabEnd=2.20;
const {clamp,lerp}=T.MathUtils;
const paints={
  asphalt:['asphalt',0xffffff],paving:['paving',0xffffff],floor:['oak',0xffffff],wall:['wall',0xf4eee6,'wall'],
  crate:['walnut',0xb69578],mark:['enamel',0xd38336],door:['metal',0xb8bcbc,'wall'],cabin:['plate',0xc8ced2],
  shaft:['enamel',0xaab0b2,'wall'],frame:['metal',0x454b50],pad:['belt',0x252727],bed:['enamel',0xa9b0b4],
  side:['enamel',0xe7eaec],chassis:['metal',0x343a3f],tyre:['belt',0x26282b],gate:['enamel',0xbcc4c9],block:['enamel',0xb34a32],limit:['enamel',0xc9ccca],
  room:['wall',0xf4eee6,'wall'],leaf:['walnut',0xc9ab86,'wall'],
};
export const boxes={BOX_M:{cells:[2,1,3]},BOX_L:{cells:[1,1,2]}};
const sections={
  ready:'prepare',origin:'home_out',descent:'lift_down',staging:'to_staging',waiting:'wait_truck',apron_out:'to_gate',
  boarding:'gate_up',travel:'truck',alighting:'gate_down',apron_in:'to_entrance',ascent:'lift_up',destination:'home_in',release:'place',
};
// Finer steps inside the lift, the gate and the truck.
const finer={descent:{ride:'ride_down',exit:'leave_down'},ascent:{board:'board_up',ride:'ride_up',exit:'leave_up'},
  boarding:{climb:'climb',raise:'raise',cross:'cross'},alighting:{leave:'leave_bed',lower:'lower',descend:'descend'},release:{deposit:"deposit",unseat:"unseat"}};
const drive={strap:'strap',close:'fold',to_destination:'road',open_destination:'unfold',unstrap:'unstrap'};
export function chaptersOf(info){
  const list=[];
  const add=(action,frame)=>{if(list.at(-1)?.action!==action)list.push({action,time:frame*.1})};
  const marks=[...info.phases.map(([at,phase,sub])=>[at,sub.endsWith('hold')?null:finer[phase]?.[sub]??(finer[phase]&&list?sections[phase]:sections[phase]),phase]),
    ...info.driver.map(([at,stage])=>[at,drive[stage]??null,'driver'])].sort((a,b)=>a[0]-b[0]);
  const travel=info.phases.filter(([,p])=>p==='travel').map(([at])=>at)[0]??Infinity;
  let last='';
  for(const [at,action,phase] of marks){
    if(!action||phase==='driver'&&at<travel-1||phase==='travel')continue;
    // A sub-step without its own name continues the chapter of the phase.
    if(action===sections[phase]&&last===phase)continue;
    last=phase;add(action,at);
  }
  return list.map((c,i)=>({...c,seconds:(list[i+1]?.time??info.seconds)-c.time}));
}
async function load(name,digest,signal,edition='1.2.30'){
  if(!['1.2.30','1.2.32-a'].includes(edition)||!/^[\w-]+$/.test(name))throw Error('Unknown record');
  const app=/^order-(complete|moving)$/.test(name);
  const folder=edition==='1.2.32-a'?(app?'/modular-robot/journey/orders-v1232a/':'/modular-robot/journey/v1232a/'):base;
  const response=await fetch(folder+name+'.bin'+(digest?'?v='+digest:''),{signal});
  if(!response.ok)throw Object.assign(Error('Record unavailable'),{status:response.status});
  const bytes=await response.arrayBuffer();
  if(digest&&await sha256(bytes)!==digest)throw Error('Record differs from its index');
  const record=await unpack(bytes);
  if(record.info.version!==edition||record.info.name!==name)throw Error('Unexpected record edition or route');
  verifyRig(record);
  return record;
}
export function cartons({size:[L,W,H]},cells){
  const g=new T.Group(),card=surface('walnut',0xc79a68),tape=new T.MeshStandardMaterial({color:0xd8b98c,roughness:.55}),cube=new T.BoxGeometry();
  card.map=null;card.color.set(0xb98a57);
  // Small variations in kraft colour keep adjacent cartons legible at mobile scale.
  const tones=[card,card.clone(),card.clone()];
  tones[1].color.set(0xa77646);tones[2].color.set(0xc99967);
  const [nx,ny,nz]=cells,s=[L/nx,W/ny,H/nz];
  for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)for(let k=0;k<nz;k++){
    const at=[(i+.5)*s[0]-L/2,(j+.5)*s[1]-W/2,(k+.5)*s[2]];
    const body=new T.Mesh(cube,tones[(i+2*k+j)%3]);body.position.fromArray(at);body.scale.set(s[0]-.004,s[1]-.004,s[2]-.003);
    const strip=new T.Mesh(cube,tape);strip.position.fromArray(at);strip.scale.set(s[0]-.002,.05,s[2]-.001);
    for(const m of [body,strip]){m.castShadow=m.receiveShadow=true;g.add(m)}
  }
  return g;
}
// The catalogue model stands on the floor of the recorded load, long side along the frame.
function seated(shell,[L,W,H]){
  const outer=new T.Group();outer.add(shell);
  let box=new T.Box3().setFromObject(outer),size=box.getSize(new T.Vector3());
  if(size.y>size.x){shell.rotation.z+=Math.PI/2;outer.updateMatrixWorld(true);box=new T.Box3().setFromObject(outer);size=box.getSize(size)}
  if(Math.abs(size.x-L)>.03||Math.abs(size.y-W)>.03||Math.abs(size.z-H)>.03)return null;
  const c=box.getCenter(new T.Vector3());
  shell.position.x-=c.x;shell.position.y-=c.y;shell.position.z-=box.min.z;
  return outer;
}
export async function prepareRecord(read,signal,ds){
  const [record,pod,vehicle,departures,shell]=await sceneFiles([
    ()=>load(ds.record,ds.digest,signal,ds.edition),
    ()=>read('v126/POD.bin',signal,true).then(bytes=>new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),
    ()=>loadModel(truckID,signal,'v124'),()=>read('v125/departures.json',signal),
    ()=>/^\d+$/.test(ds.item)?productShell({id:Number(ds.item),sku:ds.sku,origin:[0,0,0]},signal):null,
  ],signal);
  const {info}=record,places=info.estates??[];
  const lands=await sceneFiles(places.map(e=>()=>exteriorData(read,e.site,signal,'work')),signal);
  signal.throwIfAborted();
  return view=>build(view,signal,record,{pod,vehicle,wheels:departures.wheels[truckID],shell,info,places,lands});
}
function build(view,signal,record,{pod,vehicle,wheels,shell,info,places,lands}){
  const rig=bindRig(record),{bodies}=rig,{scene}=view,{ids}=info;
  const cut=new T.Plane(new T.Vector3(0,0,-1),100),sill=new T.Plane(new T.Vector3(0,0,1),100);
  const cube=new T.BoxGeometry(),wheel=new T.CylinderGeometry(1,1,1,28).rotateX(Math.PI/2),ball=new T.SphereGeometry(1,16,12);
  const paint=tag=>{
    const [kind,color,clip]=paints[tag],mat=surface(kind,color);mat.shadowSide=T.BackSide;
    if(['mark','block','tyre','crate','side','bed','gate'].includes(tag)){mat.color.set(color)}
    if(clip){mat.clippingPlanes=[cut,sill];mat.clipIntersection=true;mat.clipShadows=true}
    if(places.length&&(tag==='asphalt'||tag==='limit'))mat.clippingPlanes=ends;
    if(tag==='limit'){mat.map=null;mat.transparent=true;mat.opacity=.28;mat.depthWrite=false}
    return mat;
  };
  // ---- simulated shapes ----------------------------------------------------
  const groups=new Map(),wedges=[],m4=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion();
  const visible=new Set(['pod','goods','cab','glass','estate']);
  // ---- the two estates -------------------------------------------------------
  const estates=places.map((e,i)=>{const land=estateLayer(lands[i],e,e.rooms,[cut,sill]);scene.add(land);return {...e,land}});
  const REACH=18,ends=[new T.Plane(new T.Vector3(0,1,0),1e4),new T.Plane(new T.Vector3(0,-1,0),1e4)],haze=new T.Fog(scene.background,48,125);
  for(const [body,tag,kind,size,at,turn] of separateFloors(info.shapes)){
    if(visible.has(tag))continue;
    const pose={body,at:new T.Vector3(...at),turn:new T.Quaternion(turn[1],turn[2],turn[3],turn[0])};
    if(kind==='mesh'){
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(size.flat(),3));
      g.setIndex([0,2,1,1,2,3,4,5,6,5,7,6,0,1,4,1,5,4,2,6,3,3,6,7,0,4,2,2,4,6,1,3,5,3,7,5]);
      const flat=g.toNonIndexed();flat.computeVertexNormals();
      const mesh=new T.Mesh(flat,paint(tag));mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh);wedges.push({...pose,mesh});continue;
    }
    const key=tag+kind+(body?'':'static');
    if(!groups.has(key))groups.set(key,{tag,kind,still:!body,list:[]});
    groups.get(key).list.push({...pose,size:kind==='box'?new T.Vector3(...size).multiplyScalar(2):kind==='cylinder'?new T.Vector3(size[0],size[0],2*size[1]):new T.Vector3(size[0],size[0],size[0])});
  }
  for(const g of groups.values()){
    g.mesh=new T.InstancedMesh(g.kind==='box'?cube:g.kind==='cylinder'?wheel:ball,paint(g.tag),g.list.length);
    g.mesh.castShadow=!['asphalt','paving','floor'].includes(g.tag);g.mesh.receiveShadow=true;g.mesh.frustumCulled=false;scene.add(g.mesh);
  }
  // ---- load, frame, modules --------------------------------------------------
  const cargo=new T.Group();scene.add(cargo);
  const kind=(info.kit==='SCAN-960x400x1020-54'?boxes.BOX_M:boxes[info.kit])?.cells,size=info.load.size;
  let visual=kind?cartons(info.load,kind):shell?seated(shell,size):null;
  if(!visual){
    visual=cartons({size},[1,1,1]);
  }else if(!kind)lightPayload(view,signal,visual);
  visual.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true});cargo.add(visual);
  const belt=surface('belt',0xd68a38);belt.color.set(0xd68a38);
  const straps=info.straps.map(ends=>{
    const mesh=new T.Mesh(cube,belt);mesh.castShadow=true;scene.add(mesh);
    return {mesh,a:new T.Vector3(...ends[0]),b:new T.Vector3(...ends[1])};
  });
  const template=rollingPod(pod),jackMat=surface('metal',0x2c3236);
  const pods=ids.pods.map(([body,left,right,table])=>{
    const group=new T.Group();scene.add(group);group.add(template.clone());
    const jack=new T.Mesh(cube,jackMat);jack.castShadow=true;group.add(jack);
    // The module drawing starts at the road, the simulated module at its centre.
    const low=info.bodies[left][1][2]-.05;
    return {group,jack,low,body:bodies[body],table:bodies[table],
      wheels:[[group.getObjectByName('left'),info.bodies[left][3][0]],[group.getObjectByName('right'),info.bodies[right][3][0]]]};
  });
  // ---- truck cab -------------------------------------------------------------
  const porter=bodies[ids.porter],{truck}=buildTruck(vehicle,surface('enamel'));
  // Parts that only exist with the doors open have no colour yet. They stay hidden behind the cab.
  for(const mesh of truck.children)if(!mesh.instanceColor){mesh.setColorAt(0,new T.Color(1,1,1));mesh.visible=false}
  finishTruck(truck);scene.add(truck);
  const back=new T.Plane();
  truck.traverse(o=>{if(o.material)for(const mat of [o.material].flat()){mat.clippingPlanes=[back];mat.clipShadows=true}});
  const none=new T.Matrix4().makeScale(0,0,0),part=new T.Matrix4(),turnM=new T.Matrix4();
  const spin=wheels.map(({center,parts})=>{
    const near=info.bodies.map((b,k)=>[k,b]).filter(([,b])=>b[3].length===1&&b[3][0][0]==='hinge'&&Math.hypot(b[1][0]-center[0],b[1][1]-center[1])<.12);
    const front=center[0]<cabEnd;
    return {center,front,joint:near[0]?.[1][3][0],parts:parts.map(([mesh,index])=>{
      truck.children[mesh].getMatrixAt(index,part);
      return [truck.children[mesh],index,part.clone().premultiply(new T.Matrix4().makeTranslation(-center[0],-center[1],-center[2]))];
    })};
  });
  for(const w of spin)if(!w.front)for(const [mesh,index] of w.parts){mesh.setMatrixAt(index,none);mesh.instanceMatrix.needsUpdate=true}
  // The physics tyres of the front axle are replaced by the drawn ones.
  const tyres=groups.get('tyrecylinder');
  if(tyres)tyres.list=tyres.list.filter(s=>{
    let k=s.body,x=0;while(k&&k!==ids.porter){x+=info.bodies[k][1][0];k=info.bodies[k][0]}
    return x>cabEnd;
  });
  // ---- what the range sensors saw --------------------------------------------
  const {cloud}=record,dots=new T.InstancedMesh(cube,new T.MeshStandardMaterial({color:0x53708a,roughness:.8,clippingPlanes:[cut,sill],clipIntersection:true}),Math.max(1,cloud.frame.length));
  dots.frustumCulled=false;dots.castShadow=false;
  for(let i=0;i<cloud.frame.length;i++)dots.setMatrixAt(i,m4.compose(p.fromArray(cloud.xyz,i*3),q.identity(),new T.Vector3(.05,.05,.012)));
  scene.add(dots);
  const rays=new T.BufferGeometry();rays.setAttribute('position',new T.BufferAttribute(new Float32Array(info.sectors*6),3));
  const beams=new T.LineSegments(rays,new T.LineBasicMaterial({color:0x2f6fae,transparent:true,opacity:.42,depthWrite:false}));beams.frustumCulled=false;scene.add(beams);
  const trail=new T.BufferGeometry();trail.setAttribute('position',new T.BufferAttribute(new Float32Array(600*3),3));
  const wake=new T.Line(trail,new T.LineBasicMaterial({color:0x2b6b63,transparent:true,opacity:.8}));wake.frustumCulled=false;scene.add(wake);
  const people=info.people.map(a=>{
    const mat=new T.MeshStandardMaterial({color:a.person?0xc65a3f:0x9a6a3a,transparent:true,opacity:.38,depthWrite:false});
    const mesh=new T.Mesh(cube,mat),edge=new T.LineSegments(new T.EdgesGeometry(cube),new T.LineBasicMaterial({color:0x8a3a26}));
    scene.add(mesh,edge);return {a,mesh,edge};
  });
  // ---- one instant -------------------------------------------------------------
  view.scene.environmentRotation.x=Math.PI/2;view.scene.environmentIntensity=.72;
  view.sun.shadow.normalBias=.014;view.sun.shadow.bias=-.00028;view.renderer.toneMappingExposure=.92;
  const carrier=bodies[ids.carrier],parcel=bodies[ids.parcel],chapters=chaptersOf(info);
  const x0=info.moving.map(([a])=>a),free=info.bodies[ids.carrier][3][0][1],lane=k=>record.q[x0.indexOf(free+k)];
  const track=[lane(0),lane(1),lane(2)];
  const read=(name,at)=>{const line=record.readings[name];return line[Math.min(line.length-1,Math.floor(at))]};
  function frameOf(time){return clamp(time/info.period,0,info.count-1)}
  // The slide coordinate is zero at the truck bed. The page shows the height above the lowest stop.
  const ground=record.readings.hoist.reduce((a,b)=>Math.min(a,b),0);
  function statusAt(time){
    const f=frameOf(time),i=Math.min(info.count-2,Math.floor(f)),move=k=>track[k]?track[k][i+1]-track[k][i]:0;
    return {speed:Math.hypot(read('vx',f),read('vy',f)),travel:Math.hypot(move(0),move(1))/info.period,turn:read('turn',f),load:read('load_kg',f),wheel:read('wheel_min',f),
      hoist:read('hoist',f)-ground,force:read('hoist_n',f),torque:read('torque',f)};
  }
  const target=new T.Vector3(),direction=new T.Vector3(),va=new T.Vector3(),vb=new T.Vector3(),up=new T.Vector3(),sized=new T.Vector3();
  function pose(body,at,turn){
    const b=bodies[body];p.copy(at).applyQuaternion(b.rotation).add(b.position);q.copy(b.rotation).multiply(turn);
  }
  function follow(time){
    // The camera averages the recorded position over a second, so it does not shake.
    const f=frameOf(time);target.set(0,0,0);
    for(let k=-2;k<=2;k++){const i=clamp(Math.round(f+k*2),0,info.count-1);target.x+=track[0]?track[0][i]/5:carrier.position.x/5;target.y+=track[1]?track[1][i]/5:carrier.position.y/5;target.z+=track[2]?track[2][i]/5:carrier.position.z/5}
    return target;
  }
  function draw(time){
    const f=frameOf(time);rig.set(f);
    const chapter=chapters.findLast(c=>c.time<=time+1e-5)?.action??'prepare';
    const inTruck=['strap','fold','road','unfold','unstrap'].includes(chapter),gate=['climb','raise','cross','leave_bed','lower','descend','gate_up','gate_down'].includes(chapter);
    follow(time);
    const upper=target.z>3,level=estates.length?target.z-.02:3.4;
    // Each estate is shown while the truck stands there. Between them runs the test road of the simulation.
    const lane=porter.position.y,here=estates.findLast(e=>Math.abs(lane-e.y0)<14);
    for(const e of estates)e.land.visible=e===here;
    scene.fog=here?haze:null;
    ends[0].constant=here?REACH-here.y0:1e4;ends[1].constant=here?REACH+here.y0:1e4;
    const indoors=here?T.MathUtils.smoothstep(target.x,here.front-1.5,here.front+1.5):1;
    if(here)here.land.children[0].castShadow=indoors<.5;
    // ---- camera
    const near=view.dataset.view==='detail',plan=view.dataset.view==='plan',ratio=view.clientWidth/view.clientHeight;
    let distance=near?2.6:inTruck?chapter==='road'?13:9.4:gate?6.6:plan?11:5.2,az=.9,el=plan?1.5:.62;
    if(gate||inTruck){az=-.52;el=.36}
    if(near)el=gate?.14:.24;
    // Out of doors the camera stands on the lane and faces the building.
    if(here&&!plan){az=lerp(2.5,.9,upper?1:indoors);if(!upper&&!near)distance=Math.max(distance,lerp(8.2,5.2,indoors))}
    target.z+=near?.18:gate||inTruck?.55:.45;
    if(inTruck&&!near)target.y+=1.1;
    az+=view.azimuth;el=clamp(view.elevation-.66+el,.06,1.53);
    distance/=Math.min(1,.2+.85*ratio)*(Number(view.dataset.zoom)||1);
    direction.set(Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el));
    view.camera.near=clamp(distance*.02,.03,.2);view.camera.far=distance+(here?140:70);view.camera.updateProjectionMatrix();
    view.camera.position.copy(target).addScaledVector(direction,distance);
    va.set(-direction.x,-direction.y,0).normalize();
    cut.set(va,.62-va.dot(target));sill.set(up.set(0,0,-1),(upper||here?level:0)+.16);
    view.sun.target.position.copy(target);view.sun.position.copy(target).add(up.set(3.85,-4.2,9.8));
    const span=clamp(distance*.9,3,14),cam=view.sun.shadow.camera;Object.assign(cam,{left:-span,right:span,top:span,bottom:-span});cam.updateProjectionMatrix();
    // ---- shapes
    for(const g of groups.values()){
      let n=0;
      for(const s of g.list){
        pose(s.body,s.at,s.turn);
        if(g.still){
          if(upper?p.z+s.size.z/2<level-.8:p.z-s.size.z/2>2.6)continue;
          // On the upper floor its slab hides nothing, below it is out of the way.
          if(p.distanceTo(target)>distance*1.6+s.size.length()/2+6)continue;
        }
        g.mesh.setMatrixAt(n++,m4.compose(p,q,s.size));
      }
      g.mesh.count=n;g.mesh.instanceMatrix.needsUpdate=true;
    }
    for(const w of wedges){pose(w.body,w.at,w.turn);w.mesh.position.copy(p);w.mesh.quaternion.copy(q)}
    cargo.position.copy(parcel.position);cargo.quaternion.copy(parcel.rotation);
    for(const s of straps){
      va.copy(s.a).applyQuaternion(carrier.rotation).add(carrier.position);vb.copy(s.b).applyQuaternion(parcel.rotation).add(parcel.position);
      const long=va.distanceTo(vb);s.mesh.position.copy(va).add(vb).multiplyScalar(.5);s.mesh.scale.copy(sized.set(.025,.004,long));
      s.mesh.quaternion.setFromUnitVectors(up.set(0,0,1),vb.sub(va).normalize());
    }
    for(const o of pods){
      o.group.position.set(0,0,o.low).applyQuaternion(o.body.rotation).add(o.body.position);o.group.quaternion.copy(o.body.rotation);
      const height=va.copy(o.table.position).sub(o.group.position).applyQuaternion(q.copy(o.body.rotation).invert()).z;
      o.jack.position.set(0,0,(.112+height)/2);o.jack.scale.set(.12,.11,Math.max(.004,height-.112));
      for(const [mesh,[,address,init,,axis]] of o.wheels)mesh.rotation.y=(rig.value(address)-init)*axis[1];
    }
    truck.position.copy(porter.position);truck.quaternion.copy(porter.rotation);truck.visible=!upper;
    back.setFromNormalAndCoplanarPoint(va.set(-1,0,0).applyQuaternion(porter.rotation),vb.set(cabEnd,0,0).applyQuaternion(porter.rotation).add(porter.position));
    if(truck.visible)for(const w of spin)if(w.front&&w.joint){
      turnM.makeRotationY(rig.value(w.joint[1])-w.joint[2]).setPosition(w.center[0],w.center[1],w.center[2]);
      for(const [mesh,index,matrix] of w.parts){mesh.setMatrixAt(index,part.multiplyMatrices(turnM,matrix));mesh.instanceMatrix.needsUpdate=true}
    }
    // ---- sensors
    const tick=time*10;let lo=0,hi=cloud.frame.length;while(lo<hi){const mid=lo+hi>>1;if(cloud.frame[mid]<=tick)lo=mid+1;else hi=mid}
    dots.count=lo;dots.visible=upper;
    if(record.sector.samples){
    const sample=Math.min(record.sector.samples-1,Math.floor(tick/info.scan)),{sectors}=info,line=rays.attributes.position;
    // Drawn where the frame stood when the scan was taken.
    const at=Math.min(info.count-1,Math.round(sample*info.scan*.1/info.period));
    rig.set(at);va.copy(carrier.position);const yaw=Math.atan2(2*(carrier.rotation.w*carrier.rotation.z+carrier.rotation.x*carrier.rotation.y),1-2*(carrier.rotation.y**2+carrier.rotation.z**2));
    for(let k=0;k<sectors;k++){
      const d=record.sector.data[2*k*record.sector.samples+sample]*.025,a=yaw+(k+record.sector.data[(2*k+1)*record.sector.samples+sample]/255)*2*Math.PI/sectors;
      line.setXYZ(2*k,va.x,va.y,va.z+.108);line.setXYZ(2*k+1,va.x+Math.cos(a)*d,va.y+Math.sin(a)*d,va.z+.108);
    }
    line.needsUpdate=true;beams.visible=!inTruck;rig.set(f);
    }else{beams.visible=false;dots.visible=false}
    const path=trail.attributes.position,end=Math.floor(f),step=2,start=Math.max(0,end-1190);let n=0;
    for(let i=start;i<=end&&n<600;i+=step)path.setXYZ(n++,track[0][i],track[1][i],track[2][i]+.012);
    path.needsUpdate=true;trail.setDrawRange(0,n);wake.visible=!inTruck;
    for(const {a,mesh,edge} of people){
      const i=Math.round(tick)-a.first,b=a.box[i];mesh.visible=edge.visible=!!b;
      if(b){mesh.position.set((b[0]+b[3])/2000,(b[1]+b[4])/2000,(b[2]+b[5])/2000);mesh.scale.set((b[3]-b[0])/1000,(b[4]-b[1])/1000,(b[5]-b[2])/1000);edge.position.copy(mesh.position);edge.scale.copy(mesh.scale)}
    }
    view.dataset.chapter=chapter;view.dataset.recordFrame=String(Math.round(f));
    view.renderFrame(target);
  }
  // Share the displayed pose and GL context. Allocate sensor resources only on demand.
  let lenses,scanner,hidden;
  const sizeOfFrame=info.load.frame;
  function capture(canvases,index){
    if(signal.aborted)return null;
    lenses??=cameraRig(view.renderer,scene,()=>({
      ...carrier.position,yaw:bearing(carrier.rotation),z:carrier.position.z+.28,
      along:sizeOfFrame[0]/2+.04,across:sizeOfFrame[1]/2+.04
    }),signal,hide=>{
      // The trajectory, point cloud, range rays and diagnostic overlays are not obstacles.
      if(hide){
        hidden=[dots,beams,wake,...people.map(p=>p.edge)].filter(o=>o.visible);
        hidden.forEach(o=>{o.visible=false});
      }else hidden.forEach(o=>{o.visible=true});
    });
    return lenses(canvases,index);
  }
  function scanAt(time,virtual){
    if(!virtual)return recordedScan(record,time);
    scanner??=virtualScanner(info.shapes,bodies,carrier);
    return scanner(Number(view.dataset.time));
  }
  const detail={capture,scanAt,rangeSamples:record.sector.samples,duration:info.seconds,chapters,statusAt,record:{name:info.name,src:info.src,dst:info.dst,kit:info.kit,success:info.success,halted:info.halted,termination:info.termination,
    stage:info.stage,engine:info.engine,seconds:info.seconds,load:info.load,metrics:info.metrics,road:info.road},cautions:info.cautions};
  return {info:detail,draw};
}
