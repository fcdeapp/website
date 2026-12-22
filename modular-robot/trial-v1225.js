// A renderer for an offline MuJoCo record. Does not run an autonomy policy.
// Synthetic fixtures are displayed as a cutaway. Private rooms are not shipped.
import * as T from "./three.module.min.js";
import {bindRig,verifyRig,measuredRay,envelope,q4} from "./rig-v1225.js";
const base="/modular-robot/journey/v1225/";
const color={
  wall:0xc9cbd1,ground:0xdde0e5,pin:0xd88c3d,crate:0x98765a,rim:0xebad5c,
  case:0x806148,desk:0xe7e2da,screen:0x333e52,vanfloor:0xa0a7b1,glass:0x68778f,window:0x27394f,
  cab:0xf9f9f8,tyre:0x252734,bridge:0x777d89,frame:0x424956,pod:0x55749a,slider:0x7285a6
};
function drawTools(scene){
  const rm=new Set();
  const own=obj=>{rm.add(obj);return obj};
  const box=own(new T.BoxGeometry(2,2,2));
  const geo={box,sphere:own(new T.SphereGeometry(1,14,10)),
    cylinder:own(new T.CylinderGeometry(1,1,2,22).rotateX(Math.PI/2))};
  const ordinary=(hex,opacity=1)=>own(new T.MeshStandardMaterial({color:hex,roughness:.72,
    opacity,depthWrite:opacity===1,transparent:opacity<1}));
  const flat=(hex,opacity=1)=>own(new T.MeshBasicMaterial({color:hex,opacity,transparent:opacity<1,
    depthWrite:opacity===1,side:T.DoubleSide}));
  const append=x=>{scene.add(x);return x};
  const batch=(g,m,n)=>{
    const o=append(own(new T.InstancedMesh(g,m,n)));
    o.frustumCulled=false;
    o.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return o;
  };
  function lines(size,c,alpha){
    const geom=own(new T.BufferGeometry());
    geom.setAttribute("position",new T.BufferAttribute(new Float32Array(size*6),3));
    const mat=own(new T.LineBasicMaterial({color:c,opacity:alpha,transparent:true,depthWrite:false}));
    const seg=append(new T.LineSegments(geom,mat));
    seg.frustumCulled=false;
    seg.renderOrder=3;
    return {start(){geom.setDrawRange(0,0)},
      add(coords){geom.attributes.position.array.set(coords,geom.drawRange.count*3);geom.drawRange.count+=2},
      finish(){geom.attributes.position.needsUpdate=true},seg};
  }
  return {geo,ordinary,flat,batch,lines,own,append,dispose:()=>rm.forEach(o=>o.dispose())};
}

function display(canvas,meta,stream){
  const rig=bindRig(meta,stream);
  const device=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"low-power",alpha:false});
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(35,1,.016,105);
  camera.up.set(0,0,1);
  const bg=0xf1f2f4;
  scene.background=new T.Color(bg);
  scene.fog=new T.Fog(bg,5,12);
  const sun=new T.DirectionalLight(0xfff4e7,2.06);sun.position.set(-4,-4,7);
  const back=new T.DirectionalLight(0xdae5ff,1.1);back.position.set(2,4,2);
  scene.add(sun,back,new T.HemisphereLight(0xffffff,0xe3ebfc,1.65));
  const {own,geo,ordinary,flat,batch,lines,append,dispose}=drawTools(scene);
  const ref=new T.GridHelper(36,72,0xbec4cf,0xcfd3db);
  own(ref.geometry);own(ref.material);ref.rotation.x=Math.PI/2;
  ref.material.transparent=true;ref.material.opacity=.78;ref.material.depthWrite=false;
  scene.add(ref);
  const groups=new Map();
  for(const [id,tag,kind,half,off,quat] of meta.shapes){
    const k=tag+kind;
    const e=groups.get(k)??{tag,kind,list:[]};
    const [x,y]=half;
    const size=kind==="cylinder"?[x,x,y]:kind==="sphere"?[x,x,x]:half;
    e.list.push({id,off:new T.Vector3(...off),q:q4(quat),size:new T.Vector3(...size)});
    groups.set(k,e);
  }
  for(const g of groups.values()){
    const opacity={glass:.15,wall:.42,slider:.66,window:.9}[g.tag]??1;
    g.mesh=batch(geo[g.kind],ordinary(color[g.tag],opacity),g.list.length);
    if(opacity<1)g.mesh.renderOrder=1;
  }
  const actors=meta.actors.map(a=>{
    const shell=append(new T.Mesh(geo.box,flat(a.ped?0xd45743:0xb34620,.24)));
    const edge=append(new T.LineSegments(own(new T.EdgesGeometry(geo.box)),
      own(new T.LineBasicMaterial({color:0x963922,transparent:true,opacity:.85}))));
    return {a,shell,edge};
  });
  const shadow=flat(0x414657,.13);
  const shadows=["carrier","parcel","porter"].map(name=>{
    const o=append(new T.Mesh(own(new T.PlaneGeometry(1,1)),shadow));o.renderOrder=0;
    return {name,o};
  });
  const beams=lines(64,0x3472b0,.35),highlight=lines(1,0xb0390d,1),trail=lines(150,0x32476d,.65);
  const dots=batch(geo.sphere,flat(0x1f5997),64);
  const selected=append(new T.Mesh(geo.sphere,flat(0xe14d18)));
  const cm=new T.Matrix4(),pos=new T.Vector3(),rot=new T.Quaternion(),tip=new T.Vector3(),
    aim=new T.Vector3(),offset=new T.Vector3(),size=new T.Vector3(),identity=new T.Quaternion();
  const mark=(p,r)=>cm.compose(p,identity,size.setScalar(r));
  const ctr=rig.bodies[meta.keys.carrier],truck=rig.bodies[meta.keys.porter];
  function draw(f,sector,mode,angle,tilt,showBeams){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(width<1||height<1)return;
    const ratio=Math.min(1.55,window.devicePixelRatio||1);
    if(Math.floor(width*ratio)!==canvas.width||Math.floor(height*ratio)!==canvas.height){
      device.setPixelRatio(ratio);device.setSize(width,height,false);
    }
    rig.set(f.t);
    const vehicle=f.truck;
    const follow=vehicle?truck:ctr;
    const top=mode==="plan",detail=mode==="detail";
    const wide=vehicle&&!detail;
    const base=vehicle?truck.position.z+.815:ctr.position.z;
    aim.copy(follow.position);
    if(vehicle)aim.add(offset.set(2.4,0,1.18).applyQuaternion(truck.rotation));
    else aim.z+=.23;
    if(detail&&vehicle)aim.copy(ctr.position).add(offset.set(0,0,.29));
    const span=wide?8.9:detail?1.79:4.55;
    camera.aspect=width/height;
    const distance=span/(2*Math.tan(Math.PI*camera.fov/360)*Math.min(1.28,camera.aspect+.15));
    const inc=top?Math.PI/2-.0001:tilt;
    offset.set(Math.cos(angle)*Math.cos(inc),Math.sin(angle)*Math.cos(inc),Math.sin(inc));
    camera.position.copy(aim).addScaledVector(offset,distance);
    camera.lookAt(aim);camera.updateProjectionMatrix();
    scene.fog.near=distance+span*.55;scene.fog.far=distance+span*1.32;
    ref.position.set(Math.round(aim.x),Math.round(aim.y),base-.018);
    for(const {mesh,list,tag} of groups.values()){
      const floor=tag==="ground",ghost=tag==="glass"||tag==="wall"||tag==="slider";
      let n=0;
      for(const g of list){
        const b=rig.bodies[g.id];
        pos.copy(g.off).applyQuaternion(b.rotation).add(b.position);
        rot.copy(b.rotation).multiply(g.q);
        // Hide the other floor. Preserve every displayed part's actual scale.
        if(pos.distanceTo(aim)>span*2.25+g.size.length())continue;
        if((floor||ghost||tag==="pin")&&pos.z-g.size.z>base+1.7)continue;
        if((floor||ghost)&&pos.z+g.size.z<base-.37)continue;
        if((ghost||floor)&&base>2.7&&pos.z<2.7)continue;
        mesh.setMatrixAt(n++,cm.compose(pos,rot,g.size));
      }
      mesh.count=n;mesh.instanceMatrix.needsUpdate=true;
    }
    for(const {a,shell,edge} of actors){
      const [x,y,z,X,Y,Z]=envelope(a,f.t);
      shell.position.set((x+X)/2000,(y+Y)/2000,(z+Z)/2000);
      shell.scale.set((X-x)/2000,(Y-y)/2000,(Z-z)/2000);
      edge.scale.copy(shell.scale);edge.position.copy(shell.position);
      shell.visible=edge.visible=base<=1.9&&shell.position.distanceTo(aim)<span*1.55;
    }
    // Shadow footprints are visual guides, independent of the collision model.
    for(const {name,o} of shadows){
      const b=rig.bodies[meta.keys[name]];
      const van=name==="porter";
      o.position.copy(b.position);
      if(van)o.position.add(offset.set(2.58,0,0).applyQuaternion(b.rotation));
      o.visible=Math.abs(o.position.z+(van ? .815 : 0)-base)<.24;
      o.position.z=base+.004;
      o.quaternion.copy(b.rotation);
      o.scale.set(...(van?[5.3,1.72,1]:name==="carrier"?[.68,.53,1]:meta.set==="joint_desk"?[1.04,.52,1]:[.96,.24,1]));
    }
    const viewBeams=showBeams&&!f.stale;
    beams.start();highlight.start();selected.visible=false;
    let count=0;
    if(viewBeams)for(let j=0;j<f.cm.length;j++){
      const ray=measuredRay(meta,f,j);
      if(!ray)continue;
      (j===sector?highlight:beams).add(ray);
      tip.fromArray(ray,3);
      if(j===sector){
        selected.visible=true;
        selected.position.copy(tip);
        selected.scale.setScalar(span*.009);
      }else dots.setMatrixAt(count++,mark(tip,span*.0042));
    }
    if(selected.visible)selected.position.applyQuaternion(follow.rotation).add(follow.position);
    // Lines and instanced dots remain sensor-local. The selected marker is a
    // single mesh, so reset it separately at each readout.
    for(const o of [beams.seg,highlight.seg,dots]){
      o.position.copy(follow.position);o.quaternion.copy(follow.rotation);
    }
    beams.finish();highlight.finish();
    dots.count=count;dots.instanceMatrix.needsUpdate=true;
    trail.start();
    const offsetQ=meta.body[vehicle?meta.keys.porter:meta.keys.carrier][3][0][1];
    for(let j=Math.max(1,f.t-149);j<=f.t;j++){
      const k=j*meta.stride+offsetQ,u=k-meta.stride;
      const z=vehicle ? .027 : .032;
      trail.add([stream[u],stream[u+1],stream[u+2]+z,stream[k],stream[k+1],stream[k+2]+z]);
    }
    trail.finish();
    device.render(scene,camera);
    canvas.dataset.stateTick=String(f.t);
  }
  return {draw,close(){dispose();device.dispose()}};
}

const sha=async buffer=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buffer)),
  b=>b.toString(16).padStart(2,"0")).join("");
const shared=new Map();
function rigData(source){
  const desk=source==="joint_desk";
  if(!desk&&source!=="contour_recheck")throw Error("Unknown recording");
  if(!shared.has(source))shared.set(source,(async()=>{
    const read=async n=>{
      const r=await fetch(base+(desk?"desk/":"")+n);
      if(!r.ok)throw Error("Recording unavailable");
      return r;
    };
    const [meta,file]=await Promise.all([read("rig.json").then(r=>r.json()),read("motion.bin").then(r=>r.arrayBuffer())]);
    if(meta.src!==(desk?"apgujeong":"onebailey")||meta.dst!==(desk?"bangbae_grand_xi":"towerpalace")||meta.set!==source||
       meta.count!==(desk?9508:11008)||meta.fingerprint!==await sha(file))throw Error("Unmatched rig");
    const stream=new Float32Array(file);
    verifyRig(meta,stream);
    return {meta,stream};
  })().catch(e=>{shared.delete(source);throw e}));
  return shared.get(source);
}

if(!customElements.get("deulso-trace"))customElements.define("deulso-trace",class extends HTMLElement{
  connectedCallback(){
    this.life?.abort();
    const controller=this.life=new AbortController(),signal=controller.signal;
    const canvas=document.createElement("canvas");
    canvas.setAttribute("aria-hidden","true");
    canvas.style.cssText="display:block;width:100%;height:100%;touch-action:pan-y;";
    this.replaceChildren(canvas);
    let dragging;
    this.tilt=.86;this.angle=-.89;
    canvas.addEventListener("pointerdown",e=>{
      dragging={id:e.pointerId,x:e.clientX,y:e.clientY,angle:this.angle,tilt:this.tilt};
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor="grabbing";
    },{signal});
    canvas.addEventListener("pointermove",e=>{
      if(!dragging||dragging.id!==e.pointerId)return;
      this.angle=dragging.angle-(e.clientX-dragging.x)/125;
      this.tilt=Math.min(1.38,Math.max(.26,dragging.tilt+(e.clientY-dragging.y)/150));this.paint();
    },{signal});
    canvas.addEventListener("lostpointercapture",()=>{dragging=null;canvas.style.cursor="grab"},{signal});
    this.ro=new ResizeObserver(()=>this.paint());this.ro.observe(this);
    const failure=()=>{if(!signal.aborted)this.dispatchEvent(new Event("trace-error"))};
    canvas.addEventListener("webglcontextlost",failure,{signal});
    rigData(this.dataset.source).then(({meta,stream})=>{
      if(signal.aborted)return;
      if(![meta.sensorSummary,meta.sensorSeries].includes(this.dataset.digest))throw Error("Mismatched sensors");
      this.exhibit=display(canvas,meta,stream);
      this.paint();
      this.dispatchEvent(new Event("trace-ready"));
    }).catch(failure);
  }
  renderFrame(f,sector,mode,ray){
    this.sample=[f,sector,mode,ray];
    this.paint();
  }
  paint(){
    if(!this.exhibit||!this.sample)return;
    const [frame,sector,mode,ray]=this.sample;
    this.exhibit.draw(frame,sector,mode,this.angle,this.tilt,ray);
  }
  disconnectedCallback(){
    this.life?.abort();this.ro?.disconnect();
    this.exhibit?.close();this.exhibit=null;
    this.replaceChildren();
  }
});
