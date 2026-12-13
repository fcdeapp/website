import * as T from './three.module.min.js';
import {assembledPods} from './enclosure-v122.js';

const base='/modular-robot/journey/v125/';
const unit=new T.Vector3(1,1,1);
export async function unpack(file,signal) {
  const response=await fetch(base+file+'.bin',{signal});
  if (!response.ok) throw new Error('Display mesh unavailable');
  return new Response(response.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
}

// Only the validated 1.2.5 mesh layouts. Each prototype is uploaded once.
export function model(data) {
  const size=new DataView(data).getUint32(12,true);
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,size)));
  function values(index) {
    const a=doc.accessors[index],v=doc.bufferViews[a.bufferView];
    const type=a.componentType===5126?Float32Array:Uint32Array;
    return new type(data,size+28+(v.byteOffset||0)+(a.byteOffset||0),a.count*({VEC3:3,VEC4:4,SCALAR:1}[a.type]));
  }
  const meshes=doc.meshes.map(mesh=>{
    const p=mesh.primitives[0],g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(values(p.attributes.POSITION),3));
    g.setAttribute('normal',new T.BufferAttribute(values(p.attributes.NORMAL),3));
    g.setIndex(new T.BufferAttribute(values(p.indices),1));
    const m=doc.materials[p.material].pbrMetallicRoughness;
    const mat=new T.MeshStandardMaterial({color:new T.Color().fromArray(m.baseColorFactor),side:T.DoubleSide,
      roughness:m.roughnessFactor??.53,metalness:Math.min(.48,m.metallicFactor??.12)});
    return [g,mat];
  });
  return {doc,values,meshes};
}

export function assembly(data) {
  const {doc,meshes}=model(data);
  const group=new T.Group();
  for(const node of doc.nodes) {
    const part=new T.Mesh(...meshes[node.mesh]);
    part.scale.fromArray(node.scale);
    part.name=node.name;
    part.userData.layer=node.extras.group;
    part.castShadow=true;
    group.add(part);
  }
  return group;
}

export function setup(host,signal,scene,render,shadow=false) {
  signal.throwIfAborted();
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));
  renderer.shadowMap.enabled=shadow;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  host.append(renderer.domElement);
  const key=new T.DirectionalLight(0xfff5e7,2.6);
  key.position.set(.42,-.46,.84);
  const edge=new T.DirectionalLight(0xc4e6ff,2.3);
  edge.position.set(-.62,.36,.54);
  scene.add(key,edge,new T.HemisphereLight(0xffffff,0xabbcc6,1.82));
  if(shadow) {
    key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-.37,right:.37,top:.37,bottom:-.37,near:.1,far:2});
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.normalBias=.00035;
    key.shadow.bias=-.00016;
    key.shadow.radius=4;
    const floor=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShadowMaterial({opacity:.072}));
    floor.position.z=-.05002;
    floor.receiveShadow=true;
    scene.add(floor);
  }
  const resize=()=>{
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h) return;
    renderer.setSize(w,h,false);
    render(renderer,w/h);
  };
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  signal.addEventListener('abort',()=>{
    observer.disconnect();
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose();if(o.isInstancedMesh)o.dispose()});
    key.shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  },{once:true});
  resize();
  return renderer;
}

export async function intro(host,signal) {
  const [raw,wheel]=await Promise.all([
    fetch('/modular-robot/electronics/v122/pod.bin',{signal}).then(r=>r.arrayBuffer()),
    unpack('wheel',signal)
  ]);
  signal.throwIfAborted();
  const drive=assembly(wheel);
  const cap=new T.Mesh(new T.CylinderGeometry(.015,.015,.004,48).rotateX(Math.PI/2),
    new T.MeshStandardMaterial({color:0x617481,roughness:.43,metalness:.32}));
  cap.position.z=.022;
  drive.add(cap);
  const rig=assembledPods(raw,[],false,drive),scene=new T.Scene();
  const wheels=rig.group.children[1].children.filter(o=>o.name.startsWith('drive-'));
  scene.add(rig.group);
  // Soft contact at the caster and drive wheel footprints, tied to the pod.
  const plane=new T.PlaneGeometry(.51,.40);
  const contact=new T.Mesh(plane,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 point;void main(){point=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 point;
    void main(){vec2 p=abs(point);vec2 d=(p-vec2(0.,.115))/vec2(.036,.032);
    float a=exp(-dot(d,d))*.56+.26*exp(-dot(p/vec2(.16,.1),p/vec2(.16,.1)));
    gl_FragColor=vec4(.06,.12,.16,a*(1.-smoothstep(.17,.25,max(p.x,p.y*1.24))));}`
  }));
  contact.position.z=-.05;
  rig.group.add(contact);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,4);
  camera.up.set(0,0,1);
  const step=(v,a,b)=>T.MathUtils.smootherstep(v,a,b);
  let progress=0,aspect=1;
  function draw(renderer,ratio) {
    if(signal.aborted)return;
    aspect=ratio;
    const p=progress,raise=step(p,0,.43),move=step(p,.18,.91);
    const turn=move*.66,travel=.072*move;
    rig.setFrame(1+40*raise*(1-step(p,.62,.97)));
    rig.group.rotation.z=turn;
    rig.group.position.set(travel*Math.cos(turn/2),travel*Math.sin(turn/2),0);
    for(const o of wheels) {
      const sign=Math.sign(o.position.y);
      o.rotation.z=sign*(travel-turn*o.position.y)/.05;
    }
    const elev=.425+1.08*step(p,.11,.85),az=-.93+.94*move;
    const span=Math.max(.338,.442/ratio);
    Object.assign(camera,{left:-span*ratio/2,right:span*ratio/2,top:span/2,bottom:-span/2});
    camera.updateProjectionMatrix();
    const target=new T.Vector3(rig.group.position.x*.76,rig.group.position.y,.008);
    camera.position.set(Math.cos(az)*Math.cos(elev),Math.sin(az)*Math.cos(elev),Math.sin(elev)).add(target);
    camera.lookAt(target);
    renderer.render(scene,camera);
  }
  const renderer=setup(host,signal,scene,draw,true);
  return p=>{if(p!==progress){progress=p;draw(renderer,aspect)}};
}

export function ladder(data,scene) {
  const {doc,meshes,values}=model(data),nodes=doc.nodes;
  const root=new T.Group();
  scene.add(root);
  const joints=new Map();
  for(const id of nodes[0].children) {
    const joint=new T.Group(),node=nodes[id];
    joint.position.fromArray(node.translation);
    joint.quaternion.fromArray(node.rotation);
    joints.set(id,joint);
    root.add(joint);
    const batches=new Map();
    for(const k of node.children){
      const n=nodes[k];
      if(!batches.has(n.mesh)) batches.set(n.mesh,[]);
      batches.get(n.mesh).push(n);
    }
    for(const [mesh,parts] of batches){
      const batch=new T.InstancedMesh(...meshes[mesh],parts.length);
      parts.forEach((n,i)=>batch.setMatrixAt(i,new T.Matrix4().compose(
        new T.Vector3().fromArray(n.translation),new T.Quaternion().fromArray(n.rotation),unit)));
      joint.add(batch);
    }
  }
  const anim=doc.animations[0];
  const channels=anim.channels.map(c=>{
    const joint=joints.get(c.target.node),rot=c.target.path==='rotation';
    const src=values(anim.samplers[c.sampler].output);
    return rot? (i,j,f)=>joint.quaternion.fromArray(src,4*i).slerp(q.fromArray(src,4*j),f)
      :(i,j,f)=>joint.position.fromArray(src,3*i).lerp(p.fromArray(src,3*j),f);
  });
  const q=new T.Quaternion(),p=new T.Vector3();
  const deck=joints.get(nodes.findIndex(n=>n.name==='carry'));
  return frame=>{
    const i=Math.floor(frame),j=Math.min(625,i+1);
    for(const fn of channels)fn(i,j,frame-i);
    return deck.position;
  };
}

async function loadTrial(scene,name,signal) {
  const [data,meta]=await Promise.all([unpack(name,signal),fetch(base+name+'.json',{signal}).then(r=>r.json())]);
  const src=new Float32Array(data),count=meta.items.length;
  if(src.length!==263*count*12)throw Error('Incomplete platform data');
  const shapes=[new T.BoxGeometry(2,2,2),new T.CylinderGeometry(1,1,2,24).rotateX(Math.PI/2),new T.SphereGeometry(1,16,12)];
  const stride=count*12,mat=new T.Matrix4();
  const parts=meta.items.map(([kind,size,color,id],i)=>{
    const mesh=new T.Mesh(shapes[kind],new T.MeshStandardMaterial({color:new T.Color().setRGB(...color,T.SRGBColorSpace),roughness:.7}));
    mesh.scale.fromArray(size);
    if(id.startsWith('tyre'))mesh.material.color.set(0xd38a31);
    scene.add(mesh);
    const poses=Array.from({length:263},(_,j)=>{
      const k=j*stride+i*12;
      mat.set(src[k+3],src[k+4],src[k+5],0,src[k+6],src[k+7],src[k+8],0,src[k+9],src[k+10],src[k+11],0,0,0,0,1);
      return {p:new T.Vector3().fromArray(src,k),q:new T.Quaternion().setFromRotationMatrix(mat).normalize()};
    });
    return {mesh,poses};
  });
  return {wheels:meta.wheels,force:meta.force,draw(f){
    const a=Math.floor(f),b=Math.min(262,a+1);
    for(const {mesh,poses} of parts) {
      mesh.position.copy(poses[a].p).lerp(poses[b].p,f-a);
      mesh.quaternion.copy(poses[a].q).slerp(poses[b].q,f-a);
    }
    return parts[0].mesh.position;
  }};
}

export async function review(host,motion,signal) {
  const axle=motion==='axle',rig=motion.split('-').slice(0,2).join('-');
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.001,260);
  camera.up.set(0,0,1);
  scene.background=new T.Color(0xe9efed);
  const [data,load]=await Promise.all([unpack(rig,signal),rig!==motion?loadTrial(scene,motion,signal):null]);
  signal.throwIfAborted();
  const drive=axle?assembly(data):null;
  const update=axle?null:ladder(data,scene);
  if(drive) {
    scene.add(drive);
    drive.rotation.x=Math.PI/2;
  } else {
    const floor=new T.GridHelper(140,140,0xabbdb7,0xd2dddd);
    floor.rotation.x=Math.PI/2;
    scene.add(floor);
  }
  let fraction=0,zoom=1,follow=true,azimuth=axle?-.88:-.38,elevation=axle?.35:.31,aspect=1;
  const aim=new T.Vector3();
  function draw(renderer,ratio) {
    if(signal.aborted)return;
    aspect=ratio;
    let height;
    if(drive) {
      const spread=.5-.5*Math.cos(fraction*Math.PI);
      for(const part of drive.children){
        part.position.z=.008+spread*(.052+.026*(part.name==='K01'?0:part.userData.layer));
        part.position.y=part.name==='K01'?spread*.069:0;
      }
      height=Math.max(.17+spread*.15,(.19+spread*.245)/ratio);
    } else {
      const deck=update(load?625-262*fraction:625*fraction);
      const cargo=load?.draw(262*fraction);
      if(cargo&&follow) {
        aim.copy(cargo);
        aim.z+=motion.includes('bed')?.5:1;
        height=Math.max(5.2,5.6/ratio);
      } else {
        const reach=Math.max(6,deck.z+3.2);
        aim.set(rig.endsWith('07')?5.6:3.4,deck.y*.47,reach*.47);
        height=Math.max(reach*1.3,(rig.endsWith('07')?17:12)/ratio,(Math.abs(deck.y)+9)*1.24/ratio);
      }
    }
    const h=height/(zoom*2);
    Object.assign(camera,{left:-h*ratio,right:h*ratio,top:h,bottom:-h});
    camera.updateProjectionMatrix();
    camera.position.set(Math.cos(azimuth)*Math.cos(elevation),Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation))
      .multiplyScalar(axle?1:95).add(aim);
    camera.lookAt(aim);
    renderer.render(scene,camera);
  }
  const renderer=setup(host,signal,scene,draw);
  let drag;
  const el=renderer.domElement;
  el.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,azimuth,elevation];el.setPointerCapture(e.pointerId)},{signal});
  el.addEventListener('lostpointercapture',()=>{drag=null},{signal});
  el.addEventListener('pointermove',e=>{
    if(!drag||!el.hasPointerCapture(e.pointerId)) return;
    azimuth=drag[2]-(e.clientX-drag[0])*.009;
    elevation=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.008,axle?-1.45:.05,1.48);
    draw(renderer,aspect);
  },{signal});
  return {wheels:load?.wheels,force:load?.force,draw(f,z,close){
    fraction=T.MathUtils.clamp(f,0,1);zoom=z;follow=close;draw(renderer,aspect);
  }};
}
