import * as T from './three.module.min.js';

const base='/modular-robot/journey/p0/';
export async function p0Index(signal) {
  const res=await fetch(base+'index.json',{signal});
  if(!res.ok)throw Error('P0 manifest '+res.status);
  return res.json();
}

// P0 rigid-link GLBs use packed accessors and LINEAR samplers. Both viewers
// operate in SI Z-up, so only the glTF presentation conversion is omitted.
export function decodeP0(buffer,id) {
  const head=new DataView(buffer),n=head.getUint32(12,true);
  if(head.getUint32(0,true)!==0x46546c67||head.getUint32(24+n,true)!==0x004e4942)throw Error('Invalid P0 GLB');
  const g=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)));
  const anim=g.animations.find(a=>a.name===id);
  if(!anim||g.nodes[0].name!=='SI_Zup_to_Yup')throw Error('Unknown P0 motion '+id);
  function array(i) {
    const a=g.accessors[i],v=g.bufferViews[a.bufferView];
    const Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType];
    if(v.byteStride||a.sparse||!Type)throw Error('Unsupported P0 accessor');
    return new Type(buffer,28+n+(v.byteOffset||0)+(a.byteOffset||0),a.count*({SCALAR:1,VEC3:3,VEC4:4}[a.type]));
  }
  const mats=g.materials.map(({pbrMetallicRoughness:p,doubleSided})=>{
    const [r,g,b,a]=p.baseColorFactor;
    return new T.MeshStandardMaterial({color:new T.Color(r,g,b),roughness:p.roughnessFactor,
      metalness:p.metallicFactor,side:doubleSided?T.DoubleSide:T.FrontSide,opacity:a,transparent:a<1,depthWrite:a>=1});
  });
  const parts=[];
  const nodes=g.nodes.map((v,i)=>{
    const group=new T.Group();
    group.name=v.name;
    if(v.translation)group.position.fromArray(v.translation);
    if(i&&v.rotation)group.quaternion.fromArray(v.rotation);
    if(v.scale)group.scale.fromArray(v.scale);
    if(v.mesh!=null)for(const p of g.meshes[v.mesh].primitives){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.BufferAttribute(array(p.attributes.POSITION),3));
      geo.setAttribute('normal',new T.BufferAttribute(array(p.attributes.NORMAL),3));
      geo.setIndex(new T.BufferAttribute(array(p.indices),1));
      geo.computeBoundingBox();
      const mesh=new T.Mesh(geo,mats[p.material]);
      mesh.castShadow=mesh.receiveShadow=true;
      parts.push(mesh);
      group.add(mesh);
    }
    return group;
  });
  g.nodes.forEach((v,i)=>v.children?.forEach(c=>nodes[i].add(nodes[c])));
  const root=nodes[0],point=new T.Vector3(),rotation=new T.Quaternion();
  const tracks=anim.channels.map(({sampler,target})=>{
    const s=anim.samplers[sampler];
    if((s.interpolation??'LINEAR')!=='LINEAR'||!['translation','rotation'].includes(target.path))throw Error('Unexpected P0 channel');
    return {keys:array(s.input),values:array(s.output),node:nodes[target.node],rot:target.path==='rotation'};
  });
  const duration=Math.max(...tracks.map(t=>t.keys.at(-1)));
  function pose(seconds){
    for(const {keys,values,node,rot} of tracks){
      let lo=0,hi=keys.length-1;
      while(hi-lo>1){
        const mid=(hi+lo)>>1;
        if(keys[mid]<=seconds)lo=mid;else hi=mid;
      }
      const f=hi===lo?0:T.MathUtils.clamp((seconds-keys[lo])/(keys[hi]-keys[lo]),0,1);
      if(rot)node.quaternion.fromArray(values,4*lo).slerp(rotation.fromArray(values,4*hi),f);
      else node.position.fromArray(values,3*lo).lerp(point.fromArray(values,3*hi),f);
    }
  }
  // Per-primitive conservative world boxes. Do not replace an articulated
  // actor by its pelvis, or merge legs, high arms and cargo into one box.
  const box=new T.Box3();
  function scan(seconds,visit){
    pose(seconds);
    root.updateMatrixWorld(true);
    for(const mesh of parts)visit(box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld));
  }
  function frame(){
    const bounds=new T.Box3();
    for(let i=0;i<=60;i++)scan(i*duration/60,b=>bounds.union(b));
    root.userData.bounds=bounds;
    pose(0);
    return bounds;
  }
  pose(0);
  return {root,pose,scan,frame,duration,id};
}

export async function loadP0(index,id,signal) {
  if(!Object.hasOwn(index.clips,id))throw Error('Unknown P0 clip');
  const file=index.clips[id].file;
  const response=await fetch(base+file+'.bin',{signal});
  if(!response.ok)throw Error('P0 '+response.status);
  const buffer=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  signal.throwIfAborted();
  return decodeP0(buffer,id);
}

// Distance from each P0 link to two swept prisms, in metres. In the carry
// tests X runs along the path and Y runs across it. Missing height overlap
// still contributes the vertical clearance, e.g. a hand above the platform.
export function clearances(actor,seconds,lower,load){
  let a=Infinity,b=Infinity;
  actor.scan(seconds,box=>{
    a=Math.min(a,separation(box,lower));
    b=Math.min(b,separation(box,load));
  });
  return {lower:a,load:b};
}
function separation(a,b){
  return Math.hypot(Math.max(0,a.min.x-b.max.x,b.min.x-a.max.x),
    Math.max(0,a.min.y-b.max.y,b.min.y-a.max.y),Math.max(0,a.min.z-b.max.z,b.min.z-a.max.z));
}
export function prism(x0,x1,y,half,z0,z1){
  return new T.Box3(new T.Vector3(x0,y-half,z0),new T.Vector3(x1,y+half,z1));
}

const entries={cross:['H01',-2.04],person:['H18',0],box:['O01',-.39],dog:['D02',-1.9],cart:['W06',-1.935]};
export async function obstacleView(run,signal){
  const index=await p0Index(signal);
  const items=await Promise.all(Object.values(entries).map(([id])=>loadP0(index,id,signal)));
  return liftActors(run,items);
}
export function liftActors(run,items){
  const actors=Object.fromEntries(items.map(item=>[item.id,item]));
  for(const {root} of items){
    root.visible=false;
    root.rotation.z=Math.PI/2;
    run.root.add(root);
  }
  // F057 width 550 mm, supported at 130 mm. Bound both wheel assemblies
  // and retain clearance for the clamp. Sweep through the full entry zone.
  const lower=prism(-2.7,1.6,0,.36,0,.15),load=prism(-2.7,1.6,0,.275,.13,.13+run.height);
  function locate(kind,y){
    const [id,offset]=entries[kind];
    const item=actors[id];
    item.root.position.set(-.54,kind==='person'?y:offset,0);
    return item;
  }
  function observe(kind,clock,y){
    if(!entries[kind])return;
    const item=locate(kind,y);
    const gap=clearances(item,clock,lower,load);
    return {...gap,id:item.id,blocked:Math.min(gap.lower,gap.load)<=.35};
  }
  function render(time,kind,y,clock){
    run.pose(time);
    for(const {root} of items)root.visible=false;
    if(entries[kind]){
      const item=locate(kind,y);
      item.root.visible=true;
      item.pose(clock);
    }
    return run.focus.x;
  }
  return {observe,render};
}
