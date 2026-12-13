import * as T from './three.module.min.js';

import {batches,illuminate,loadSurfaces,surface,surfaceTexture} from './surfaces.js';

const base = '/modular-robot/journey/';
const rad = Math.PI / 180;
const {clamp,lerp} = T.MathUtils;
const offset = ([x,y,z,yaw,pitch],d) => new T.Vector3(
  x + d*Math.cos(yaw*rad)*Math.cos(pitch*rad),
  y + d*Math.sin(yaw*rad)*Math.cos(pitch*rad),
  z - d*Math.sin(pitch*rad)
);

// Each run is independent. The exported track ends at the last allowed sample.
export function makeTrack(poses,spec,gate) {
  const points = [], distances = [], bounds = new T.Box3();
  let distance=0, nearest=Infinity, atGate=0;
  for (let i=0;i<poses.length;i+=5) {
    const pose=poses.subarray(i,i+5);
    const rear=offset(pose,spec.axle), center=offset(pose,spec.length/2);
    const gap=Math.hypot(center.x-gate[0],center.y-gate[1]);
    if (points.length) {
      const prev=points.at(-1);
      distance+=Math.hypot(rear.x-prev.x,rear.y-prev.y);
    }
    if (gap<nearest) { nearest=gap; atGate=distance; }
    bounds.expandByPoint(center);
    points.push(rear);
    distances.push(distance);
  }
  function sample(fraction) {
    if (!points.length) return null;
    let lo=0, hi=points.length-1;
    if (fraction>=1) return poses.subarray(hi*5,hi*5+5);
    if (fraction<=0 || !hi) return poses.subarray(0,5);
    const target=distance*fraction;
    while (hi-lo>1) {
      const mid=(lo+hi)>>1;
      if (distances[mid]<=target) lo=mid;
      else hi=mid;
    }
    const alpha=(target-distances[lo])/(distances[hi]-distances[lo] || 1);
    const a=lo*5,b=hi*5;
    const yaw=T.MathUtils.euclideanModulo(poses[b+3]-poses[a+3]+180,360)-180;
    return [lerp(poses[a],poses[b],alpha),lerp(poses[a+1],poses[b+1],alpha),
      lerp(poses[a+2],poses[b+2],alpha),poses[a+3]+yaw*alpha,lerp(poses[a+4],poses[b+4],alpha)];
  }
  return {points,distances,bounds,sample,gateDistance:nearest,length:distance,gateFraction:distance ? atGate/distance : 0};
}

async function read(name,signal,release) {
  const response=await fetch(base+release+'/'+name+'.bin',{signal});
  if (!response.ok) throw new Error('Truck replay data unavailable');
  return response.arrayBuffer();
}

// Only keep the current vehicle in memory when switching sites or approaches.
let cached;
export async function loadModel(id,signal,release='v122') {
  if (cached?.id===id && cached.release===release) return cached.data;
  let data=await read(id,signal,release);
  if (new DataView(data).getUint16(0)===0x1f8b) {
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
    data=await new Response(stream).arrayBuffer();
  }
  signal.throwIfAborted();
  cached={id,data,release};
  return data;
}

const matrix=new T.Matrix4(), color=new T.Color();
function place(mesh,index,data,at,scale,rgb) {
  const x=scale?.[0]??1,y=scale?.[1]??1,z=scale?.[2]??1;
  const m=scale ? at+6 : at+3;
  mesh.setMatrixAt(index,matrix.set(
    data[m]*x,data[m+1]*y,data[m+2]*z,data[at],
    data[m+3]*x,data[m+4]*y,data[m+5]*z,data[at+1],
    data[m+6]*x,data[m+7]*y,data[m+8]*z,data[at+2],
    0,0,0,1
  ));
  mesh.setColorAt(index,color.setRGB(rgb[0],rgb[1],rgb[2],T.SRGBColorSpace));
}

export function buildTruck(data,material) {
  const length=new DataView(data).getUint32(0,true);
  const header=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,length)));
  const {vertices,counts,modes}=header;
  let start=4+length;
  const vertex=new T.InterleavedBuffer(new Float32Array(data,start,6*vertices),6);
  start+=vertices*24;
  const index=new T.BufferAttribute(new Uint32Array(data,start,counts.reduce((a,b)=>a+b)),1);
  start+=index.count*4;
  const frames={};
  for (const [mode,sizes] of Object.entries(modes)) {
    frames[mode]=new Float32Array(data,start,sizes.reduce((a,b)=>a+b)*15);
    start+=frames[mode].byteLength;
  }
  const truck=new T.Group();
  let first=0;
  counts.forEach((count,i)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.InterleavedBufferAttribute(vertex,3,0));
    g.setAttribute('normal',new T.InterleavedBufferAttribute(vertex,3,3));
    g.setIndex(index);
    g.setDrawRange(first,count);
    first+=count;
    // The 0.6.0 bridge leaves only exist in deployed poses. Allocate
    // capacity for the largest state and draw only the current instances.
    const mesh=new T.InstancedMesh(g,material,Math.max(...Object.values(modes).map(m=>m[i])));
    mesh.receiveShadow=true;
    // Shared vertex/index buffers cover all the parts, not an individual part.
    mesh.frustumCulled=false;
    mesh.boundingSphere=new T.Sphere(new T.Vector3(),12);
    truck.add(mesh);
  });
  let active;
  function setMode(name) {
    if (active===name) return;
    const rows=frames[name];
    let at=0;
    for (const [part,mesh] of truck.children.entries()) {
      mesh.count=modes[name][part];
      for (let i=0;i<mesh.count;i++,at+=15) {
        place(mesh,i,rows,at,null,rows.subarray(at+12,at+15));
      }
      mesh.instanceMatrix.needsUpdate=true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate=true;
    }
    active=name;
  }
  setMode('closed');
  return {truck,setMode};
}

// Illustrative name inlay on the measured beam. Keep each gantry's true
// width and headroom, including the portals exported as separate flanges.
function gateName(scene,info) {
  if(!info?.lintel||typeof document==='undefined')return;
  const names={onebailey:'래미안 원베일리',hannam:'한남더힐',eunma:'은마아파트',
    apgujeong:'압구정 현대',bangbae_grand_xi:'방배그랑자이',jamsil:'잠실주공 5단지',
    mokdong:'목동신시가지 7단지',towerpalace:'타워팰리스',olympic:'올림픽선수기자촌'};
  const title=names[info.source.replace(/_\d+$/,'')];
  if(!title)return;
  const [x,y,z,w,d,h]=info.lintel;
  const canvas=document.createElement('canvas');
  canvas.height=128;
  canvas.width=Math.round(canvas.height*Math.max(w,d)/h);
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.fillStyle='#554f48';
  ctx.fillRect(0,0,canvas.width,128);
  ctx.fillStyle='#eee9de';
  ctx.fillRect(0,0,canvas.width,6);
  ctx.font='600 76px sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(title,canvas.width/2,65);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map,roughness:.54});
  mat.addEventListener('dispose',()=>map.dispose());
  for(const side of [-1,1]) {
    const sign=new T.Mesh(new T.PlaneGeometry(Math.max(w,d),h*.91),mat);
    sign.rotation.order='ZXY';
    sign.rotation.x=Math.PI/2;
    sign.rotation.z=(side<0?Math.PI:0)+(w>d?0:Math.PI/2);
    sign.position.set(x+(w>d?0:side*(w/2+.003)),y-(w>d?side*(d/2+.003):0),z);
    scene.add(sign);
  }
}

// Finish the simplified gate solids inside their measured local envelopes.
function gateDetails(scene,rows) {
  const box=new T.BoxGeometry(1,1,1),finishes=new Map();
  function add(parent,finish,w,d,h,x,y,z) {
    if(!finishes.has(finish))finishes.set(finish,
      finish==='glass'?new T.MeshStandardMaterial({color:'#405762',roughness:.19,metalness:.35}):
      surface('metal',finish));
    const mesh=new T.Mesh(box,finishes.get(finish));
    mesh.position.set(x,y,z);
    mesh.scale.set(w,d,h);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
  }
  return (i,kind)=>{
    const [x,y,z]=rows.subarray(i+8,i+11);
    const part=new T.Group(),m=i+11;
    part.matrix.set(
      rows[m],rows[m+1],rows[m+2],rows[i+5],
      rows[m+3],rows[m+4],rows[m+5],rows[i+6],
      rows[m+6],rows[m+7],rows[m+8],rows[i+7],0,0,0,1);
    part.matrixAutoUpdate=false;
    scene.add(part);
    const trim='#404447',stone='#bbb8af';
    if(kind==='booth') {
      const a=-z*.28,b=z-.25;
      add(part,stone,2*x-.08,2*y-.08,z+a,0,0,(a-z)/2);
      add(part,'glass',2*x-.14,2*y-.14,b-a,0,0,(a+b)/2);
      add(part,trim,2*x,2*y,.07,0,0,a);
      add(part,trim,2*x-.06,2*y-.06,.065,0,0,b+.0325);
      add(part,stone,2*x,2*y,.185,0,0,z-.0925);
      for(const side of [-1,1])for(const t of [-1,0,1]) {
        add(part,trim,.064,.064,b-a,side*(x-.058),t*(y-.058),(a+b)/2);
        if(t===0)add(part,trim,.064,.064,b-a,0,side*(y-.058),(a+b)/2);
      }
    } else if(kind==='arm') {
      const n=Math.ceil(z/.24);
      for(let j=0;j<n;j++)add(part,j%2?'#b84c37':'#edece7',2*x,2*y,2*z/n,0,0,z*((2*j+1)/n-1));
    } else if(kind==='glass')add(part,'glass',2*x,2*y,2*z,0,0,0);
    else if(z>Math.max(x,y)){
      add(part,trim,2*x-.012,2*y-.012,2*z,0,0,0);
      const n=Math.ceil(2*z/.82);
      for(let j=0;j<n;j++)add(part,stone,2*x,2*y,2*z/n-.012,0,0,z*((2*j+1)/n-1));
    } else {
      add(part,'#676763',2*x,2*y,2*z-.065,0,0,.0325);
      add(part,trim,2*x-.035,2*y-.035,.065,0,0,.0325-z);
    }
  };
}

// The route scene moves around the truck. Project detail in the fixed site
// frame so foliage never swims against the road while cornering.
function planting(leaf) {
  const mat=new T.MeshStandardMaterial({roughness:leaf?.91:.98});
  mat.name=leaf?'leaves':'bark';
  mat.customProgramCacheKey=()=>mat.name;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.gardenMap={value:surfaceTexture(leaf?'grass_path_2':'wood_table_001')};
    shader.vertexShader='varying vec3 gardenPoint;varying float crownLight;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      gardenPoint=(instanceMatrix*vec4(position,1.)).xyz;
      crownLight=.92+.20*position.z;
      `);
    shader.fragmentShader='varying vec3 gardenPoint;varying float crownLight;uniform sampler2D gardenMap;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec2 gardenUV=vec2(gardenPoint.x+.49*gardenPoint.y,gardenPoint.z+.53*gardenPoint.y);
      ${leaf?`
        float leafLight=texture2D(gardenMap,gardenUV/2.1).g;
        diffuseColor.rgb*=clamp(.52+leafLight*2.1,.6,1.65)*crownLight;
      `:`
        float bark=texture2D(gardenMap,gardenUV*vec2(1.7,.36)).r;
        diffuseColor.rgb*=clamp(.56+bark*9.,.7,1.28);
      `}
      `);
  };
  return mat;
}

// One Bailey represents complete branches with axis-aligned bounds. Fit a
// taper *inside* each bound, aimed away from its trunk. The collision boxes,
// highlighted obstacles and the separate access trial stay untouched.
function branchMatrix(rows,i,stems) {
  const center=new T.Vector3().fromArray(rows,i+5);
  const [w,d,h]=rows.subarray(i+8,i+11);
  const origin=stems.reduce((best,j)=>Math.hypot(center.x-rows[j+5],center.y-rows[j+6])<
    Math.hypot(center.x-rows[best+5],center.y-rows[best+6])?j:best);
  const radius=Math.min(.083,w*.26,d*.26,h*.26);
  const half=new T.Vector3(clamp(center.x-rows[origin+5],radius-w,w-radius),
    clamp(center.y-rows[origin+6],radius-d,d-radius),Math.min(.49,h-radius));
  const length=half.length();
  const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),half.normalize());
  return new T.Matrix4().compose(center,rotation,new T.Vector3(radius,radius,length));
}

export function buildSite(scene,rows,highlight,material,track,clear,info,guide=true) {
  gateName(scene,info);
  const detail=gateDetails(scene,rows);
  const tag=i=>info?.parts[rows[i]];
  // The Hannam lawn and road share the same top plane at -1.60 m.
  // Bias the lawn's depth buffer only, keeping every surveyed transform intact.
  const grass=new T.MeshLambertMaterial({polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:3});
  const groups=[[],[],[],[],[],[],[],[]];
  const boxedTrees=!guide&&info?.source==='onebailey_1';
  const stems=[];
  for (let i=0;i<rows.length;i+=20) {
    const type=rows[i+1];
    const kind=tag(i);
    if(!type&&kind&&kind!=='road'&&rows[i]!==highlight&&
        (kind!=='frame'||Math.min(rows[i+8],rows[i+9],rows[i+10])>.08)){
      detail(i,kind);
      continue;
    }
    const [r,g,b]=rows.subarray(i+2,i+5);
    if(boxedTrees&&!type&&Math.abs(r-.46)<.001&&Math.abs(g-.31)<.001&&Math.abs(b-.19)<.001) {
      const stem=Math.max(rows[i+8],rows[i+9])<.3&&rows[i+10]>1;
      if(stem)stems.push(i);
      groups[rows[i]===highlight?0:stem?5:7].push(i);
      continue;
    }
    const green=g>r+.05&&g>b+.035;
    const crown=type===2||(!type&&green&&rows[i+7]>.65&&Math.max(rows[i+8],rows[i+9])<3);
    const trunk=((r>b+.09&&r>g+.05)||(!guide&&type===1&&r+g+b===0&&info?.source?.startsWith('jamsil_')))&&
      rows[i+7]>0&&rows[i+8]<.42&&rows[i+9]<.42;
    const lawn=!type&&green&&rows[i+10]<.5;
    groups[kind&&!type?0:crown?4:trunk?5+type:lawn?3:type].push(i);
  }
  const box=new T.BoxGeometry(2,2,2);
  const shapes=[box,new T.CylinderGeometry(1,1,2,20).rotateX(Math.PI/2),new T.SphereGeometry(1,14,10),box,
    new T.IcosahedronGeometry(1,!guide&&groups[4].length<512?2:1),
    boxedTrees?new T.CylinderGeometry(.42,1,2,14).rotateX(Math.PI/2):box,
    new T.CylinderGeometry(1,1,2,10).rotateX(Math.PI/2),new T.CylinderGeometry(.36,1,2,9).rotateX(Math.PI/2)];
  groups.forEach((group,k)=>{
    if(!group.length)return;
    const batch=new T.InstancedMesh(shapes[k],k===3 ? grass : material,group.length);
    group.forEach((i,j)=>place(batch,j,rows,i+5,rows.subarray(i+8,i+11),
      rows[i]===highlight ? [1,.26,.08] : tag(i)==='frame' ? [.52,.52,.49] : k===4 ? [.33,.43,.25] : k===5||k===6 ? [.31,.25,.19] : rows.subarray(i+2,i+5)));
    if(!guide&&k>=4) {
      for(const [j,i] of group.entries()) {
        if(rows[i]===highlight)continue;
        if(k===7&&stems.length)batch.setMatrixAt(j,branchMatrix(rows,i,stems));
        // Vary the leaf tint per crown, deterministically across seeks.
        const v=(rows[i]*.61803399)%1;
        if(k===4)batch.setColorAt(j,color.setRGB(.27+.1*v,.39+.12*v,.23+.04*v,T.SRGBColorSpace));
        else batch.setColorAt(j,color.setRGB(.34,.254,.181,T.SRGBColorSpace));
      }
      // Keep the original obstacle highlight in its own material batch.
      if(!group.some(i=>rows[i]===highlight)) {
        batch.material=planting(k===4);
        batch.castShadow=batch.receiveShadow=true;
        batch.userData.foliage=true;
        scene.add(batch);
        return;
      }
    }
    const finishes=group.map(i=>{
      if(rows[i]===highlight) return 'enamel';
      if(k>=4)return 'enamel';
      if(tag(i)==='frame')return 'metal';
      if(tag(i)==='road')return 'asphalt';
      if (k===3 || rows[i+3]>.51 && rows[i+3]>rows[i+2]+.08) return 'ground';
      if(Math.abs(rows[i+2]-.32)<.01 && Math.abs(rows[i+3]-.38)<.01) return 'asphalt';
      if(k===0&&rows[i+10]<.19&&rows[i+8]*rows[i+9]>.45) return 'paving';
      if(k===0&&rows[i+10]>1.7&&rows[i+8]*rows[i+9]>4) return 'wall';
      return 'enamel';
    });
    const start=scene.children.length;
    batches(scene,batch,finishes);
    if(k>=4)for(const child of scene.children.slice(start)){
      child.userData.foliage=true;
      child.material.metalness=0;
      child.material.roughness=.92;
    }
  });
  if(!guide)return;
  let last=-1;
  const marks=new T.InstancedMesh(shapes[2],new T.MeshBasicMaterial(),track.points.length);
  let n=0;
  track.points.forEach((p,i)=>{
    const end=i===track.points.length-1;
    if (!end && track.distances[i]-last<.55) return;
    last=track.distances[i];
    const r=end ? .20 : .085;
    marks.setMatrixAt(n,matrix.makeScale(r,r,r).setPosition(p.x,p.y,p.z+.09));
    marks.setColorAt(n++,color.set(end&&!clear ? 0xfb5025 : 0x22eac0));
  });
  marks.count=n;
  scene.add(marks);
}

export async function mountTruck(host,site,spec,index,trial,signal,release='v122') {
  const [world,model,info]=await Promise.all([read(site+'-routes',signal,release),trial.count && loadModel(spec.id,signal,release),
    release==='v124'?fetch(base+'v125/'+site+'-site.json',{signal}).then(r=>r.json()):null,loadSurfaces()]);
  signal.throwIfAborted();
  const start=index.worldCount*20;
  const poses=new Float32Array(world,4*(start+trial.offset*5),trial.count*5);
  const track=makeTrack(poses,spec,index.gate);
  const scene=new T.Scene();
  scene.background=new T.Color(0xe9f0f2);
  const material=surface('enamel');
  const vehicle=model ? buildTruck(model,material) : null;
  if (vehicle) scene.add(vehicle.truck);
  buildSite(scene,new Float32Array(world,0,start),trial.highlight,material,track,trial.count===trial.samples,info);
  const sun=new T.DirectionalLight(0xfffcf4,2);
  sun.position.set(-6,-4,10);
  scene.add(new T.HemisphereLight(0xffffff,0xc6d4e0,2.14),sun);
  const camera=new T.PerspectiveCamera(43,1,.06,800);
  camera.up.set(0,0,1);
  const renderer=new T.WebGLRenderer({antialias:true});
  illuminate(scene,renderer);
  renderer.localClippingEnabled=true;
  const foreground=new T.Plane();
  for(const mesh of scene.children) {
    if(mesh.material&&!['asphalt','paving','ground','metal'].includes(mesh.material.name)&&mesh.isInstancedMesh)
      mesh.material.clippingPlanes=[foreground];
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  const canvas=renderer.domElement;
  host.append(canvas);
  const target=new T.Vector3().fromArray(trial.focus || [0,0,0]);
  // Tower Palace has a façade directly behind the usual left-hand camera.
  const initial=site==='towerpalace' ? -2.2 : 2.2;
  let heading=0,az=initial,elevation=.51,zoom=1,overview=false,gateView=false,drag;
  function draw() {
    let distance=Math.max(14,spec.length*1.94)*Math.max(1,1/camera.aspect);
    let aim=target;
    if(gateView) {
      const [x,y,z,w,d]=info.lintel;
      aim=new T.Vector3(x,y,z-1.35);
      distance=Math.max(11,w*1.55,d*1.55)/Math.min(1,camera.aspect);
    } else if (overview) {
      aim=track.bounds.getCenter(new T.Vector3());
      const span=track.bounds.getSize(new T.Vector3());
      distance=1.5*Math.max(span.y+14,(span.x+14)/camera.aspect);
    }
    const angle=overview||gateView ? az : heading+az;
    camera.position.set(-Math.cos(angle)*Math.cos(elevation),-Math.sin(angle)*Math.cos(elevation),Math.sin(elevation))
      .multiplyScalar(distance/zoom).add(aim);
    camera.lookAt(aim);
    foreground.normal.subVectors(aim,camera.position).normalize();
    foreground.constant=(overview?distance/zoom:Math.min(6,.68*distance/zoom))-foreground.normal.dot(aim);
    renderer.render(scene,camera);
  }
  function render(fraction,mode) {
    const pose=track.sample(fraction);
    if (pose) {
      vehicle.setMode(fraction===1 && trial.status==='clear' ? mode : 'closed');
      vehicle.truck.position.fromArray(pose);
      heading=pose[3]*rad;
      vehicle.truck.rotation.set(0,pose[4]*rad,heading,'ZYX');
      target.copy(offset(pose,spec.length/2));
      target.z+=1.3;
    }
    draw();
  }
  function resize() {
    const w=host.clientWidth,h=host.clientHeight;
    if (!w || !h) return;
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);
    draw();
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  canvas.addEventListener('pointerdown',event=>{
    canvas.setPointerCapture(event.pointerId);
    drag={x:event.clientX,y:event.clientY,az,elevation};
  },{signal});
  canvas.addEventListener('pointermove',event=>{
    if (!drag) return;
    az=drag.az-(event.clientX-drag.x)*.008;
    elevation=clamp(drag.elevation+(event.clientY-drag.y)*.007,.06,1.56);
    draw();
  },{signal});
  canvas.addEventListener('lostpointercapture',()=>{drag=null;},{signal});
  signal.addEventListener('abort',()=>{
    observer.disconnect();
    scene.traverse(obj=>{
      if (obj.isInstancedMesh) obj.dispose();
      obj.geometry?.dispose();
      if (obj.material && obj.material!==material) obj.material.dispose();
    });
    material.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  },{once:true});
  render(0,'closed');
  resize();
  return {render,gateFraction:track.gateFraction,
    gate(){
      if(!info?.lintel)return;
      gateView=true;
      overview=false;
      az=info.lintel[3]>info.lintel[4]?1.22:.35;
      elevation=.26;
      zoom=1;
      draw();
    },
    view(all) {
      gateView=false;
      overview=all && !!trial.count;
      az=overview ? Math.PI/2 : initial;
      elevation=overview ? 1.51 : .51;
      zoom=1;
      draw();
    },
    zoom(factor) { zoom=clamp(zoom*factor,.45,3); draw(); }
  };
}
