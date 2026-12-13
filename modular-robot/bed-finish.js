import * as T from './three.module.min.js';
import {surface} from './surfaces.js';

// Work in metres, then return to the rig's unit box. Mesh scales and all
// rigid body transforms stay untouched, as do the recorded collision boxes.
function softened(half,radius,steps) {
  const n=2*steps+1,box=new T.BoxGeometry(1,1,1,n,n,n);
  const {position,normal,uv}=box.attributes;
  const h=new T.Vector3(...half),q=new T.Vector3(),outward=new T.Vector3(),p=new T.Vector3();
  const edge=x=>Math.sign(x)*Math.max(0,n*Math.abs(x)-.5);
  for(let i=0;i<position.count;i++) {
    q.fromBufferAttribute(position,i);
    outward.set(edge(q.x),edge(q.y),edge(q.z)).normalize();
    p.set(Math.sign(q.x)*(h.x-radius),Math.sign(q.y)*(h.y-radius),Math.sign(q.z)*(h.z-radius))
      .addScaledVector(outward,radius);
    // Fixed projection per face keeps the weave on a rounded edge continuous.
    uv.setXY(i,(normal.getX(i)?p.y:p.x)/.35,(normal.getZ(i)?p.y:p.z)/.35);
    position.setXYZ(i,p.x/(2*h.x),p.y/(2*h.y),p.z/(2*h.z));
    outward.multiply(h).normalize();
    normal.setXYZ(i,outward.x,outward.y,outward.z);
  }
  return box;
}

function linen() {
  const mat=surface('fabric');
  mat.name='quilted-linen';
  mat.color.setRGB(.80,.78,.72);
  mat.roughness=.84;
  mat.normalScale.setScalar(.52);
  mat.customProgramCacheKey=()=>mat.name;
  mat.onBeforeCompile=shader=>{
    const local='varying vec3 bedLocal;\n';
    shader.vertexShader=local+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      bedLocal=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
    `);
    // Physical height determines the sewn band even when the mattress stands
    // upright. A colour and normal change on the same seam avoids extra shells.
    shader.fragmentShader=local+shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        diffuseColor.rgb*=mix(vec3(1.),texture2D(map,vMapUv).rgb,.36);
      #endif
      float zBed=abs(bedLocal.z);
      float aaBed=max(.0004,fwidth(zBed)*.5);
      float sideBed=1.-smoothstep(.071-aaBed,.071+aaBed,zBed);
      float borderBed=1.-smoothstep(.0025-aaBed,.0025+aaBed,abs(zBed-.088));
      float cordBed=exp(-pow(abs(zBed-.102)*310.,2.));
      vec2 panel=bedLocal.xy;
      vec2 wave=abs(sin(vec2(panel.x+panel.y,panel.x-panel.y)*19.635));
      float quilt=pow(min(wave.x,wave.y),.39);
      float facing=smoothstep(.097,.117,zBed);
      float resolveBed=1.-smoothstep(.010,.045,max(fwidth(panel.x),fwidth(panel.y)));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.34,.49,.56),max(sideBed,borderBed));
      diffuseColor.rgb*=1.+.13*cordBed-.29*(1.-quilt)*facing*resolveBed;
      float reliefBed=.0038*quilt*facing+.0018*cordBed;
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 dxBed=dFdx(-vViewPosition),dyBed=dFdy(-vViewPosition);
      vec3 uBed=cross(dyBed,normal),vBed=cross(normal,dxBed);
      float detBed=dot(dxBed,uBed);
      vec3 gradBed=dFdx(reliefBed)*uBed+dFdy(reliefBed)*vBed;
      normal=normalize(normal-gradBed*sign(detBed)*resolveBed/max(abs(detBed),1.e-11));
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughness,roughnessFactor,.35);
    `);
  };
  return mat;
}

function webbing() {
  const mat=surface('belt','#f77d26');
  mat.name='transport-webbing';
  const weave=mat.onBeforeCompile;
  mat.customProgramCacheKey=()=>mat.name;
  mat.onBeforeCompile=shader=>{
    weave(shader);
    shader.vertexShader='varying float acrossBelt;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      acrossBelt=position.x;
    `);
    shader.fragmentShader='varying float acrossBelt;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float hem=abs(acrossBelt);
      float fw=max(.005,fwidth(hem)*.5);
      diffuseColor.rgb*=1.-.43*smoothstep(.388-fw,.388+fw,hem);
    `);
  };
  return mat;
}

// Body 15 is the complete bed assembly. Share materials across its slats,
// frame and fasteners, but keep the three moving strap faces aligned.
export function dressBed(group,meta) {
  const mat={
    linen:linen(),strap:webbing(),slat:surface('oak','#fff',3.8/1.5),
    frame:surface('enamel'),fastener:surface('metal','#c7ced1'),
    clamp:surface('enamel','#ec7427'),ribbon:surface('belt','#857765'),
    cap:new T.MeshStandardMaterial({color:'#303639',roughness:.68}),
  };
  mat.frame.color.setRGB(.86,.855,.82);
  mat.frame.metalness=.21;
  mat.frame.roughness=.34;
  mat.fastener.metalness=.86;
  mat.fastener.roughness=.32;
  mat.slat.color.setRGB(.91,.72,.48);
  const geometry=new Map();
  let j=0;
  for(const [i,[body,,,center,h]] of meta.parts.entries()) {
    if(body!==15)continue;
    const mesh=group.children[j++],name=meta.names[i];
    if(!mesh||!mesh.position.equals(new T.Vector3(...center)))throw Error('Bed assembly mismatch');
    const kind=name==='mattress'?'linen':name.startsWith('webbing_')?'strap':
      name.includes('curved_slat')?'slat':name.includes('webbing_ribbon')?'ribbon':
      name.includes('socket_fastener')?'fastener':name.includes('foot_cap')?'cap':
      name.startsWith('clamp')?'clamp':'frame';
    mesh.name=name;
    mesh.material=mat[kind];
    if(kind==='fastener')continue;
    const round=name.includes('hollow_round_leg')||kind==='cap';
    const key=round?'round':h.join(',');
    if(!geometry.has(key))geometry.set(key,round?new T.CylinderGeometry(.5,.5,1,24).rotateX(Math.PI/2):
      kind==='linen'?softened(h,.031,6):softened(h,Math.min(.003,.3*Math.min(...h)),2));
    mesh.geometry=geometry.get(key);
  }
}
