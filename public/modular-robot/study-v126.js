import {inspectExterior,exteriorFile} from './site-v060.js?v=1230final';
import {loadAsset} from './scene-input-v1225.js';
import {cameraRig} from './sight.js';
import * as T from './three.module.min.js';
import {entranceModel,gateData} from './entrance-v126.js';
import {illuminate, loadSurfaces, surface, studioReflection} from './surfaces.js';

import {loadFinishes,productFinish,catalogLight,coatingFor,productFile} from './catalog-finish.js?v=1226';
import {productGeometry} from './catalog-v123.js?v=1226';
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

const revision='/modular-robot/journey/v128/';
async function compressed(path,signal){
  const response=await fetch(path,{signal});
  if(!response.ok)throw Error('3D '+response.status);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

// Retain the Blender assembly frame. Merge like finishes without merging
// adjacent metal contacts, insulators and leads into a single CAD colour.
async function wiringModel(key,port,signal){
  const [bytes,library]=await Promise.all([
    compressed(revision+key+'.bin',signal),
    fetch(revision+'hardware/finishes.json',{signal}).then(r=>r.json()),
  ]);
  const {header,take}=unpack(bytes);
  const root=new T.Group(),groups=new Map(),focus=new T.Box3();
  const board=port&&port.slice(0,port.lastIndexOf('_'));
  for(const [id,role,count] of header.parts){
    const xyz=take(count*9);
    if(role==='hatch'&&!key.endsWith('/folded'))continue;
    // Isolate the selected PCB so neighbouring boards cannot occlude its lead.
    if(board&&!id.startsWith(board+'_'))continue;
    if(port&&id===port+'_lead')focus.setFromArray(xyz);
    if(!groups.has(role))groups.set(role,[]);
    groups.get(role).push(xyz);
  }
  for(const [role,parts] of groups){
    const position=new Float32Array(parts.reduce((n,p)=>n+p.length,0));
    let offset=0;
    for(const part of parts){position.set(part,offset);offset+=part.length}
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(position,3));
    geometry.computeVertexNormals();
    const [color,metal,rough,grain]=library[role];
    const mat=['glass','lens','pcb'].includes(role)
      ?new T.MeshPhysicalMaterial({color:new T.Color().fromArray(color),metalness:metal,roughness:rough,clearcoat:.32,clearcoatRoughness:.1})
      :grainMaterial(role,{color,metal,rough,grain});
    mat.side=T.DoubleSide;
    root.add(solid(geometry,studioReflection(mat,metal>.5?5.5:1.65)));
  }
  if(!focus.isEmpty())root.userData.bounds=focus.expandByScalar(.014);
  return root;
}

async function helperScene(run,signal){
  const {strips,target,vehicle}=run.helper;
  const [helper,truck]=await Promise.all([
    wiringModel('hardware/folded','',signal),
    vehicle?compressed(base+'deployed'+vehicle+'.bin',signal).then(b=>assembly(b)):null,
  ]);
  run.item.add(helper);
  if(strips?.length){
    // Survey data is a binary floor map, with no measured wall heights.
    const map=new T.InstancedMesh(new T.BoxGeometry(),surface('wall'),strips.length);
    const matrix=new T.Matrix4();
    strips.forEach(([x,y,w],i)=>map.setMatrixAt(i,matrix.makeScale(w,.0201,.15).setPosition(x,y,.075)));
    map.receiveShadow=true;
    run.root.add(map);
    const walls=run.walls;
    run.walls=full=>{walls(full);map.scale.z=full?12:1};
  }
  if(target){
    const marker=new T.Mesh(new T.RingGeometry(.19,.24,48),new T.MeshStandardMaterial({color:0x3d514e}));
    marker.position.set(target[0],target[1],.004);
    run.root.add(marker);
  }
  if(truck){
    truck.scale.x=-1;
    truck.position.x=truck.userData.bounds.max.x;
    run.root.add(truck);
    run.overview=Math.max(run.overview,truck.position.x+7);
    run.center.x=(truck.position.x-4)/2;
  }
}

// Visual proxies only. Recorded contact tests still use the source solids.
function pedestrian(){
  const root=new T.Group();
  const cloth=grainMaterial('Twill',{color:[.086,.127,.16],metal:0,rough:.84,grain:1400});
  const trouser=grainMaterial('Cotton',{color:[.12,.11,.095],metal:0,rough:.87,grain:1320});
  const skin=new T.MeshStandardMaterial({color:0xb58d73,roughness:.73});
  const shoe=finish('rubber');
  function oval(parent,x,y,z,w,d,h,mat){
    const part=solid(new T.SphereGeometry(1,18,12),mat);
    part.position.set(x,y,z);part.scale.set(w,d,h);parent.add(part);
  }
  function limb(parent,x,y,z,length,r,mat){
    const part=solid(new T.CapsuleGeometry(r,length-2*r,6,14).rotateX(Math.PI/2),mat);
    part.position.set(x,y,z);parent.add(part);
    return part;
  }
  const limbs=[];
  oval(root,0,0,.263,.17,.113,.315,cloth);
  oval(root,0,0,.418,.184,.105,.127,cloth);
  oval(root,0,0,.04,.15,.104,.128,trouser);
  limb(root,0,0,.555,.167,.052,skin);
  oval(root,0,.012,.676,.088,.101,.131,skin);
  oval(root,0,-.011,.719,.092,.099,.092,shoe);
  for(const sign of [-1,1]){
    const leg=new T.Group(),arm=new T.Group();
    arm.position.set(sign*.164,0,.425);
    leg.position.set(sign*.078,0,.036);
    root.add(arm,leg);
    limb(arm,sign*.025,0,-.208,.521,.052,cloth);
    oval(arm,sign*.027,.003,-.496,.036,.04,.071,skin);
    limb(leg,0,0,-.39,.797,.073,trouser);
    oval(leg,0,.048,-.79,.061,.127,.054,shoe);
    limbs.push({sign,leg,arm});
  }
  root.userData.stride=phase=>{
    for(const {sign,leg,arm} of limbs){
      leg.rotation.x=.24*sign*phase;
      arm.rotation.x=-.27*sign*phase;
    }
  };
  return root;
}
function carton(){
  const paper=grainMaterial('Kraft',{color:[.41,.268,.142],metal:0,rough:.85,grain:1900});
  const box=solid(new T.BoxGeometry(),paper);
  const tape=solid(new T.BoxGeometry(.15,1.003,1.004),new T.MeshStandardMaterial({color:0xbd9868,roughness:.35}));
  box.add(tape);
  return box;
}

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

// Alternate product states (doors open, drawers out) are Drive viewer meshes
// with one sRGB vertex colour per finish. journey/v1220/state-finishes.json
// names each colour from the item's own GLB materials, so a state gets the
// same glass, lacquer, metal and fabric as the default view. Colours with no
// match keep the vertex-colour surface of productMesh.
let stateIndex;
async function productState(buffer,key,category,signal){
  stateIndex??=fetch('/modular-robot/journey/v1220/state-finishes.json').then(r=>r.ok?r.json():null).catch(()=>null);
  const index=(await stateIndex)?.states?.[key];
  if(!index)return productMesh(buffer,category);
  const read=async(path,abort,binary)=>{
    const response=await fetch('/modular-robot/journey/'+path,{signal:abort});
    if(!response.ok)throw Error('Catalog '+response.status);
    return binary?response.arrayBuffer():response.json();
  };
  const named=[...new Set(index.finishes.map(row=>row[3]).filter(Boolean))];
  const override=await coatingFor(buffer,{id:index.item,state:key,viewer:index.sha256});
  const finishes=await loadFinishes(read,signal,named.map(name=>({name})),override);
  signal.throwIfAborted();
  const [n,count]=new Uint32Array(buffer,0,2);
  const source=new Int16Array(buffer,8,n*3),colors=new Uint8Array(buffer,8+n*6,n*4);
  const indices=new Uint32Array(buffer.slice(8+10*n),0,count);
  // Millimetres, like the GLB, so the finish grain has the same scale.
  const position=new T.BufferAttribute(Float32Array.from(source,x=>x*.1),3);
  const slot=new Map(index.finishes.map(([r,g,b],i)=>[(r<<16)|(g<<8)|b,i]));
  const faces=index.finishes.map(()=>[]),loose=[];
  for(let f=0;f<count;f+=3){
    const v=4*indices[f],i=slot.get((colors[v]<<16)|(colors[v+1]<<8)|colors[v+2]);
    (i===undefined?loose:faces[i]).push(indices[f],indices[f+1],indices[f+2]);
  }
  const group=new T.Group(),identity=new T.Matrix4();
  const part=(list,material,name)=>{
    if(!list.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',position);
    geo.setIndex(list);
    geo.computeVertexNormals();
    const mesh=new T.InstancedMesh(geo,material,1);
    mesh.setMatrixAt(0,identity);
    mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  };
  index.finishes.forEach(([r,g,b,name],i)=>{
    const color=new T.Color().setRGB(r/255,g/255,b/255,T.SRGBColorSpace);
    const entry=name&&finishes.get(name);
    const material=entry?productFinish({name,pbrMetallicRoughness:{roughnessFactor:entry.roughness??.6,baseColorFactor:[color.r,color.g,color.b,1]}},entry)
      :studioReflection(new T.MeshStandardMaterial({color,roughness:.45,metalness:.2,side:T.DoubleSide}),1.2);
    part(faces[i],material,name??'vertex-colour');
  });
  part(loose,new T.MeshStandardMaterial({color:0x808080,roughness:.6,side:T.DoubleSide}),'unindexed');
  group.scale.setScalar(.001);
  group.userData.finishes=index.finishes.length;
  return group;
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
  const fastener=h.fastenerChannels?take(h.n*h.fastenerChannels):undefined;
  const transport=h.transportChannels?.length?take(h.n*h.transportChannels.length):undefined;
  const frame=(i,b)=>7*(i*h.nb+b);
  const duration=timeline[9*(h.n-1)];
  return {h,timeline,poses,frame,geom,duration,fastener,transport};
}

function replay(buffer,category) {
  const {h,timeline,poses,frame,geom,duration,fastener,transport}=record(buffer);
  const root=new T.Group(),bodies=Array.from({length:h.nb},()=>new T.Group());
  root.add(...bodies);
  const box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,18,10);
  const wheel=new T.CylinderGeometry(1,1,2,32).rotateX(Math.PI/2);
  const steel=studioReflection(new T.MeshStandardMaterial({color:0xb2b6b7,metalness:.65,roughness:.34}),1.2);
  const item=surface(/소파|침대|매트/.test(category)?'fabric':/TV|냉장|건조/.test(category)?'enamel':'walnut',0xd9dbdc);
  const materials={lift:steel,paving:surface('paving'),body:surface('enamel',0xe9eae9),plate:studioReflection(surface('plate'),2.4),rubber:finish('rubber'),tyre:finish('tyre'),hub:finish('hub'),
    enamel:finish('shell'),drive:finish('drive'),wall:surface('wall'),floor:surface(h.uid?'paving':'oak'),hit:surface('enamel',0xb25236),
    wedge:studioReflection(new T.MeshStandardMaterial({color:0x3b86c4,metalness:.72,roughness:.26}),2.2),
    human:new T.MeshStandardMaterial({color:0x36505e,roughness:.72}),
    dog:new T.MeshStandardMaterial({color:0x9c6d42,roughness:.76}),
    cart:finish('drive')};
  const ceiling=.68;
  const cuts=[],walkers=[],fastenerParts=new Map();
  const recordedFinishes=new Map();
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
    let shape=kind===2?ball:kind===5?wheel:kind===3?new T.CapsuleGeometry(geom[j+9],2*geom[j+10],5,10).rotateX(Math.PI/2):box;
    if(kind>=100) {
      const bytes=Uint8Array.from(atob(h.meshes[kind-100]),c=>c.charCodeAt(0));
      shape=new T.BufferGeometry();
      shape.setAttribute('position',new T.BufferAttribute(new Float32Array(bytes.buffer),3));
      shape.computeVertexNormals();
    }
    const finish=materials[h.finishes[i]];
    let mat=layer===6?materials.hit:body===h.item?item:finish??(layer===2?materials.wall:layer===1?materials.floor:materials.enamel);
    if(h.colors){
      const rgb=h.colors[i].slice(0,3),opacity=transport?(h.colors[i][3]??1):1;
      const key=[...rgb,opacity].join();
      if(!recordedFinishes.has(key))recordedFinishes.set(key,new T.MeshStandardMaterial({color:new T.Color(...rgb),roughness:.72,opacity,transparent:opacity<1,depthWrite:opacity===1}));
      mat=recordedFinishes.get(key);
    }
    const role=h.finishes[i];
    const mesh=role==='walker'?pedestrian():role==='crate'?carton():solid(shape,mat);
    if(role==='walker')walkers.push({mesh,body});
    mesh.position.fromArray(geom,j+6);
    if(kind===6)mesh.scale.fromArray(geom,j+9).multiplyScalar(2);
    if(kind===2)mesh.scale.setScalar(geom[j+9]);
    if(kind===5&&role!=='walker')mesh.scale.set(geom[j+9],geom[j+9],geom[j+10]);
    mesh.quaternion.set(geom[j+13],geom[j+14],geom[j+15],geom[j+12]);
    bodies[body].add(mesh);
    if(fastener&&/^(tab_(bar|strap_(left|right))|takeup_nut_(left|right))$/.test(h.names[i])){
      fastenerParts.set(h.names[i],mesh);
    }
    if((h.uid||h.contactStudy)&&body===0&&kind===6){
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
  const bands=(h.belts??[]).map(sites=>({sites,segments:sites.slice(1).map(()=>{
    const mesh=solid(fastener?box:wheel,new T.MeshStandardMaterial({color:0xe87928,roughness:.8}));
    root.add(mesh);
    return mesh;
  })}));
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
    const extra=h.helper?.vehicle?14:h.helper?7:0;
    floor.scale.set(span.x+5+extra,Math.max(h.uid?6:5,span.y+5+extra),.05);
    floor.position.set(center.x,center.y,-.026);
    if(h.helper?.vehicle)floor.position.x=1;
    floor.castShadow=false;
    root.add(floor);
  }
  const target=new T.Quaternion(),next=new T.Vector3();
  const start=new T.Vector3(),end=new T.Vector3(),axis=new T.Vector3(0,0,1),delta=new T.Vector3();
  const across=new T.Vector3(),normal=new T.Vector3(),beltFrame=new T.Matrix4();
  let detail;
  function frameAt(time) {
    let a=0,b=h.n-1;
    while(b-a>1){const mid=(a+b)>>1;if(timeline[9*mid]<=time)a=mid;else b=mid}
    const f=a===b?0:T.MathUtils.clamp((time-timeline[9*a])/(timeline[9*b]-timeline[9*a]),0,1);
    return {a,b,f};
  }
  function pose(time) {
    const {a,b,f}=frameAt(time);
    for(let k=0;k<bodies.length;k++) {
      const j=frame(a,k),p=frame(b,k),body=bodies[k];
      body.position.fromArray(poses,j).lerp(next.fromArray(poses,p),f);
      body.quaternion.set(poses[j+4],poses[j+5],poses[j+6],poses[j+3])
        .slerp(target.set(poses[p+4],poses[p+5],poses[p+6],poses[p+3]),f);
    }
    for(const {mesh,body} of walkers){
      const i=frame(a,body),j=frame(b,body);
      const dx=poses[j]-poses[i],dy=poses[j+1]-poses[i+1];
      if(Math.abs(dx)+Math.abs(dy)>.00001){
        mesh.rotation.z=Math.atan2(-dx,dy);
        mesh.userData.stride(Math.sin(time*5));
      }else mesh.userData.stride(0);
    }
    bands.forEach(({sites,segments},i)=>{
      const tension=T.MathUtils.lerp(timeline[a*9+7+i],timeline[b*9+7+i],f);
      for(const [j,mesh] of segments.entries()){
        // Site-to-site geometry describes a taut path. Slack webbing has its own deformation.
        mesh.visible=tension>=(fastener?5:45);
        if(!mesh.visible)continue;
        const [from,...p0]=sites[j],[to,...p1]=sites[j+1];
        start.fromArray(p0).applyQuaternion(bodies[from].quaternion).add(bodies[from].position);
        end.fromArray(p1).applyQuaternion(bodies[to].quaternion).add(bodies[to].position);
        mesh.position.copy(start).lerp(end,.5);
        delta.subVectors(end,start);
        const length=delta.length();
        if(length<1e-6){mesh.visible=false;continue;}
        delta.divideScalar(length);
        if(fastener){
          across.set(1,0,0).applyQuaternion(bodies[sites[0][0]].quaternion);
          across.addScaledVector(delta,-across.dot(delta));
          if(across.lengthSq()<1e-6)across.set(0,Math.abs(delta.z)<.9?0:1,Math.abs(delta.z)<.9?1:0).cross(delta);
          across.normalize();
          normal.crossVectors(delta,across);
          mesh.scale.set(h.beltWidth,.002,length);
          mesh.quaternion.setFromRotationMatrix(beltFrame.makeBasis(across,normal,delta));
        }else{
          mesh.scale.set(.006,.006,length/2);
          mesh.quaternion.setFromUnitVectors(axis,delta);
        }
      }
    });
    const phase=h.labels[timeline[9*(f>=1?b:a)+1]];
    if(fastener){
      const fastening=/^(APPROACH|PRESS|LOCK|RETRACT|TENSION)_(BAR|STRAP_LEFT|STRAP_RIGHT)$/.exec(phase);
      const rear=fastening?.[1]==='TENSION';
      const part=fastening&&fastenerParts.get(rear?'takeup_nut_'+fastening[2].slice(6).toLowerCase():'tab_'+fastening[2].toLowerCase());
      detail=part?{part,rear}:undefined;
    }
    return phase;
  }
  pose(0);
  const focus=bodies[h.item].position;
  const height=h.contactStudy==='rigging'?.55:h.helper?1.48:h.uid?h.cargo.height:new T.Box3().setFromObject(bodies[h.item]).getSize(new T.Vector3()).z;
  const mission=(h.contactStudy==='mission'||fastener)?time=>{
    const {a,b,f}=frameAt(time), i=9*(f>=1?b:a);
    const sample={deckHeight:timeline[i+6],leftTension:timeline[i+7],rightTension:timeline[i+8]};
    if(fastener)sample.hardware=Array.from(fastener.subarray(i/9*h.fastenerChannels,(i/9+1)*h.fastenerChannels));
    if(transport){
      const start=i/9*h.transportChannels.length;
      sample.transport=Object.fromEntries(h.transportChannels.map((channel,index)=>[channel,transport[start+index]]));
    }
    return sample;
  }:undefined;
  return {root,pose,bodies,focus,height,duration,walls,center,mission,get detail(){return detail},item:bodies[h.item],cargo:h.cargo,helper:h.helper,props:h.props,overview:Math.max(5,span.length()+3.5)};
}

export async function productShell({id,sku,origin,order=[0,1,2]},signal) {
  const read=async path=>{
    const response=await fetch('/modular-robot/journey/'+path,{signal});
    if(!response.ok)throw Error('Catalog '+response.status);
    return response.arrayBuffer();
  };
  const compressed=await read(productFile(id));
  const bytes=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
  const n=new DataView(bytes).getUint32(12,true);
  const glb=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
  const finishes=await loadFinishes(read,signal,glb.materials,await coatingFor(bytes,{id,sku}));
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

export function unpackStudy(buffer,index){
  const view=new DataView(buffer),count=view.getUint32(0,true);
  if(!Number.isInteger(index)||index<0||index>=count||count>16)throw Error('Invalid trial');
  let offset=4*(count+1);
  for(let i=0;i<index;i++)offset+=view.getUint32(4*(i+1),true);
  const end=offset+view.getUint32(4*(index+1),true);
  if(end>buffer.byteLength)throw Error('Truncated trial');
  return buffer.slice(offset,end);
}

const seriesKey=/^study129\/((?:scout|sweep|transfer)-\d{3})\/(\d{1,2})$/;
const study1210Key=/^study1210\/((?:paired|align|exit|gate|link)-\d{3})\/(\d{1,2})$/;
const study1211Key=/^study1211\/((?:pickup|drop)-\d{3})\/(\d{1,2})$/;
const study1212aKey=/^study1212a\/(doors|rigging)\/(\d{1,2})$/;
const study1213aKey=/^study1213a\/(nav|erect|carry)\/(\d{1,2})$/;
const study1214aKey=/^study1214a\/mission\/(\d{1,2})$/;
const study1215Key=/^study1215\/fastening\/(\d{1,2})$/;
const study1216Key=/^study1216\/crossing\/(\d{1,2})$/;
const study1217Key=/^study1217\/crossing\/(\d{1,2})$/;
const study1218Key=/^study(1218|1219)\/([a-z0-9_]+)$/;
const driveObsKey=/^obstacles\/(p[1-4])\/([A-Za-z0-9_]+)$/;
export async function telemetry(asset,signal){
  const pair=seriesKey.exec(asset);
  const s10=study1210Key.exec(asset);
  if(!pair&&!s10&&!/^[0-9a-f]{20}$/.test(asset))throw Error('Unknown trial');
  const url=s10
    ?'/modular-robot/journey/v1210/tel-'+s10[1]+'.bin'
    :'/modular-robot/journey/telemetry/'+(pair?pair[1]:asset)+'.bin';
  const pack=await compressed(url,signal);
  return new Float32Array(unpackStudy(pack,s10?+s10[2]:pair?+pair[2]:0));
}

export async function openView(host,key,category,signal) {
  const live=key.startsWith('live/');
  const interactive=key.startsWith('sense/');
  const trial=/^(trials|live)\/[0-9a-f]{20}$/.test(key);
  const hardware=/^hardware\/(POD|DF1|H1|RAIL|EXTRA|folded)$/.test(key);
  const study=seriesKey.exec(live?key.slice(5):key);
  const s10=study1210Key.exec(live?key.slice(5):key);
  const s11=study1211Key.exec(live?key.slice(5):key);
  const s12=study1212aKey.exec(key);
  const s13=study1213aKey.exec(key);
  const s14=study1214aKey.exec(key);
  const s15=study1215Key.exec(key);
  const s16=study1216Key.exec(key);
  const s17=study1217Key.exec(key);
  const s18=study1218Key.exec(key);
  const driveObs=driveObsKey.exec(key);
  const census=interactive||!!study||!!s10||!!s11||!!s12||!!s13||!!s14||!!s15||!!s16||!!s17||!!s18||trial||/^runs\/[0-9a-f]{20}$/.test(key);
  const original=/^items\/(?:[1-9]\d?|100)$/.test(key);
  let product,buffer,clip;
  if(interactive){
    const [packet]=await Promise.all([compressed('/modular-robot/journey/observations/fixtures.bin',signal),loadSurfaces()]);
    for(let i=0;i<new DataView(packet).getUint32(0,true);i++){
      const trialBuffer=unpackStudy(packet,i);
      if(unpack(trialBuffer).header.site===key.slice(6)){buffer=trialBuffer;break}
    }
    if(!buffer)throw Error('Missing lift fixture');
  }else if(key.startsWith('p0/')){
    const {loadP0,p0Index}=await import('./p0.js');
    const index=await p0Index(signal);
    [clip]=await Promise.all([loadP0(index,key.slice(3),signal),loadSurfaces()]);
    clip.frame();
    product=clip.root;
  }else if(driveObs){
    const {loadDriveObstacle}=await import('./obstacles.js?v=050');
    [clip]=await Promise.all([loadDriveObstacle(driveObs[1],driveObs[2],signal),loadSurfaces()]);
    clip.frame();
    product=clip.root;
  }else if(study){
    const [packet]=await Promise.all([compressed('/modular-robot/journey/v129/'+study[1]+'.bin',signal),loadSurfaces()]);
    buffer=unpackStudy(packet,Number(study[2]));
  }else if(s10){
    const [packet]=await Promise.all([compressed('/modular-robot/journey/v1210/'+s10[1]+'.bin',signal),loadSurfaces()]);
    buffer=unpackStudy(packet,Number(s10[2]));
  }else if(s11){
    const [packet]=await Promise.all([compressed('/modular-robot/journey/v1211/'+s11[1]+'.bin',signal),loadSurfaces()]);
    buffer=unpackStudy(packet,Number(s11[2]));
  }else if(s12){
    const [packet]=await Promise.all([compressed('/modular-robot/journey/v1212a/'+s12[1]+'.bin',signal),loadSurfaces()]);
    buffer=unpackStudy(packet,Number(s12[2]));
  }else if(s13){
    const [packet]=await Promise.all([compressed('/modular-robot/journey/v1213a/'+s13[1]+'.bin',signal),loadSurfaces()]);
    buffer=unpackStudy(packet,Number(s13[2]));
  }else if(s14){
    const [packet]=await Promise.all([compressed('/modular-robot/journey/v1214a/mission.bin',signal),loadSurfaces()]);
    buffer=unpackStudy(packet,Number(s14[1]));
  }else if(s15){
    const [packet]=await Promise.all([compressed('/modular-robot/journey/v1215/fastening.bin',signal),loadSurfaces()]);
    buffer=unpackStudy(packet,Number(s15[1]));
  }else if(s16){
    const [packet]=await Promise.all([compressed('/modular-robot/journey/v1216/crossing.bin',signal),loadSurfaces()]);
    buffer=unpackStudy(packet,Number(s16[1]));
  }else if(s17){
    const [packet]=await Promise.all([compressed('/modular-robot/journey/v1217/crossing.bin',signal),loadSurfaces()]);
    buffer=unpackStudy(packet,Number(s17[1]));
  }else if(s18){
    // One file per run, so a page visit loads only the chosen trial.
    [buffer]=await Promise.all([compressed('/modular-robot/journey/v'+s18[1]+'/runs/'+s18[2]+'.bin',signal),loadSurfaces()]);
  }else if(key==='seoul-v090'){
    // Seoul 0.9.0 city summary, published with the 0.5.9 site records.
    [buffer]=await Promise.all([compressed('/modular-robot/journey/sites059/seoul-v090.bin',signal),loadSurfaces()]);
  }else if(key==='seoul-v0150'){
    // Seoul 0.15.0: the 0.9.0 summary with the 0.13.0 and 0.14.0 registered heights.
    [buffer]=await Promise.all([compressed('/modular-robot/journey/sites1220/seoul-v0150.bin',signal),loadSurfaces()]);
  }else if(key==='gate-bangbae_grand_xi-east'){
    // Photo-based east pedestrian gate from the 0.5.12 release (1.2.20).
    [buffer]=await Promise.all([compressed('/modular-robot/journey/sites1220/'+key+'.bin',signal),loadSurfaces()]);
  }else if(/^site-v0(?:60|70|71[14])-[a-z0-9_]+$/.test(key)){
    const site=key.replace(/^site-v\d+-/,'').replace(/_street$/,''),street=key.endsWith('_street');
    const file=exteriorFile(site,street);
    if(!file.endsWith('/'+key+'.bin'))throw Error('Exterior revision mismatch');
    buffer=await loadAsset(()=>compressed('/modular-robot/journey/'+file,signal),signal);
    return inspectExterior(host,buffer,{site,street},signal);
  }else if(/^site-v057-[a-z0-9_]+$/.test(key)){
    [buffer]=await Promise.all([compressed('/modular-robot/journey/sites057/'+key+'.bin',signal),loadSurfaces()]);
  }else if(hardware){
    [product]=await Promise.all([wiringModel(key,category,signal),loadSurfaces()]);
  }else if(original){
    const [catalog]=await Promise.all([fetch('/modular-robot/journey/v124/catalog/index.json',{signal}).then(r=>r.json()),loadSurfaces()]);
    const item=catalog.items.find(p=>p.id===Number(key.slice(6)));
    product=await productShell({id:item.id,origin:item.origin_mm},signal);
  }else{
    const url=trial?revision+'runs/'+key.split('/')[1]:(census?'/modular-robot/journey/v127/':base)+key;
    [buffer]=await Promise.all([compressed(url+'.bin',signal),loadSurfaces()]);
  }
  signal.throwIfAborted();
  if(!product&&/^F\d/.test(key))product=await productState(buffer,key,category,signal);
  const city=key==='seoul'||key==='seoul-v090'||key==='seoul-v0150',district=key.startsWith('site-'),isSite=city||district;
  const run=census||key.startsWith('run-')?replay(buffer,category):null;
  if(run?.cargo)await dress(run,signal);
  if(run?.helper)await helperScene(run,signal);
  const simulation=interactive?await (await import('./sensor-drive.js')).sensorScene(run,record(buffer),signal):null;
  const obstacle=live&&run?.cargo?await (await import('./p0.js')).obstacleView(run,signal):null;
  signal.throwIfAborted();
  const gate=key.startsWith('gate-')?gateData(buffer,key.slice(5)):null;
  const model=product??run?.root??(gate?entranceModel(gate).group:city?citySurface(buffer):/^F\d/.test(key)?productMesh(buffer,category):assembly(buffer,district,/^(DF|SET|POD|H1)/.test(key)));
  const scene=new T.Scene(),renderer=new T.WebGLRenderer({antialias:true,alpha:true});
  const canvas=renderer.domElement;
  illuminate(scene,renderer);
  // Catalogue products take the softbox studio of the main catalogue view.
  // Its panels are brighter than the room map, so lacquer, chrome and glass
  // show reflections instead of reading as flat silhouettes.
  const studio=Boolean(product&&(original||/^F\d/.test(key)));
  if(studio){
    catalogLight({renderer,scene},signal);
    scene.environmentIntensity=.3;
    renderer.toneMappingExposure=.94;
  }
  scene.environmentRotation.x=Math.PI/2;
  renderer.localClippingEnabled=true;
  renderer.shadowMap.enabled=!isSite;
  renderer.setPixelRatio(Math.min(1.65,devicePixelRatio));
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,100);
  camera.up.copy(up);
  const light=new T.DirectionalLight(0xfff8ee,2.05);
  // With the softbox studio the fill comes from the panels; a full hemisphere
  // on top would wash out beige and white finishes.
  scene.add(model,new T.HemisphereLight(0xfffefa,0xd0cbc3,studio?.8:1.4),light,light.target);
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
  const panel=/^p0\/(I_)?H20/.test(key);
  if(panel)azimuth=-.97;
  if(hardware&&!key.endsWith('folded')){
    elevation=key.endsWith('POD')?.49:key.endsWith('H1')?1.38:1.07;
    if(key.endsWith('POD')&&category)azimuth=1.1;
  }
  if(gate) {
    azimuth=arch?2.84:-1.04;
    elevation=arch?.29:booth?.42:.55;
  }
  let zoom=1,overview=false,drag,fullWalls=false;
  const capture=run?.cargo?cameraRig(renderer,scene,()=>({x:run.focus.x,y:run.focus.y,z:run.focus.z+1.09,
    yaw:new T.Euler().setFromQuaternion(run.item.quaternion,'ZYX').z,along:.68,across:.37}),signal,
    visible=>run.walls(visible||fullWalls)):null;
  const offset=new T.Vector3(),focus=new T.Vector3();
  function draw(){
    if(signal.aborted)return;
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const ratio=w/h;
    // Fit the initial pose to both viewport axes. Keep scale independent
    // of dragging so camera rotation never "pumps" the zoom level.
    const angle=city?0:panel?.97:.63,tilt=city?1.18:district ? .77 : .36;
    const detail=overview?undefined:run?.detail;
    const field=hardware?radius*1.1/Math.min(1,ratio):run?(overview?(interactive?6.5:run.overview):run.helper?.vehicle?4.7:census?Math.max(3.25,run.height+1.4):4.3):Math.max(
      size.z*Math.cos(tilt)+(size.x*Math.sin(angle)+size.y*Math.cos(angle))*Math.sin(tilt),
      (size.x*Math.cos(angle)+size.y*Math.sin(angle))/ratio,
      radius*.53
    )*1.18;
    const viewHeight=detail?(detail.rear ? .46 : .7):field;
    const vertical=(run?viewHeight/Math.min(1,ratio):viewHeight)/zoom;
    Object.assign(camera,{left:-vertical*ratio/2,right:vertical*ratio/2,top:vertical/2,bottom:-vertical/2,near:.001*radius,far:radius*18});
    camera.updateProjectionMatrix();
    focus.copy(run?(overview?run.center:run.focus):center);
    if(interactive&&overview)focus.x=0;
    if(run)focus.z+=run.height*.42;
    if(run?.helper?.vehicle&&!overview)focus.x+=1.12;
    if((obstacle||simulation)&&!overview)focus.x+=T.MathUtils.clamp(-.65-focus.x,0,.8)*.55;
    if(detail)detail.part.getWorldPosition(focus);
    const bearing=detail?.rear?azimuth+Math.PI:azimuth;
    offset.set(Math.sin(bearing)*Math.cos(elevation),-Math.cos(bearing)*Math.cos(elevation),Math.sin(elevation));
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
    capture,
    mission:run?.mission,
    control:simulation?(action,...args)=>{
      const state=simulation.motor[action](...args);
      simulation.update(state);
      draw();
      return state;
    }:undefined,
    observe:obstacle?.observe,
    test:obstacle?(time,kind,y,clock)=>{const x=obstacle.render(time,kind,y,clock);draw();return x}:undefined,
    seek(seconds){clip?.pose(seconds);const label=run?.pose(seconds);draw();return label},
    scale(factor){zoom=factor?T.MathUtils.clamp(zoom*factor,.55,8):1;draw();return zoom},
    wide(value){overview=value;if(value)elevation=1.5;else elevation=follow;draw()},
    walls(value){fullWalls=value;run?.walls(value);draw()},
  };
}
