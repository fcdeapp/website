import * as T from './three.module.min.js';
import {surface,studioReflection} from './surfaces.js';

// Gate components are from the same local trial as the truck. Colour,
// transparency, dimensions and poses are supplied by the source MJCF.
function finish(kind,alpha) {
  if(kind==='ramp'){
    const mat=surface('paving');
    mat.color.set(0xffffff);
    return mat;
  }
  if(kind==='glass')return studioReflection(new T.MeshPhysicalMaterial({
    name:'gate-glazing',side:T.DoubleSide,roughness:.17,metalness:.18,
    clearcoat:.85,clearcoatRoughness:.09,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1,
  }),1.4);
  const mat=surface(kind==='frame'?'metal':'enamel');
  mat.metalness=kind==='frame'?.33:.14;
  mat.roughness=kind==='frame'?.45:.58;
  mat.opacity=alpha;
  mat.transparent=alpha<1;
  mat.depthWrite=alpha===1;
  return mat;
}

function tint(piece,highlight) {
  const [r,g,b]=piece.id===highlight?[1,.26,.08]:piece.rgba;
  return new T.Color().setRGB(r,g,b,T.SRGBColorSpace);
}

// One draw call per primitive, surface and opacity. Keep the original
// cylinder axes. Non-primitive meshes already contain local site coordinates.
function batch(pieces,material,highlight) {
  const {shape}=pieces[0];
  if(shape==='mesh') {
    const vertices=[],colors=[];
    for(const piece of pieces) {
      const rgb=tint(piece,highlight);
      for(const i of piece.indices) {
        vertices.push(piece.vertices[3*i],piece.vertices[3*i+1],piece.vertices[3*i+2]);
        colors.push(rgb.r,rgb.g,rgb.b);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    material.vertexColors=true;
    return new T.Mesh(geo,material);
  }
  const geometry=shape==='cylinder'?new T.CylinderGeometry(1,1,2,40).rotateX(Math.PI/2):new T.BoxGeometry(2,2,2);
  const mesh=new T.InstancedMesh(geometry,material,pieces.length);
  const matrix=new T.Matrix4();
  pieces.forEach((piece,i)=>{
    const {axes:a,half:[u,v,w],position:[x,y,z]}=piece;
    matrix.set(a[0]*u,a[1]*v,a[2]*w,x,
      a[3]*u,a[4]*v,a[5]*w,y,
      a[6]*u,a[7]*v,a[8]*w,z,
      0,0,0,1);
    mesh.setMatrixAt(i,matrix);
    mesh.setColorAt(i,tint(piece,highlight));
  });
  return mesh;
}

function assemble(info,pieces,highlight,name) {
  const group=new T.Group(),batches=new Map();
  group.name=name;
  for(const piece of pieces) {
    const kind=info.parts[piece.id],alpha=piece.rgba[3];
    const key=[piece.shape,kind,alpha].join('/');
    if(!batches.has(key))batches.set(key,{kind,alpha,pieces:[]});
    batches.get(key).pieces.push(piece);
  }
  for(const {kind,alpha,pieces} of batches.values()){
    const mesh=batch(pieces,finish(kind,alpha),highlight);
    mesh.userData.gate=kind!=='ramp';
    mesh.userData.ids=pieces.map(p=>p.id);
    mesh.castShadow=alpha===1&&kind!=='ramp';
    mesh.receiveShadow=true;
    group.add(mesh);
  }
  return group;
}

export function gateAssembly(info,highlight) {
  return assemble(info,info.portal.pieces,highlight,'local-gate');
}

// Keep the ramp in the same local scene but outside the framing bounds.
export function entranceRamp(info,highlight) {
  return assemble(info,info.portal.ramp,highlight,'entry-ramp');
}

// Project all eight bounding corners, including those closer than the
// centre. Refit on resize and orbit. Keep room for the status and controls.
export function gateFraming(group,portal,site) {
  const bounds=new T.Box3().setFromObject(group);
  const center=bounds.getCenter(new T.Vector3());
  const span=bounds.getSize(new T.Vector3());
  const half=span.clone().multiplyScalar(.5);
  const corners=Array.from({length:8},(_,i)=>new T.Vector3(
    i&1?half.x:-half.x,i&2?half.y:-half.y,i&4?half.z:-half.z));
  // The One Bailey surface route has no gate crossing. Inspect the
  // underground portal facing the ramp without moving the truck.
  // Look past the tree on the left edge at Mokdong, and past the raised
  // barrier directly behind the approach-side post at Apgujeong.
  const bias=site==='mokdong'?.25:site==='apgujeong'?.3:-.24;
  const az=T.MathUtils.degToRad(portal.approachYaw??0)-Math.PI+bias;
  const depth=direction=>Math.max(...corners.map(p=>p.dot(direction)));
  function distance(camera,angle,elevation) {
    const horizontal=new T.Vector3(-Math.sin(angle),Math.cos(angle),0);
    const forward=new T.Vector3(Math.cos(angle)*Math.cos(elevation),Math.sin(angle)*Math.cos(elevation),-Math.sin(elevation));
    const up=new T.Vector3().crossVectors(forward,horizontal);
    const tan=Math.tan(T.MathUtils.degToRad(camera.fov/2));
    const yMargin=camera.aspect<1.35?1.53:1.34;
    return Math.max(...corners.map(p=>Math.max(Math.abs(p.dot(horizontal))*1.13/camera.aspect,
      Math.abs(p.dot(up))*yMargin)/tan-p.dot(forward)));
  }
  return {center,span,az,distance,depth};
}
