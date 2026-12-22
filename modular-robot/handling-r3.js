// Playback of measured local R3 cycles. A free payload and individual motor
// joints come from the same clock. No tween transfers the load to a new body.
import * as T from './three.module.min.js';
import {productShell} from './study-v126.js?v=1226';
import {lightPayload} from './catalog-finish.js?v=1226';
import {illuminate,loadSurfaces,surface} from './surfaces.js';
import {fleet,rearMotion} from './move-v123.js?v=r2';
import {buildTruck,loadModel} from './truck-v122.js';
import {finishTruck} from './vehicle-finish.js';
const base='/modular-robot/journey/handling-r3/';
const {sin,cos,PI}=Math;
const {clamp,lerp}=T.MathUtils;
const half=PI/2;
async function unpack(run,signal) {
  const response=await fetch(base+run.file,{signal});
  if(!response.ok)throw Error('No cycle record');
  const buf=await response.arrayBuffer();
  const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!==run.digest)throw Error('Cycle digest mismatch');
  const raw=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const n=new DataView(raw).getUint32(0,true);
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n)));
  const data=new Float32Array(raw,4+n);
  if(meta.row.key!==run.key||data.length!==meta.poses*meta.stride)throw Error('Wrong recording');
  return {meta,data};
}
function rig(meta,scene) {
  const groups=[scene],bodies={},points=[],bridges=[];
  const cube=new T.BoxGeometry(1,1,1);
  const barrel=new T.CylinderGeometry(1,1,1,32);
  const paint=(color,metalness=.25,roughness=.38)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
  const ink=paint(0x272f37,.47),trim=paint(0x555d62,.64),alloy=paint(0xb2bbc0,.73,.32);
  const accent=paint(0xd56920,.48,.34),fair=paint(0xe4e3de,.23,.27),tyre=paint(0x252627,.08,.68);
  const dark=paint(0x131820,.39,.21),silver=paint(0xe0e2e2,.71,.27);
  function part(root,name,geo,mat,x,y,z,w,l,h) {
    const q=new T.Mesh(geo,mat);q.name=name;
    q.castShadow=q.receiveShadow=true;
    q.position.set(x,y,z);q.scale.set(w,l,h);root.add(q);return q;
  }
  function box(root,name,mat,...p){return part(root,name,cube,mat,...p)}
  for(const [name,parent,x,y,z,joints] of meta.bodies){
    const q=new T.Group();q.name=name;q.position.set(x,y,z);
    groups[parent].add(q);bodies[name]=q;groups.push(q);
    if(joints.length)points.push({q,home:q.position.clone(),axes:joints.map(([mode,index,i,j,k])=>
       ({mode,index:index+2,vec:new T.Vector3(i,j,k)}))});
  }
  for(const [name,parent,a,b,c,x,y,z] of meta.solids){
    const g=groups[parent],n=Number(name.slice(-1));
    if(/^(tread|rubber_roller)/.test(name)) {
      const deck=name.startsWith('rubber'),r=x;
      const w=deck?.042:.052;
      const band=(title,m,radius,width,v=0)=>{
        const obj=part(g,title,barrel,m,deck?v:0,deck?0:v,0,radius,width,radius);
        if(deck)obj.rotation.z=half;
      };
      band(name,tyre,r,w);
      for(const side of [-1,1]){
        band('rim',alloy,r*.69,.005,side*(w/2));
        band('hub',ink,r*.48,.006,side*(w/2+.003));
        band('spindle',accent,r*.22,.004,side*(w/2+.007));
      }
      for(let i=0;i<12;i++){
        const angle=2*PI*i/12;
        const q=box(g,'tread groove',dark,deck?0:r*.99*sin(angle),deck?r*.99*sin(angle):0,r*.99*cos(angle),deck?w*.92:.003,deck?.003:w*.92,.0007);
        if(deck)q.rotation.x=-angle;else q.rotation.y=angle;
      }
      const fork=g.parent;
      for(const sign of [-1,1])box(fork,'bearing',trim,deck?.030*sign:0,deck?0:.033*sign,.022,deck?.007:.039,deck?.032:.007,.061);
      continue;
    }
    const mat=/^(rubber|lidar_window|camera|side_optic|range_head)/.test(name)?dark:
      /^(land3|rackpinion|padpost|hub|extension_|crown|arch)/.test(name)?accent:
      /^(upright|rack|telescoping|land|outer_guide|slides)/.test(name)?alloy:
      /^(side_|rollmotor|rear_cross|housing|mount|energy_)/.test(name)?fair:
      /^(nose_eye|laser|forkbar)/.test(name)?ink:trim;
    box(g,name,mat,a,b,c,x*2,y*2,z*2);
    if(name.startsWith('housing')||name.startsWith('rollmotor')){
      const sign=name.includes('-1_')?-1:1;
      for(const off of [-.74,.74]){
        box(g,'seam',ink,a,b,c+z*off,x*2.015,y*2.01,.004);
      }
      box(g,'indicator',accent,a+sign*(x+.0008),b,c+.011,.002,.045,.009);
      for(let j=0;j<4;j++)box(g,'vent',ink,a+sign*(x+.0009),b,c-.007-j*.006,.002,.051,.002);
    }
    if(/^side_[lr]$/.test(name)) {
      const side=name.endsWith('r')?1:-1;
      for(const sign of [-1,1])box(g,'track',trim,a+sign*x,b,c,.003,y*1.996,.018);
      box(g,'spine',ink,0,b,c+z,.032,y*1.96,.004);
      for(let v=-1;v<.79;v+=.22)box(g,'stud',silver,side*(x+.002),v,c,.003,.006,.006);
      box(g,'nose',ink,0,.890,.16,.083,.014,.072);
    }
    if(name.startsWith('side_optic')){
      for(const side of [-1,1])box(g,'optic rim',accent,a+side*x,b,c+z-.009,.002,.018,.012);
    }
    if(name.startsWith('energy_')){
      box(g,'lid',ink,a,b,c+z+.001,x*1.86,y*1.9,.004);
      for(let j=0;j<7;j++)box(g,'ribs',trim,a,b-.061+j*.020,c+z+.003,x*1.25,.003,.003);
    }
  }
  // The servo's sliding link is a graphical section between real joint ends.
  // It is part of the actuator lumped into the slide, not a fixture on the load.
  for(let i=0;i<4;i++){
    const side=i%2?1:-1,col=bodies['column'+i];
    for(const upper of [true,false]){
      const end=bodies[(upper?'jaw':'foot')+i],dz=upper?.043:.014;
      const support=box(col,'bearing carriage',ink,-side*.074,0,0,.027,.094,upper?.036:.019);
      const shank=box(col,'integral slide',upper?silver:trim,0,0,0,1,.054,upper?.023:.015);
      const stripe=box(col,'traveller',accent,0,0,0,1,.022,.002);
      bridges.push(()=>{
        const a=end.position.x+side*(upper?.064:.149),b=-side*.074;
        const z=end.position.z+dz;support.position.z=z;
        shank.position.set((a+b)/2,0,z);shank.scale.x=Math.abs(b-a)+.002;
        stripe.position.set((a+b)/2,0,z+(upper?.0115:.0075));stripe.scale.x=shank.scale.x*.66;
      });
    }
    const group=bodies['steer'+i];
    if(bodies.hoist0)box(group,'drive spindle',alloy,0,0,.064,.04,.04,.013);
    else box(group,'drive spindle',alloy,0,0,.070,.04,.04,.019);
  }
  const qa=new T.Quaternion(),qb=new T.Quaternion();
  function pose(data,a,b,u) {
    for(const {q,home,axes} of points){
      q.position.copy(home);q.quaternion.identity();
      for(const {mode,index,vec} of axes){
        const l=a+index,r=b+index;
        if(mode===0) {
          q.position.set(lerp(data[l],data[r],u),lerp(data[l+1],data[r+1],u),lerp(data[l+2],data[r+2],u));
          qa.set(data[l+4],data[l+5],data[l+6],data[l+3]).normalize();
          qb.set(data[r+4],data[r+5],data[r+6],data[r+3]).normalize();
          q.quaternion.slerpQuaternions(qa,qb,u);
        } else if(mode===2)q.position.addScaledVector(vec,lerp(data[l],data[r],u));
        else if(mode===3)q.quaternion.setFromAxisAngle(vec,lerp(data[l],data[r],u));
        else throw Error('Unsupported joint');
      }
    }
    for(const f of bridges)f();
  }
  return {bodies,pose};
}

// All transforms below operate on the view. They do not command the mechanism.
function backdrop(scene,renderer,meta){
  illuminate(scene,renderer);
  const daylight=0xf3f2ef;
  scene.background=new T.Color(daylight);
  scene.fog=new T.Fog(daylight,9,23);
  const fill=new T.HemisphereLight(0xfffef8,0xc7c4bd,1.42);fill.position.set(0,0,1);
  const sun=new T.DirectionalLight(0xfffaf1,2.42);
  sun.position.set(4,-3,9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-5.4,right:5.4,top:5.4,bottom:-5.4,near:.3,far:21});
  sun.shadow.normalBias=.0015;sun.shadow.bias=-.00017;sun.shadow.radius=2;
  const rim=new T.DirectionalLight(0xfffefa,.87);rim.position.set(-4,2,3);
  scene.add(fill,sun,sun.target,rim);
  const g=new T.PlaneGeometry(64,64);
  const uv=g.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*64,uv.getY(i)*64);
  const paving=surface('paving','#e4e1dd',1);
  paving.color.set(0xe9e6e1);paving.normalScale?.multiplyScalar(.24);
  const plane=new T.Mesh(g,paving);
  plane.position.z=-.0001;plane.receiveShadow=true;scene.add(plane);
  const lines=[];
  for(let i=-14;i<=14;i+=2)lines.push(i,-14,.00025,i,14,.00025,-14,i,.00025,14,i,.00025);
  const grid=new T.BufferGeometry();grid.setAttribute('position',new T.Float32BufferAttribute(lines,3));
  scene.add(new T.LineSegments(grid,new T.LineBasicMaterial({color:0x656668,opacity:.145,transparent:true,depthWrite:false})));
  // Floor markings indicate the selected final footprint, not a physical mat.
  const floor=new T.Group(),outline=new T.MeshBasicMaterial({color:0xa45024,opacity:.8,transparent:true,depthWrite:false});
  const side=meta.half+.045,face=meta.row.id===47?.7205:meta.shapeDepth/2;
  for(const x of [-1,1])for(const y of [-1,1]){
    for(const j of [0,1]){
      const q=new T.Mesh(new T.PlaneGeometry(j?.012:.102,j?.102:.012),outline);
      q.position.set(x*(side-(j?0:.045)),y*(face+.035-(j?.045:0)),.00095);floor.add(q);
    }
  }
  floor.position.set(0,-meta.row.goal,0);scene.add(floor);
  return {sun,floor,plane};
}
function divide(mat) {
  const cells=Array.isArray(mat)?mat:[mat];return cells.filter(Boolean);
}
function clearScene(scene){
  const materials=new Set(),geometries=new Set();
  scene.traverse(node=>{
    if(node.isInstancedMesh)node.dispose();
    if(node.isLight)node.shadow?.dispose();
    if(node.geometry)geometries.add(node.geometry);
    for(const x of divide(node.material))materials.add(x);
  });
  for(const g of geometries)g.dispose();
  for(const m of materials)m.dispose();
  scene.clear();
}
function fitTruck(result,bytes,view,meta) {
  const model=buildTruck(bytes,surface('enamel')),truck=model.truck;
  const def=fleet[meta.slot],open=rearMotion(model,def.sill,false);
  finishTruck(truck);open(1);
  truck.rotation.z=-half;truck.position.set(0,meta.lip+def.sill,0);
  const shell=new T.Plane(),deck=new T.Plane(new T.Vector3(0,0,-1),def.deck+.003);
  const near=new T.Plane(new T.Vector3(0,1,0),-meta.lip-3.24);
  const cuts=new Map();
  truck.traverse(q=>{
    if(!q.material)return;
    if(q.userData.wholeLeaf){
      if(!cuts.has(q.material))cuts.set(q.material,q.material.clone());
      q.material=cuts.get(q.material);
    }
    q.material.clipIntersection=true;q.material.clipShadows=true;
    q.material.clippingPlanes=q.userData.wholeLeaf?[shell,near]:[shell,deck,near];
  });
  view.scene.add(truck);
  result.cut=(eye,active)=>{
    // Local clipping with clipIntersection retains the far wall AND floor.
    const sign=Math.sign(eye.x)||1;
    shell.set(new T.Vector3(-sign,0,0),active?-.22:100);
  };
  result.truck=truck;
}
export async function mount(canvas,run,signal) {
  const {meta,data}=await unpack(run,signal);
  const [main,aux,vehicle]=await Promise.all([productShell(meta.source,signal),
    meta.mate?productShell(meta.mate,signal):null,meta.slot?loadModel(meta.slot,signal,'v124'):null,loadSurfaces()]);
  signal.throwIfAborted();
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.008,65);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:false,alpha:false,powerPreference:'low-power'});
  const view={scene,camera,renderer};
  renderer.localClippingEnabled=true;renderer.setPixelRatio(Math.min(1.9,devicePixelRatio||1));
  camera.up.set(0,0,1);
  const kit=rig(meta,scene),{bodies}=kit;
  // The closed cover hides 744 springs and 744 inner pockets. Keep every
  // exterior seam and the original source material, mass and physics poses.
  const bedding=meta.row.id===10?main:aux;
  bedding?.traverse(node=>{
    if(!node.isMesh||!node.name.startsWith('F010-'))return;
    const id=Number(node.name.slice(5));
    if(id>=116&&id<=1603)node.visible=false;
  });
  main.position.z=meta.source.height*.5;bodies.load.add(main);
  if(aux){aux.position.z=meta.mate.height*.5;bodies.secondary.add(aux)}
  lightPayload(view,signal,bodies.load);
  const wall=new T.Plane(new T.Vector3(0,1,0),0);
  const localMats=new Set();
  scene.traverse(q=>{for(const mat of divide(q.material))localMats.add(mat)});
  for(const m of localMats){m.clippingPlanes=[wall];m.clipShadows=true}
  const ground=backdrop(scene,renderer,meta);
  if(meta.slot)fitTruck(kit,vehicle,view,meta);
  const {stride,poses,nq}=meta;
  const center=new T.Vector3(),eye=new T.Vector3(),sole=new T.Vector3(),spine=new T.Vector3();
  const frame=bodies.frame,load=bodies.load;
  const orbit={yaw:0,pitch:0,zoom:1};
  let index=0,cutaway=false,last=null;
  let time=0,mode='follow',running=true;

  function position(t) {
    let l=0,h=poses-1;
    while(l+1<h){const j=(l+h)>>1;if(data[stride*j]<=t)l=j;else h=j}
    // The public rows are Float32, the declared duration is decimal.
    // Select the stored terminal state on exact end even if the last float rounded up.
    if(t>=data[stride*h]||t>=meta.row.duration-1e-6)l=h;
    index=l;
    const a=l*stride,b=h*stride,ratio=b===a?0:clamp((t-data[a])/(data[b]-data[a]),0,1);
    kit.pose(data,a,b,ratio);scene.updateMatrixWorld(true);
    const n=a+2+nq;
    const f=data.subarray(n,n+16);
    const sum=start=>f[start]+f[start+1]+f[start+2]+f[start+3];
    return {phase:meta.phases[data[a+1]],time:t,slot:meta.slot,
      toes:Array.from(f.subarray(0,4)),touch:Array.from(f.subarray(4,8)),wheel:sum(8),deck:sum(12),
      lift:load.position.z*1000,x:load.position.x,y:load.position.y,base:frame.position.y,angle:data[n+16],index:l};
  }
  function paint() {
    if(!running)return;
    const close=mode==='grip',wide=mode==='area';
    const aboard=meta.slot?clamp((frame.position.y-meta.lip+1.95)/.96,0,1):0;
    const h=meta.source.height+(meta.mate?.height??0),r=meta.half;
    const aspect=Math.min(1.55,camera.aspect);
    const y=frame.position.y,z=frame.position.z;
    const active=last?.phase||'zero';
    const chassis=bodies.foot1;
    chassis.getWorldPosition(sole);
    bodies.column1.getWorldPosition(spine);

    let az=meta.row.id===47?1.04:.8,el=.44+.08*(h<1),dist;
    if(close){
      center.copy(sole).lerp(spine,.45);
      center.z=sole.z+.042;
      el=.18;az=.22;
      if(meta.mode!=='lid')center.x-=.042;
      dist=Math.max(.82,1.16/aspect);
      wall.constant=-spine.y+.046;
    }else{
      wall.constant=40;
      const sep=Math.max(0,load.position.y-y), span=sep+1.21+meta.shapeDepth/2;
      center.copy(load.position);center.y-=.51*sep+.12;
      center.z+=Math.max(bodies.hoist0?.66:.32,h*.41);
      if(meta.slot){
        const v=clamp(z/1.12,0,1);
        az=lerp(az,1.19,Math.max(aboard,.28*v));el=lerp(el,.315,v);
        center.z=Math.max(center.z,z+.54);
        center.z-=.38*v;
      }
      const viewHeight=Math.max(h,.75,bodies.hoist0?1.6:0)+z;
      dist=Math.max(3.6,(viewHeight+span*.38)*1.82,(span*.82+r*1.24+.65)*1.91/aspect);
      if(wide){
        center.set(0,meta.slot?.55:-1.51,meta.slot?1.0:.70);
        dist=Math.max(meta.slot?11:7.5,(meta.slot?18.3:11.3)/aspect);
        az=1.03;el=.53;
      } else if(mode==='carrier'){
        center.copy(frame.position);center.z+=.44;center.y+=.05;
        dist=Math.max(4.,6.5/aspect);el=.35;az=1.26;
      }
    }
    const ang=az+orbit.yaw,alt=clamp(el+orbit.pitch,.035,1.505);
    eye.set(sin(ang)*cos(alt),-cos(ang)*cos(alt),sin(alt)).multiplyScalar(dist*(close?1:1.20)/orbit.zoom).add(center);
    camera.position.copy(eye);camera.lookAt(center);
    camera.near=close?.002:.016;camera.updateProjectionMatrix();
    cutaway=!!meta.slot&&(aboard>.12||wide);
    kit.cut?.(eye,cutaway);
    if(kit.truck)kit.truck.visible=!close||aboard>.12;
    ground.sun.target.position.copy(center);ground.sun.position.set(3.1,-3.6,8.5).add(center);
    renderer.render(scene,camera);
    canvas.dataset.phase=active;canvas.dataset.sample=String(index);
  }
  function update(t,which=mode){
    if(!running)return;
    time=clamp(t,0,meta.row.duration);
    if(which!==mode){mode=which;orbit.yaw=orbit.pitch=0;orbit.zoom=1}
    last=position(time);paint();
    return {...last,cutaway};
  }
  const resize=()=>{
    if(!running)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(w<2||h<2)return;
    renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();paint();
  };
  let drag=null;
  const opts={signal};
  canvas.addEventListener('pointerdown',e=>{
    if(e.target!==canvas||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,e.pointerId];
  },opts);
  canvas.addEventListener('pointermove',e=>{
    if(!drag||drag[2]!==e.pointerId)return;
    orbit.yaw-=.006*(e.clientX-drag[0]);orbit.pitch+=.005*(e.clientY-drag[1]);
    if(mode==='grip')orbit.yaw=clamp(orbit.yaw,-1.36,1.16);
    drag[0]=e.clientX;drag[1]=e.clientY;paint();
  },opts);
  const end=()=>{drag=null};
  for(const k of ['lostpointercapture','pointerup','pointercancel'])canvas.addEventListener(k,end,opts);
  const ro=new ResizeObserver(resize);
  function dispose(){
    if(!running)return;
    running=false;ro.disconnect();clearScene(scene);renderer.dispose();
  }
  signal.addEventListener('abort',dispose,{once:true});
  update(0);ro.observe(canvas);resize();
  return {update,dispose,shots:meta.shots,orbit,
    zoom(x){orbit.zoom=x===0?1:clamp(x,.54,3.5);if(x===0)orbit.yaw=orbit.pitch=0;paint();return orbit.zoom},
    rotate(d){orbit.yaw+=d;paint()}};
}
