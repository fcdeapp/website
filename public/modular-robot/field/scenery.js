// Only the display accesses CAD and architectural meshes. None are planner input.
import * as T from '../three.module.min.js';
import {surface,loadSurfaces} from '../surfaces.js';
import {productShell} from '../study-v126.js?v=1230final';
import {rollingPod} from '../cargo-v1225.js?v=1230final';
import {loadModel,buildTruck} from '../truck-v122.js';
import {finishTruck} from '../vehicle-finish.js';
import {exteriorData} from '../site-v060.js?v=1230final';
import {estateLayer} from '../estate-v1230.js?v=1230surface2';
import {PI,offset,clamp,doorway} from './geom.js';
const base='/modular-robot/journey/';
const up=new T.Vector3(0,0,1);
function group(root){
  const obj=new T.Group();root.add(obj);return obj;
}
function slab(root,mat,x,y,z,l,w,h,a=0){
  const block=new T.Mesh(new T.BoxGeometry(),typeof mat==='number'?new T.MeshStandardMaterial({color:mat,roughness:.73}):mat);
  block.position.set(x,y,z);block.scale.set(l,w,h);block.rotation.z=a;
  block.castShadow=block.receiveShadow=true;root.add(block);return block;
}
function release(root){
  root.removeFromParent();
  root.traverse(o=>{
    if(o.userData.ownedElsewhere)return;
    o.geometry?.dispose();
    if(o.isInstancedMesh)o.dispose();
    if(o.material)for(const m of [o.material].flat())m.dispose();
  });
}
function shade(root,x,y,w,d){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=96;
  const c=canvas.getContext('2d'),grad=c.createRadialGradient(48,48,6,48,48,48);
  grad.addColorStop(0,'rgba(24,19,13,.36)');grad.addColorStop(.63,'rgba(24,19,13,.20)');grad.addColorStop(1,'rgba(24,19,13,0)');
  c.fillStyle=grad;c.fillRect(0,0,96,96);
  const map=new T.CanvasTexture(canvas);
  const obj=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  obj.material.addEventListener('dispose',()=>map.dispose());
  obj.position.set(x,y,.004);root.add(obj);
}
async function fetchAsset(file,signal,binary){
  const r=await fetch(base+file,{signal});
  if(!r.ok)throw Error('asset');
  return binary?r.arrayBuffer():r.json();
}
function layer(root,boxes,material,color,cast=true){
  if(!boxes.length)return;
  const inst=new T.InstancedMesh(new T.BoxGeometry(),material,boxes.length);
  const m=new T.Matrix4(),scale=new T.Vector3();
  boxes.forEach(([x,y,l,w,lo,hi,a,kind],i)=>{
    m.makeRotationZ(a).scale(scale.set(l*2,w*2,hi-lo)).setPosition(x,y,(lo+hi)/2);
    inst.setMatrixAt(i,m);
    if(color)inst.setColorAt(i,new T.Color(color[kind]??0xffffff));
  });
  inst.frustumCulled=false;inst.castShadow=cast;inst.receiveShadow=true;root.add(inst);return inst;
}
function object(root,o){
  const g=group(root),l=o.length,w=o.width,h=o.height;
  if(o.kind==='person'){
    const skin=new T.MeshStandardMaterial({color:0xce9874});
    const part=(geo,mat,x,y,z)=>{
      const m=new T.Mesh(geo,typeof mat==='number'?new T.MeshStandardMaterial({color:mat}):mat);
      m.position.set(x,y,z);m.castShadow=true;g.add(m);return m;
    };
    // Articulated visual, in step with the actor's measured displacement.
    // Collision and sensing keep the independently declared upright prism.
    const hair=0x3b302b,cloth=0x236b60,denim=0x334351;
    part(new T.SphereGeometry(.117,20,14),skin,.008,0,1.566).scale.set(.94,.88,1.19);
    part(new T.SphereGeometry(.119,20,14,0,Math.PI*2,0,1.66),hair,-.008,0,1.592).rotation.x=PI/2+.15;
    part(new T.CylinderGeometry(.065,.078,.15,12),skin,0,0,1.46).rotation.x=PI/2;
    const torso=part(new T.CapsuleGeometry(.19,.245,7,18),cloth,0,0,1.17);
    torso.rotation.x=PI/2;torso.scale.set(.68,1,1);
    part(new T.SphereGeometry(.16,18,10),denim,0,0,.884).scale.set(.71,1,.8);
    const link=(length,radius,color,side)=>{
      const obj=part(new T.CapsuleGeometry(radius,length-1.5*radius,6,12),color,0,side,0);
      obj.rotation.x=PI/2;
      return (x,z,u,v)=>{
        obj.position.set((x+u)/2,side,(z+v)/2);
        obj.rotation.z=Math.atan2(x-u,v-z);
      };
    };
    const limbs=[-1,1].map(sign=>{
      const y=sign*.091,arm=sign*.205;
      const thigh=link(.412,.073,denim,y),calf=link(.412,.062,denim,y);
      const sleeve=link(.287,.056,cloth,arm),fore=link(.254,.049,cloth,arm);
      const shoe=part(new T.SphereGeometry(.094,16,10),0x33393a,0,y,.065);
      const hand=part(new T.SphereGeometry(.055,14,10),skin,0,arm,.78);
      shoe.scale.set(1.31,.72,.70);hand.scale.z=1.29;
      return (travel,walking)=>{
        const phase=(travel/.76+(sign>0?.5:0))%1;
        const mid=phase*2-1;
        const x=walking?(mid<0?.19-.76*phase:-.19+.38*mid*mid*(3-2*mid)):sign*.028;
        const dz=walking&&mid>0?.091*Math.sin(PI*mid):0;
        const hip=.884,z=.09+dz,vertical=hip-z,dist=Math.hypot(x,vertical);
        const bend=Math.sqrt(Math.max(0,.412**2-dist**2/4));
        const kx=x/2+bend*vertical/dist,kz=(hip+z)/2+bend*x/dist;
        thigh(0,hip,kx,kz);calf(kx,kz,x,z);
        shoe.position.set(x+.039,y,.066+dz);
        const swing=-x*1.67-.13,elbowX=.287*Math.sin(swing),elbowZ=1.336-.287*Math.cos(swing);
        const handX=elbowX+.254*Math.sin(swing+.42),handZ=elbowZ-.254*Math.cos(swing+.42);
        sleeve(0,1.336,elbowX,elbowZ);fore(elbowX,elbowZ,handX,handZ);
        hand.position.set(handX,arm,handZ-.038);
      };
    });
    g.userData.pose=actor=>{
      const backwards=actor.dir<0;
      const travel=backwards?2*actor.range-actor.travel:actor.travel;
      if(backwards)g.rotation.z+=PI;
      for(const limb of limbs)limb(travel,actor.speed>0&&Number.isFinite(travel));
    };
    g.scale.set(l/.46,w/.53,h/1.71);
  }else{
    const mat=o.kind==='door'?0x92a2a5:o.kind==='carton'?0xb78253:o.kind==='furniture'?0x8c694c:0xcc623f;
    slab(g,mat,0,0,h/2,l,w,h);
    if(o.kind==='carton')slab(g,0xeec48d,0,0,h/2,l+.004,Math.min(w,.068),h+.003);
    if(o.kind==='barrier'||o.kind==='column'){
      for(const z of [.19,.8])slab(g,0xffedd0,0,0,h*z,l+.004,w+.004,h*.1);
    }
    if(o.kind==='low')slab(g,0xf3ab43,0,0,h,l,.9*w,.003);
    if(o.kind==='furniture'){
      for(const x of [-.25,.25])slab(g,0xaa8561,x*l,-w/2,h*.53,l*.48,.01,h*.9);
    }
  }
  if(o.kind!=='door')shade(g,0,0,l*1.65,w*1.65);
  return g;
}
function shellFit(shell,size){
  const out=new T.Group();out.add(shell);
  let box=new T.Box3().setFromObject(out),s=box.getSize(new T.Vector3());
  if(s.y>s.x){shell.rotation.z+=PI/2;box=new T.Box3().setFromObject(out);s=box.getSize(s)}
  if(size[2]>s.z*1.6&&s.y>size[1]*1.3){
    out.rotation.x=PI/2;
    const tip=new T.Group();tip.add(out);return fitted(tip,size);
  }
  return fitted(out,size);
}
function fitted(part,size){
  const box=new T.Box3().setFromObject(part),s=box.getSize(new T.Vector3()),c=box.getCenter(new T.Vector3());
  const g=new T.Group();
  part.position.sub(new T.Vector3(c.x,c.y,box.min.z));g.add(part);
  g.scale.set(size[0]/s.x,size[1]/s.y,size[2]/s.z);
  return g;
}
function loadShape(root,cargo,signal,changed,failed){
  const g=group(root),[l,w,h]=cargo.size;
  if(cargo.id.startsWith('BOX')){
    const cols=cargo.id==='BOX_M'?2:1,rows=cols===2?3:2;
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const x=(i+.5)*l/cols-l/2,z=(j+.5)*h/rows;
      slab(g,(i+j)%2?0xbe9164:0xc89a6f,x,0,z,l/cols-.006,w-.004,h/rows-.006);
      slab(g,0xe4bf8c,x,0,z,l/cols-.003,.052,h/rows-.003);
    }
    return g;
  }
  const temp=slab(g,0xb2b4af,0,0,h/2,l,w,h);
  (async()=>{
    const catalog=await fetchAsset('v126/catalog.json',signal,false);
    const render=async(id,size)=>{
      const product=catalog.products.find(p=>p.id===id&&p.primary);
      const shell=await productShell({id,sku:product?.sku,origin:[0,0,0]},signal);
      return shellFit(shell,size);
    };
    const model=new T.Group();
    if(cargo.id==='3'){
      const parts=await Promise.all([render(3,[l,w-.24,h]),render(10,[2,.24,1.50])]);
      parts[0].position.y=-.12;parts[1].position.y=(w-.24)/2;
      model.add(...parts);
    }else model.add(await render(cargo.product??+cargo.id,cargo.size));
    if(signal.aborted){release(model);return}
    model.traverse(o=>{if(o.isMesh)o.receiveShadow=o.castShadow=true});
    release(temp);g.add(model);changed();
  })().catch(()=>{if(!signal.aborted)failed('catalog')});
  return g;
}
function carrier(root,cargo,signal,changed,failed){
  const rig=group(root),jacks=group(rig),unit=group(rig);
  const [l,w]=cargo.frame,[L,W,H]=cargo.size,[a,b,d]=cargo.support;
  const metal=new T.MeshStandardMaterial({color:0x353f42,metalness:.42,roughness:.56});
  shade(rig,0,0,l*1.48,w*1.46);
  for(const sign of [-1,1]){
    slab(unit,metal,0,sign*(w/2-.022),.142,l,.044,.049);
    slab(unit,metal,sign*(l/2-.021),0,.143,.042,w,.05);
  }
  for(const x of [a,b])slab(unit,metal,x,0,.141,.075,w-.04,.05);
  const mounts=[];
  for(const x of [a,b])for(const y of [-d,d]){
    const g=group(jacks);g.position.set(x,y,0);
    const placeholder=slab(g,0x1e272b,0,0,.066,.26,.226,.132);
    mounts.push({g,placeholder});
    shade(rig,x,y,.48,.41);
  }
  fetchAsset('v126/POD.bin',signal,true)
    .then(bytes=>new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
    .then(bytes=>{
      if(signal.aborted)return;
      const model=rollingPod(bytes);
      for(const {g,placeholder} of mounts){release(placeholder);g.add(model.clone())}
      changed();
    }).catch(()=>{if(!signal.aborted)failed('pod')});
  const model=loadShape(unit,cargo,signal,changed,failed);model.position.z=.172;
  const straps=group(unit);
  for(const s of [-1,1]){
    for(const side of [-1,1])slab(straps,0x9a5a22,s*.316*L,side*(W/2+.004),.173+H/2,.024,.008,H);
    slab(straps,0x9a5a22,s*.316*L,0,.174+H,.024,W+.008,.006);
  }
  return {rig,unit,jacks,straps,mounts,model};
}
function truckLayer(root,signal,changed,failed){
  const vehicle=group(root),bed=group(vehicle),gate=group(vehicle);
  slab(bed,0x566066,-1.46,0,.707,2.92,1.63,.116);
  slab(bed,0x363e41,-1.46,0,.53,3.15,.87,.24);
  for(const sy of [-1,1]){
    slab(bed,0xd2d9da,-1.46,.826*sy,.928,2.92,.04,.352);
    slab(bed,0x596669,-.023,.844*sy,.81,.081,.064,1.08);
    const tyre=new T.Mesh(new T.CylinderGeometry(.314,.314,.24,28),new T.MeshStandardMaterial({color:0x303537}));
    tyre.position.set(-1.27,sy*.708,.314);tyre.castShadow=true;bed.add(tyre);
    slab(gate,0xd99a2a,.783,sy*.68,0,1.53,.044,.03);
  }
  slab(gate,0x868f95,.785,0,-.019,1.54,1.42,.054);
  const temp=slab(vehicle,0xe2e7e6,-4.05,0,1,2.12,1.77,1.88);
  const clip=new T.Plane(new T.Vector3(-1,0,0),-2.923);
  loadModel('01_porter2_high',signal,'v124').then(data=>{
    if(signal.aborted)return;
    const {truck}=buildTruck(data,surface('enamel'));
    for(const mesh of truck.children)if(!mesh.instanceColor){mesh.setColorAt(0,new T.Color('white'));mesh.visible=false}
    finishTruck(truck);
    truck.traverse(o=>{
      if(o.material)for(const m of [o.material].flat()){m.clippingPlanes=[clip];m.clipShadows=true}
    });
    truck.position.x=-5.17;release(temp);vehicle.add(truck);changed();
  }).catch(()=>{if(!signal.aborted)failed('truck')});
  return {vehicle,gate,clip};
}
function stroke(root,color,dash=false){
  const m=dash?new T.LineDashedMaterial({dashSize:.14,gapSize:.09,color}):new T.LineBasicMaterial({color});
  m.depthTest=false;m.transparent=true;m.opacity=.9;
  const obj=new T.Line(new T.BufferGeometry(),m);obj.renderOrder=3;root.add(obj);
  return (points,z=.024)=>{
    obj.visible=points?.length>1;
    if(!obj.visible)return;
    const attr=obj.geometry.getAttribute('position');
    if(!attr||attr.count<points.length){
      obj.geometry.dispose();
      obj.geometry=new T.BufferGeometry();
      obj.geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(Math.max(128,points.length*2)*3),3));
    }
    const pos=obj.geometry.attributes.position;
    for(let i=0;i<points.length;i++)pos.setXYZ(i,points[i][0],points[i][1],z);
    pos.needsUpdate=true;obj.geometry.setDrawRange(0,points.length);obj.frustumCulled=false;
    if(dash)obj.computeLineDistances();
  };
}
function outline(g,cargo,color){
  const [l,w]=cargo.frame;
  const points=[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([x,y])=>[x*(l/2+.028),y*(w/2+.028)]);
  stroke(g,color,true)(points,.016);
}
export class Scene{
  constructor(canvas,changed,failed){
    this.abort=new AbortController();this.canvas=canvas;
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
    renderer.localClippingEnabled=true;renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.scene=new T.Scene();
    this.scene.background=new T.Color(0xe7ebeb);
    const camera=this.camera=new T.PerspectiveCamera(43,1,.045,180);
    camera.up.copy(up);
    const sun=this.sun=new T.DirectionalLight(0xfff4e0,2.16);
    sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-6,right:6,bottom:-6,top:6,near:.1,far:40});
    sun.shadow.normalBias=.012;sun.shadow.bias=-.00036;
    this.scene.add(sun,sun.target,new T.HemisphereLight(0xfffbf3,0xd2d6de,1.85));
    this.changed=changed;this.failed=failed;
    this.cut=new T.Plane(new T.Vector3(0,0,-1),2.5);
    this.front=new T.Plane(new T.Vector3(0,1,0),1.4);
    this.controller=new AbortController();
    loadSurfaces().then(()=>{this.textures=true;this.current=null;changed()}).catch(()=>failed('texture'));
    this.pointer=new T.Raycaster();this.plane=new T.Plane(up,0);
  }
  resize(w,h){
    this.renderer.setSize(w,h,false);
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
  }
  itemAt(x,y){
    if(!this.placed)return;
    this.pointer.setFromCamera(new T.Vector2(x*2-1,1-y*2),this.camera);
    let hit=null,near=Infinity;
    for(const [id,obj] of this.placed){
      if(id<=0||!obj.visible)continue;
      const closest=this.pointer.intersectObject(obj,true).find(q=>!q.object.material?.map?.isCanvasTexture);
      if(closest&&closest.distance<near){near=closest.distance;hit=[obj.position.x,obj.position.y]}
    }
    return hit;
  }
  pick(x,y){
    this.pointer.setFromCamera(new T.Vector2(x*2-1,1-y*2),this.camera);
    const p=this.pointer.ray.intersectPlane(this.plane,new T.Vector3());
    if(p)return [p.x,p.y];
  }
  reset(s){
    const f=s.space;
    this.current=f;
    this.controller.abort();this.controller=new AbortController();
    if(this.level)release(this.level);
    const signal=this.controller.signal,root=this.level=group(this.scene);
    this.placed=new Map();this.truck=null;this.gate=null;
    const [x,y,u,v]=f.bounds;
    const floor=(mat,a,b,l,w,z=0)=>{
      const obj=slab(root,surface(mat),a,b,z-.049,l,w,.098);obj.castShadow=false;return obj;
    };
    if(f.upper){
      floor('oak',(x+u)/2,(y+v)/2,u-x,v-y);
    }else{
      floor(f.key==='road'?'asphalt':'paving',(x+u)/2,(y+v)/2,u-x,v-y);
      if(f.rooms)for(const [lx,ly,hx,hy] of f.rooms)floor('plate',(lx+hx)/2,(ly+hy)/2,hx-lx,hy-ly,.004);
      if(f.key==='road'){
        for(let t=-3;t<u;t+=4)slab(root,0xfff8d1,t,-1.76,.005,1.65,.102,.01);
        for(const side of [-1,1])slab(root,0xf6d56d,(u+x)/2,side*3.2,.004,u-x,.098,.008);
      }
      this.truck=truckLayer(root,signal,this.changed,this.failed);
    }
    const m=surface('wall');m.clippingPlanes=[this.front,this.cut];m.clipIntersection=true;m.clipShadows=true;
    layer(root,f.boxes.filter(q=>!['bound','van','edge'].includes(q[7])),m,{
      room:0xf2ede5,detail:0xe0d6c7,step:0xda9544,lift:0xa4bbbd,yard:0x879781,wall:0xeeeae2
    });
    if(f.car){
      const [lx,ly,angle]=offset(f.lift,f.car.toe+f.car.depth/2,0);
      floor('plate',lx,ly,f.car.depth,f.car.width,.006).rotation.z=angle;
      this.gate=group(root);this.gate.position.set(lx,ly,.011);this.gate.rotation.z=angle;
      const [d,w]=[f.car.depth/2,f.car.width/2];
      stroke(this.gate,0x4c7879)([[-d,-w],[d,-w],[d,w],[-d,w]]);
    }
    if(f.exterior){
      exteriorData(fetchAsset,f.site,signal,'work').then(bytes=>{
        if(signal.aborted)return;
        const surround=estateLayer(bytes,f.exterior,[[[x-3,y-.15,-4],[u+.1,v+.15,4.1],false]],[this.front,this.cut]);
        root.add(surround);this.changed();
      }).catch(()=>{if(!signal.aborted)this.failed('exterior')});
    }
    this.trail=stroke(root,0x096a59);this.plan=stroke(root,0xbb601b,true);
    this.spots=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({size:.036,color:0x00796b,transparent:true,opacity:.8}));
    root.add(this.spots);
  }
  render(s,aim){
    if(s.space!==this.current)this.reset(s);
    if(s.load!==this.cargo){
      this.cargo=s.load;
      this.unitAbort?.abort();this.unitAbort=new AbortController();
      if(this.loaded)release(this.loaded.rig);
      if(this.receiver)release(this.receiver);
      this.loaded=carrier(this.scene,s.load,this.unitAbort.signal,this.changed,this.failed);
      this.receiver=group(this.scene);outline(this.receiver,s.load,0x047865);
    }
    const p=s.pose,active=s.frame,road=s.space.key==='road',source=s.space.key==='fromHome';
    const progress=active?clamp(active.elapsed/(active.dwell||1),0,1):0;
    const {rig,unit,model,mounts}=this.loaded;
    rig.visible=!!p;
    let height=0;
    if(this.truck){
      const {vehicle,gate,clip}=this.truck;
      if(road){
        const x=(p?.[0]??0)-2.585;vehicle.position.set(x,0,0);vehicle.rotation.z=PI;
        clip.normal.x=1;clip.constant=-(x+2.923);gate.visible=false;
      }else{
        const up=active?(['load','tie','untie','unload'].includes(active.stage)?1:active.stage==='raise'?progress:active.stage==='lower'?1-progress:0):s.space.key==='toGround'?1:0;
        gate.position.z=up*.765;
        if(p)height=p[0]<0?.765:gate.position.z;
      }
    }
    if(p){
      rig.position.set(road?p[0]-1.135:p[0],p[1],road?.765:height);
      rig.rotation.z=road?PI:p[2];
      unit.position.z=active?.jack??0;
      if(active?.loadPose&&active?.orientation){
        const dx=active.loadPose[0]-p[0],dy=active.loadPose[1]-p[1],c=Math.cos(p[2]),sn=Math.sin(p[2]);
        const [w,x,y,z]=active.orientation;
        model.position.set(c*dx+sn*dy,c*dy-sn*dx,active.loadZ-unit.position.z);
        model.quaternion.set(x,y,z,w).premultiply(new T.Quaternion().setFromAxisAngle(up,-p[2]));
      }else{model.position.set(0,0,.172);model.quaternion.identity()}
      // Inverse kinematics for the display. Project each support velocity
      // onto the closest steering axis and integrate the two wheel angles.
      // These estimates are never passed back to the planner or the simulator.
      const [vx,vy,yaw]=active?.velocity??[0,0,0];
      const c=Math.cos(p[2]),sn=Math.sin(p[2]);
      for(const mount of mounts){
        const {g}=mount,prior=g.rotation.z,t=active?.time??0;
        const dt=clamp(t-(mount.last??t),0,.35);mount.last=t;
        const x=c*vx+sn*vy-yaw*g.position.y,y=c*vy-sn*vx+yaw*g.position.x;
        const speed=Math.hypot(x,y),turn=Math.atan2(y,x)-prior;
        const delta=speed<.008||road?0:turn-PI*Math.round(turn/PI);
        g.rotation.z+=delta;
        const travel=road?0:dt*(x*Math.cos(g.rotation.z)+y*Math.sin(g.rotation.z));
        for(const [name,side] of [['left',1],['right',-1]]){
          const tyre=g.getObjectByName(name);
          if(tyre)tyre.rotation.y+=(travel-side*.115*(delta+(road?0:yaw*dt)))/.05;
        }
      }
    }
    this.receiver.visible=s.space.key==='toHome'&&active?.stage!=='place';
    const point=source?s.start:s.end;
    this.receiver.position.set(point[0],point[1],0);this.receiver.rotation.z=point[2];
    const current=[...s.items,...(active?.doors??doorway(s.space,s.space.key==='toHome'?1:0)).map((o,i)=>({...o,id:-1-i}))];
    if(s.ghost)current.push({...s.ghost,id:-3});
    const ids=new Set();
    for(const o of current){
      ids.add(o.id);
      const key=[o.kind,o.length,o.width,o.height,o.model].join(':');
      let obj=this.placed.get(o.id);
      if(!obj||obj.userData.key!==key){
        if(obj)release(obj);
        const load=s.catalog?.find(k=>k.id===o.model);
        obj=load?loadShape(this.level,load,this.controller.signal,this.changed,this.failed):object(this.level,o);
        obj.userData.key=key;
        if(o.id===-3)obj.traverse(b=>{if(b.isMesh){b.material.transparent=true;b.material.opacity=.52}});
        this.placed.set(o.id,obj);
      }
      obj.position.set(o.x,o.y,0);obj.rotation.z=o.angle;obj.userData.pose?.(o);
    }
    for(const [id,obj] of this.placed)if(!ids.has(id)){release(obj);this.placed.delete(id)}
    this.trail(active?.history);this.plan(active&&s.showPath?[p,...active.path]:[]);
    this.spots.visible=!!active&&s.sensing;
    if(this.spots.visible&&active.points!==this.lastCloud){
      this.lastCloud=active.points;const coordinates=active.points.slice();
      for(let i=2;i<coordinates.length;i+=3)coordinates[i]=height+.115;
      this.spots.geometry.setAttribute('position',new T.BufferAttribute(coordinates,3));
      this.spots.frustumCulled=false;
    }
    const [x,y]=aim.center,z=(p?.[0]<1.62||road?height:0)+(road?1:Math.min(.65,s.load.frame[2]*.32));
    const R=aim.radius,a=aim.azimuth,t=aim.pitch;
    const dx=Math.cos(a),dy=Math.sin(a);
    this.camera.position.set(x+R*dx*Math.cos(t),y+R*dy*Math.cos(t),z+R*Math.sin(t));
    this.camera.lookAt(x,y,z);
    this.sun.position.set(x-4,y+3,11);this.sun.target.position.set(x,y,0);
    this.front.normal.set(-dx,-dy,0);this.front.constant=dx*x+dy*y+Math.min(.63,R*.13);
    this.cut.constant=.23;
    this.renderer.render(this.scene,this.camera);
  }
  dispose(){
    this.abort.abort();this.unitAbort?.abort();this.controller.abort();
    release(this.scene);this.sun.shadow.dispose();this.renderer.dispose();
  }
}
