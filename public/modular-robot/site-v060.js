// One local metre frame per estate, kept separate from the road and handling trials.
import * as T from './three.module.min.js';
import {exteriors} from './exteriors-1226.js';
export const closeViews=Object.fromEntries(Object.entries(exteriors).map(([k,r])=>[k,r.camera]));
export function exteriorVersion(site){
  if(!Object.hasOwn(exteriors,site))throw new Error('Unknown site exterior');
  return exteriors[site].version;
}

// street: false for the whole estate, true for the street view, 'work' for the ground around a recorded run.
const viewOf=street=>street==='work'?'work':street?'street':'overview';
export function exteriorFile(site,street=false){
  const code=exteriorVersion(site).replaceAll('.','');
  return 'sites'+code+'/site-v'+code+'-'+site+(street?'_'+viewOf(street):'')+'.bin';
}

export async function exteriorData(read,site,signal,street=false){
  const bytes=await read(exteriorFile(site,street),signal,true);
  const data=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  signal.throwIfAborted();
  checkHeader(data,site,street);
  return data;
}

function checkHeader(data,site,street){
  const count=new DataView(data).getUint32(0,true);
  if(count>4096||count%4)throw new Error('Bad exterior header');
  const h=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,count)));
  if(h.version!==exteriorVersion(site)||h.source!==exteriors[site].source||h.units!=='m'||h.site!==site||h.view!==viewOf(street)||
     !/^[0-9a-f]{64}$/.test(h.source)||h.draws?.length!==1)throw new Error('Wrong site exterior');
  const [copies,n,k,norm,color]=h.draws[0],start=count+4+64;
  if(copies!==1||norm||!color||k%3||n<3||k<3||start+16*n+4*k!==data.byteLength)
    throw new Error('Incomplete site exterior');
  return {start,h,n,k};
}

export function exteriorMesh(data,site,street=false){
  const {start,n,k,h}=checkHeader(data,site,street);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(new Float32Array(data,start,n*3),3));
  geo.setIndex(new T.BufferAttribute(new Uint32Array(data,start+n*12,k),1));
  // Flat shading derives face colour normals. The shadow pass still needs a
  // vertex normal for its receiver offset, including on indexed ground tiles.
  geo.computeVertexNormals();
  geo.setAttribute('color',new T.BufferAttribute(new Uint8Array(data,start+n*12+k*4,n*4),4,true));
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,flatShading:true,vertexColors:true,roughness:.81,metalness:.035});
  const mesh=new T.Mesh(geo,mat);
  mesh.rotation.x=Math.PI/2;
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.name='v'+h.version.replaceAll('.','')+'-'+site+'-'+h.view;
  mesh.userData={...mesh.userData,site,street,version:h.version,sha256:h.source,triangles:k/3};
  geo.computeBoundingBox();
  mesh.userData.bounds=geo.boundingBox.clone().applyMatrix4(new T.Matrix4().makeRotationX(Math.PI/2));
  return mesh;
}

export function exteriorScene(data,{site,street=false}){
  const model=exteriorMesh(data,site,street);
  const box=model.userData.bounds;
  const size=box.getSize(new T.Vector3());
  const center=box.getCenter(new T.Vector3());
  center.z=box.min.z+.34*size.z;
  const camera=closeViews[site];
  if(street)center.fromArray(camera.target);
  const scene=new T.Scene(),span=street?camera.distance*1.7:Math.max(size.x,size.y)*.7;
  scene.background=new T.Color(street?0xe9eaec:0xf4f3f0);
  scene.fog=new T.Fog(scene.background,street?span*.65:span*.74,street?Math.max(span*2.3,102):span*2.25);
  const sun=new T.DirectionalLight(0xfff7e9,street?2.55:2.25);
  sun.position.set(.92,-.72,1.53).multiplyScalar(span).add(center);
  sun.target.position.copy(center);
  sun.castShadow=true;
  sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-span,right:span,bottom:-span,top:span,near:span*.1,far:span*4});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=street?Math.min(.024,span*.00065):span*.00085;
  sun.shadow.bias=street?-.000075:-.00016;
  scene.add(model,sun,sun.target,new T.HemisphereLight(0xf2f6ff,0xc8baa9,street?1.2:1.4));
  return {site,street,scene,model,center,rise:size.z,width:Math.min(size.x,size.y),size,camera};
}

// Two different forward shots. Both the departure and arrival advance in azimuth.
export function exteriorPose(land,progress,index,aspect,azimuth=0,elevation=0,zoom=1) {
  const {camera,center,street,rise,width}=land;
  const q=T.MathUtils.smootherstep(progress,0,1);
  const span=index===0?.54+.47*q:1.03-.49*q;
  const range=street?camera.distance*(index===0?.88+.3*q:1.22-.3*q):Math.max(width*span,2.25*rise);
  const d=range/Math.min(1.1,aspect+.21)/zoom;
  const az=(street?camera.azimuth-.17+.34*q:(index===0?-1.95:-1.34)+.52*q)+azimuth;
  const el=T.MathUtils.clamp((street?camera.elevation+.09*q:(index===0?.55+.31*q:.92-.3*q))+elevation,.095,1.54);
  const eye=new T.Vector3(Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el)).multiplyScalar(d).add(center);
  return {eye,center,d};
}


// The independent inspector uses the same local coordinates, normals and key
// light as the movie. Stand at the street viewpoint instead of viewing it
// through other buildings from far beyond the crop.
export function inspectorFrame(land,aspect){
  const {street,camera,model}=land;
  const fov=street?T.MathUtils.clamp(41/Math.min(aspect,1),41,66):39;
  const az=street?camera.azimuth:-1.15;
  const el=street?camera.elevation+.045:.73;
  const center=land.center.clone();
  if(street)return {az,el,fov,center,range:camera.distance*.94};
  const a=Math.cos(az),b=Math.sin(az),s=Math.sin(el),c=Math.cos(el);
  const v=Math.tan(fov*Math.PI/360),h=aspect*v;
  const attr=model.geometry.getAttribute('position');
  const p=new T.Vector3();
  model.updateMatrix();
  let l=-Infinity,r=-Infinity,t=-Infinity,u=-Infinity;
  // Solve the four frustum inequalities for a centred, padded perspective
  // projection. The gate fits are visual choices, never registration data.
  for(let i=0;i<attr.count;i++){
    p.fromBufferAttribute(attr,i).applyMatrix4(model.matrix).sub(center);
    const f=a*p.x+b*p.y,depth=f*c+p.z*s;
    const horizontal=(-b*p.x+a*p.y)/h,vertical=(-f*s+p.z*c)/v;
    l=Math.max(l,depth-horizontal);r=Math.max(r,depth+horizontal);
    t=Math.max(t,depth+vertical);u=Math.max(u,depth-vertical);
  }
  const dx=(r-l)*h/2,dy=(t-u)*v/2;
  center.x+=-b*dx-a*s*dy;
  center.y+= a*dx-b*s*dy;
  center.z+=c*dy;
  const range=1.058*Math.max((r+l)/2,(t+u)/2);
  if(!Number.isFinite(range)||range<=0)throw Error("Invalid site bounds");
  return {az,el,fov,center,range};
}

export function inspectExterior(host,data,option,signal){
  signal.throwIfAborted();
  const land=exteriorScene(data,option);
  const {scene,model}=land;
  const orbit=new T.PerspectiveCamera(40,1,.18,5200);
  orbit.up.set(0,0,1);
  if(!land.street)scene.fog=null;
  const renderer=new T.WebGLRenderer({antialias:true,powerPreference:"low-power"});
  const canvas=renderer.domElement;
  canvas.dataset.exterior=option.site;
  canvas.dataset.geometry=model.userData.version;
  canvas.dataset.extent=option.street?"street":"exterior";
  renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.02;
  let zoom=1,azimuth=0,elevation=0,drag,frame;
  function draw(){
    if(signal.aborted||!frame)return;
    const a=frame.az+azimuth,e=T.MathUtils.clamp(frame.el+elevation,.039,1.56),c=Math.cos(e);
    orbit.position.set(Math.cos(a)*c,Math.sin(a)*c,Math.sin(e)).multiplyScalar(frame.range).add(frame.center);
    orbit.lookAt(frame.center);
    orbit.zoom=zoom;
    orbit.updateProjectionMatrix();
    renderer.render(scene,orbit);
    canvas.dataset.state="drawn";
  }
  function layout(){
    const w=host.clientWidth,h=host.clientHeight;
    if(signal.aborted||w<1||h<1)return;
    if(frame&&w/h===orbit.aspect&&canvas.width===Math.floor(w*renderer.getPixelRatio()))return;
    orbit.aspect=w/h;
    frame=inspectorFrame(land,orbit.aspect);
    orbit.fov=frame.fov;
    renderer.setSize(w,h,false);
    draw();
  }
  const resize=new ResizeObserver(layout);
  signal.addEventListener('abort',()=>{
    resize.disconnect();
    scene.traverse(o=>o.shadow?.dispose());
    model.geometry.dispose();model.material.dispose();
    renderer.dispose();renderer.forceContextLoss();canvas.remove();
  },{once:true});
  canvas.addEventListener('pointerdown',e=>{
    drag=[e.clientX,e.clientY,azimuth,elevation];
    canvas.setPointerCapture(e.pointerId);
  },{signal});
  canvas.addEventListener('pointermove',e=>{
    if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
    azimuth=drag[2]-(e.clientX-drag[0])*.007;
    elevation=drag[3]+(e.clientY-drag[1])*.007;
    draw();
  },{signal});
  canvas.addEventListener('lostpointercapture',()=>{drag=null},{signal});
  host.append(canvas);layout();resize.observe(host);
  return {
    seek(){return ''},
    wide(){},walls(){},
    scale(factor){
      zoom=factor?T.MathUtils.clamp(zoom*factor,.55,8):1;
      if(!factor){azimuth=0;elevation=0}
      draw();return zoom;
    }
  };
}
