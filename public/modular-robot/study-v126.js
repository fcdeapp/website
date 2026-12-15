import * as T from './three.module.min.js';
import {entranceModel,gateData} from './entrance-v126.js';
import {illuminate, loadSurfaces, surface, studioReflection} from './surfaces.js';

import {loadFinishes} from './catalog-finish.js';
import {productGeometry} from './catalog-v123.js';
import {material as grainMaterial} from './studio-rig.js';

// Same linear material response as the Cycles studio. CAD colour codes are
// part identifiers. Assembly vertices are millimetres, trial solids are metres.
const finishes={
  shell:[[.47,.465,.45],.68,.33,2100],
  hub:[[.61,.62,.63],.92,.205,1400],
  drive:[[.165,.19,.205],.74,.39,1550],
  trim:[[.034,.035,.037],.52,.35,1000],
  tyre:[[.36,.174,.053],.02,.56,1120],
  rubber:[[.032,.033,.034],.04,.64,890],
};
export function finishCode(color,part=""){
  const code=color.slice(0,3).map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('');
  if(code==='ffac3f')return part==='pad'?'rubber':'drive';
  return ({'17626b':'shell','95acb7':'hub','d7e3eb':'hub','354957':'trim','426575':'drive','273437':'rubber','d69148':'tyre'})[code]??'shell';
}
function finish(name,units=1){
  const [color,metal,rough,scale]=finishes[name];
  const mat=grainMaterial(name,{color,metal,rough,grain:units*scale,ribs:name==='rubber'&&units===.001});
  mat.side=T.DoubleSide;
  return studioReflection(mat,metal>.5?5.5:1.65);
}

const base='/modular-robot/journey/v126/';
const up=new T.Vector3(0,0,1);

function unpack(buffer) {
  const n=new DataView(buffer).getUint32(0,true);
  const header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)));
  let offset=4+n;
  const take=(length,Type=Float32Array)=>{
    const a=new Type(buffer,offset,length);
    offset+=a.byteLength;
    return a;
  };
  return {header,take};
}

function solid(geometry,material) {
  const m=new T.Mesh(geometry,material);
  m.castShadow=m.receiveShadow=true;
  return m;
}

// The Drive viewer uses 0.1 mm vertex coordinates and sRGB vertex colours.
export function productMesh(buffer,category) {
  const [n,count]=new Uint32Array(buffer,0,2);
  const positions=new Int16Array(buffer,8,n*3);
  const colors=new Uint8Array(buffer,8+n*6,n*4);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(Float32Array.from(positions,x=>x*.0001),3));
  const rgb=new Float32Array(3*n),color=new T.Color();
  for(let i=0;i<n;i++)color.setRGB(colors[4*i]/255,colors[4*i+1]/255,colors[4*i+2]/255,T.SRGBColorSpace).toArray(rgb,3*i);
  geo.setAttribute('color',new T.BufferAttribute(rgb,3));
  geo.setIndex(new T.BufferAttribute(new Uint32Array(buffer.slice(8+10*n),0,count),1));
  geo.computeVertexNormals();
  const soft=/소파|매트리스|침대/.test(category);
  const appliance=/냉장|건조|TV/.test(category);
  const mat=surface(soft?'fabric':appliance?'enamel':'walnut');
  mat.vertexColors=true;
  if(appliance){mat.metalness=.25;mat.roughness=.28;studioReflection(mat,1.6)}
  return solid(geo,mat);
}

// The flattened transforms include all GLB parents, units and rotations.
// Preserve shared meshes for the many identical facade and wheel parts.
export function assembly(buffer,site=false,robot=false) {
  const {header:{draws,lo,hi},take}=unpack(buffer);
  const root=new T.Group(),materials=new Map();
  root.rotation.x=Math.PI/2;
  const matrix=new T.Matrix4();
  for(const [copies,n,l,norm,rgb,color,metal,rough,part] of draws) {
    const matrices=take(copies*16);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(take(n*3),3));
    geo.setIndex(new T.BufferAttribute(take(l,Uint32Array),1));
    if(norm)geo.setAttribute('normal',new T.BufferAttribute(take(n*3),3));
    else geo.computeVertexNormals();
    if(rgb)geo.setAttribute('color',new T.BufferAttribute(take(n*4,Uint8Array),4,true));
    const key=robot?finishCode(color,part):[...color,metal,rough,rgb].join();
    if(!materials.has(key)) {
      const mat=robot?finish(key,.001):new T.MeshStandardMaterial({color:new T.Color(...color.slice(0,3)),vertexColors:rgb,
        metalness:metal,roughness:rough,side:T.DoubleSide,opacity:color[3],transparent:color[3]<1,depthWrite:color[3]>=1});
      if(!site&&!robot)studioReflection(mat,1.25);
      materials.set(key,mat);
    }
    const mesh=new T.InstancedMesh(geo,materials.get(key),copies);
    for(let i=0;i<copies;i++)mesh.setMatrixAt(i,matrix.fromArray(matrices,16*i).transpose());
    mesh.castShadow=mesh.receiveShadow=!site;
    root.add(mesh);
  }
  const box=new T.Box3(new T.Vector3(...lo),new T.Vector3(...hi));
  root.userData.bounds=box.applyMatrix4(new T.Matrix4().makeRotationX(Math.PI/2));
  return root;
}

function citySurface(buffer) {
  const {header:{w,h,step},take}=unpack(buffer),values=take(w*h*4);
  const geometry=new T.PlaneGeometry((w-1)*step,(h-1)*step,w-1,h-1);
  const color=new T.Color(),colors=new Float32Array(w*h*3);
  for(let j=0;j<w*h;j++){
    const i=4*j,elevation=values[i],ground=values[i+1],land=values[i+2];
    geometry.attributes.position.setZ(j,elevation);
    color.set(elevation-ground>4?0xe4e1d9:land===1?0x85acba:land===2?0x95aa88:ground>85?0xa8b399:0xcccec3);
    color.toArray(colors,j*3);
  }
  const indices=geometry.index.array,cut=[];
  for(let i=0;i<indices.length;i+=3) {
    const a=indices[i],b=indices[i+1],c=indices[i+2];
    if(values[4*a+3]&&values[4*b+3]&&values[4*c+3])cut.push(a,b,c);
  }
  geometry.setIndex(cut);
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));
}

export function record(buffer) {
  const {header:h,take}=unpack(buffer);
  const timeline=take(h.n*9),poses=take(h.n*h.nb*7);
  const geom=take(h.finishes.length*16);
  const frame=(i,b)=>7*(i*h.nb+b);
  const duration=timeline[9*(h.n-1)];
  return {h,timeline,poses,frame,geom,duration};
}

function replay(buffer,category) {
  const {h,timeline,poses,frame,geom,duration}=record(buffer);
  const root=new T.Group(),bodies=Array.from({length:h.nb},()=>new T.Group());
  root.add(...bodies);
  const box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,18,10);
  const wheel=new T.CylinderGeometry(1,1,2,32).rotateX(Math.PI/2);
  const steel=studioReflection(new T.MeshStandardMaterial({color:0xb2b6b7,metalness:.65,roughness:.34}),1.2);
  const item=surface(/소파|침대|매트/.test(category)?'fabric':/TV|냉장|건조/.test(category)?'enamel':'walnut',0xd9dbdc);
  const materials={lift:steel,paving:surface('paving'),body:surface('enamel',0xe9eae9),plate:studioReflection(surface('plate'),2.4),rubber:finish('rubber'),tyre:finish('tyre'),hub:finish('hub'),
    enamel:finish('shell'),drive:finish('drive'),wall:surface('wall'),floor:surface(h.uid?'paving':'oak'),hit:surface('enamel',0xb25236)};
  const ceiling=.68;
  const cuts=[];
  if(h.uid){
    materials.roof=steel;
    materials.metal=finish('hub');
    materials.door=surface('walnut');
    materials.glass=studioReflection(new T.MeshStandardMaterial({
      color:0xcddbdd,roughness:.14,metalness:.1,transparent:true,opacity:.32,depthWrite:false,
    }),1);
  }
  const clip=[new T.Plane(new T.Vector3(0,0,-1),ceiling)];
  materials.body.clippingPlanes=clip;
  materials.body.clipShadows=true;
  materials.wall.clippingPlanes=clip;
  steel.clippingPlanes=clip;
  steel.clipShadows=materials.wall.clipShadows=true;
  const path=new T.Box3(),point=new T.Vector3();
  for(let i=0;i<h.n;i++)path.expandByPoint(point.fromArray(poses,frame(i,h.item)));
  const center=path.getCenter(new T.Vector3()),span=path.getSize(new T.Vector3());
  let ground=false;
  for(let i=0;i<h.finishes.length;i++){
    const j=16*i,kind=geom[j],body=geom[j+1],layer=geom[j+2];
    if(kind===0){ground=true;continue}
    let shape=kind===2?ball:kind===5?wheel:box;
    if(kind>=100) {
      const bytes=Uint8Array.from(atob(h.meshes[kind-100]),c=>c.charCodeAt(0));
      shape=new T.BufferGeometry();
      shape.setAttribute('position',new T.BufferAttribute(new Float32Array(bytes.buffer),3));
      shape.computeVertexNormals();
    }
    const finish=materials[h.finishes[i]];
    const mat=layer===6?materials.hit:body===h.item?item:finish??(layer===2?materials.wall:layer===1?materials.floor:materials.enamel);
    const mesh=solid(shape,mat);
    mesh.position.fromArray(geom,j+6);
    if(kind===6)mesh.scale.fromArray(geom,j+9).multiplyScalar(2);
    if(kind===2)mesh.scale.setScalar(geom[j+9]);
    if(kind===5)mesh.scale.set(geom[j+9],geom[j+9],geom[j+10]);
    mesh.quaternion.set(geom[j+13],geom[j+14],geom[j+15],geom[j+12]);
    bodies[body].add(mesh);
    if(h.uid&&body===0&&kind===6){
      // Cap the open section by shortening vertical solids, preserving the
      // full-height pose for inspection. Never scale the moving bodies.
      const bottom=mesh.position.z-mesh.scale.z/2;
      if(['wall','lift','roof'].includes(h.finishes[i])&&bottom+mesh.scale.z>ceiling){
        cuts.push({mesh,bottom,height:mesh.scale.z});
      }
      // The underside of the recorded roof defines the cabin footprint.
      if(h.finishes[i]==='roof'){
        const deck=solid(box,studioReflection(surface('metal',0xadb0af),1.3));
        deck.scale.set(mesh.scale.x,mesh.scale.y,.012);
        deck.position.set(mesh.position.x,mesh.position.y,-.006);
        deck.castShadow=false;
        root.add(deck);
      }
    }
  }
  function walls(full){
    clip[0].constant=full?100:ceiling;
    for(const {mesh,bottom,height} of cuts){
      mesh.visible=full||bottom<ceiling;
      mesh.scale.z=full?height:Math.max(.0001,ceiling-bottom-.0001);
      mesh.position.z=bottom+mesh.scale.z/2;
    }
  }
  walls(false);
  if(ground) {
    const floor=solid(box,materials.floor);
    floor.scale.set(span.x+5,Math.max(h.uid?6:5,span.y+5),.05);
    floor.position.set(center.x,center.y,-.026);
    floor.castShadow=false;
    root.add(floor);
  }
  const target=new T.Quaternion(),next=new T.Vector3();
  function pose(time) {
    let a=0,b=h.n-1;
    while(b-a>1){const mid=(a+b)>>1;if(timeline[9*mid]<=time)a=mid;else b=mid}
    const f=T.MathUtils.clamp((time-timeline[9*a])/(timeline[9*b]-timeline[9*a]),0,1);
    for(let k=0;k<bodies.length;k++) {
      const j=frame(a,k),p=frame(b,k),body=bodies[k];
      body.position.fromArray(poses,j).lerp(next.fromArray(poses,p),f);
      body.quaternion.set(poses[j+4],poses[j+5],poses[j+6],poses[j+3])
        .slerp(target.set(poses[p+4],poses[p+5],poses[p+6],poses[p+3]),f);
    }
    return h.labels[timeline[9*(f>=1?b:a)+1]];
  }
  pose(0);
  const focus=bodies[h.item].position;
  const height=h.uid?h.cargo.height:new T.Box3().setFromObject(bodies[h.item]).getSize(new T.Vector3()).z;
  return {root,pose,focus,height,duration,walls,center,item:bodies[h.item],cargo:h.cargo,props:h.props,overview:Math.max(5,span.length()+3.5)};
}

async function productShell({id,origin,order=[0,1,2]},signal) {
  const read=async path=>{
    const response=await fetch('/modular-robot/journey/'+path,{signal});
    if(!response.ok)throw Error('Catalog '+response.status);
    return response.arrayBuffer();
  };
  const compressed=await read('v124/catalog/'+id+'.bin');
  const bytes=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const n=new DataView(bytes).getUint32(12,true);
  const glb=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
  const finishes=await loadFinishes(read,signal,glb.materials);
  signal.throwIfAborted();
  const shell=productGeometry(bytes,origin,finishes,glb);
  const axes=new T.Matrix4();
  for(let i=0;i<3;i++){
    axes.elements[5*i]=0;
    axes.elements[order[i]*4+i]=1;
  }
  shell.applyMatrix4(axes);
  return shell;
}

async function dress(run,signal) {
  const [shell,...props]=await Promise.all([run.cargo,...(run.props??[])].map(p=>productShell(p,signal)));
  shell.position.z=run.cargo.height/2;
  for(const child of run.item.children)child.visible=false;
  run.item.add(shell);
  props.forEach((part,i)=>{
    const def=run.props[i];
    part.position.fromArray(def.position);
    part.position.z+=def.height/2;
    run.root.add(part);
  });
}

export async function openView(host,key,category,signal) {
  const census=/^runs\/[0-9a-f]{20}$/.test(key);
  const original=/^items\/(?:[1-9]\d?|100)$/.test(key);
  let product,buffer;
  if(original){
    const [catalog]=await Promise.all([fetch('/modular-robot/journey/v124/catalog/index.json',{signal}).then(r=>r.json()),loadSurfaces()]);
    const item=catalog.items.find(p=>p.id===Number(key.slice(6)));
    product=await productShell({id:item.id,origin:item.origin_mm},signal);
  }else{
    const response=await fetch((census?'/modular-robot/journey/v127/':base)+key+'.bin',{signal});
    if(!response.ok)throw Error('3D '+response.status);
    const bytes=new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    [buffer]=await Promise.all([bytes,loadSurfaces()]);
  }
  signal.throwIfAborted();
  const city=key==='seoul',district=key.startsWith('site-'),isSite=city||district;
  const run=census||key.startsWith('run-')?replay(buffer,category):null;
  if(run?.cargo)await dress(run,signal);
  signal.throwIfAborted();
  const gate=key.startsWith('gate-')?gateData(buffer,key.slice(5)):null;
  const model=product??run?.root??(gate?entranceModel(gate).group:city?citySurface(buffer):/^F\d/.test(key)?productMesh(buffer,category):assembly(buffer,district,/^(DF|SET|POD|H1)/.test(key)));
  const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  const canvas=renderer.domElement;
  illuminate(scene,renderer);
  scene.environmentRotation.x=Math.PI/2;
  renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=!isSite;
  renderer.setPixelRatio(Math.min(1.65,devicePixelRatio));
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,100);
  camera.up.copy(up);
  const light=new T.DirectionalLight(0xfff8ee,2.05);
  scene.add(model,new T.HemisphereLight(0xfffefa,0xd0cbc3,1.4),light,light.target);
  const arch=gate?.site.startsWith('onebailey'),booth=gate?.site==='mokdong';
  if(gate){
    const p=new T.Vector3(0,gate.site==='jamsil'?-14:arch?2:0,1.4);
    const span=arch?(gate.site.endsWith('north')?15:24):booth?13:gate.site==='apgujeong'?11:22;
    model.userData.bounds=new T.Box3().setFromCenterAndSize(p,new T.Vector3(span,span*.72,4.6));
  }
  const bounds=run?null:model.userData.bounds??new T.Box3().setFromObject(model);
  const size=bounds?.getSize(new T.Vector3());
  const center=bounds?.getCenter(new T.Vector3())??new T.Vector3();
  const radius=run?4:size.length();
  if(!isSite) {
    light.castShadow=true;
    light.shadow.mapSize.set(1024,1024);
    light.shadow.normalBias=.0018*radius;
    light.shadow.radius=3;
    light.shadow.bias=-.00015;
    Object.assign(light.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:radius*.1,far:radius*9});
    if(!run&&!gate){
      const shadow=solid(new T.PlaneGeometry(radius*4,radius*4),new T.ShadowMaterial({opacity:.16}));
      shadow.position.copy(center);shadow.position.z=bounds.min.z-.0005*radius;
      shadow.castShadow=false;
      scene.add(shadow);
    }
  }
  const follow=census ? .76:1.02;
  let azimuth=city?0:run ? -.52 : .63,elevation=city ? 1.18 : district ? .77 : run ? follow : .36;
  if(gate) {
    azimuth=arch?2.84:-1.04;
    elevation=arch?.29:booth?.42:.55;
  }
  let zoom=1,overview=false,drag;
  const offset=new T.Vector3(),focus=new T.Vector3();
  function draw(){
    if(signal.aborted)return;
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const ratio=w/h;
    // Fit the initial pose to both viewport axes. Keep scale independent
    // of dragging so camera rotation never "pumps" the zoom level.
    const angle=city?0:.63,tilt=city?1.18:district ? .77 : .36;
    const field=run?(overview?run.overview:census?Math.max(3.25,run.height+1.4):4.3):Math.max(
      size.z*Math.cos(tilt)+(size.x*Math.sin(angle)+size.y*Math.cos(angle))*Math.sin(tilt),
      (size.x*Math.cos(angle)+size.y*Math.sin(angle))/ratio,
      radius*.53
    )*1.18;
    const vertical=(run?field/Math.min(1,ratio):field)/zoom;
    Object.assign(camera,{left:-vertical*ratio/2,right:vertical*ratio/2,top:vertical/2,bottom:-vertical/2,near:.001*radius,far:radius*18});
    camera.updateProjectionMatrix();
    focus.copy(run?(overview?run.center:run.focus):center);
    if(run)focus.z+=run.height*.42;
    offset.set(Math.sin(azimuth)*Math.cos(elevation),-Math.cos(azimuth)*Math.cos(elevation),Math.sin(elevation));
    camera.position.copy(focus).addScaledVector(offset,radius*6);
    camera.lookAt(focus);
    light.target.position.copy(focus);
    light.position.set(-2,-2,4).multiplyScalar(radius).add(focus);
    renderer.render(scene,camera);
  }
  const resize=new ResizeObserver(()=>{
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    draw();
  });
  const dispose=()=>{
    resize.disconnect();
    const resources=new Set();
    scene.traverse(x=>{if(x.isMesh){resources.add(x.geometry);resources.add(x.material);if(x.isInstancedMesh)resources.add(x)}});
    for(const r of resources)r.dispose();
    light.shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };
  signal.addEventListener('abort',dispose,{once:true});
  canvas.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY,azimuth,elevation];canvas.setPointerCapture(e.pointerId)},{signal});
  canvas.addEventListener('pointermove',e=>{
    if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
    azimuth=drag[2]-(e.clientX-drag[0])*.009;
    elevation=T.MathUtils.clamp(drag[3]+(e.clientY-drag[1])*.009,.035,1.57);
    draw();
  },{signal});
  canvas.addEventListener('lostpointercapture',()=>{drag=null},{signal});
  renderer.setSize(host.clientWidth,host.clientHeight,false);
  draw();
  host.append(canvas);
  resize.observe(host);
  return {
    seek(seconds){const label=run?.pose(seconds);draw();return label},
    scale(factor){zoom=factor?T.MathUtils.clamp(zoom*factor,.55,8):1;draw();return zoom},
    wide(value){overview=value;if(value)elevation=1.5;else elevation=follow;draw()},
    walls(value){run?.walls(value);draw()},
  };
}
