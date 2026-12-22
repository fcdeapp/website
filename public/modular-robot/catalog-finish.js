import * as T from './three.module.min.js';
import {coating} from './furniture-020.js';

// Data 0.20.0 is one scoped override on the 0.19 catalogue. Bind it to the
// requested product AND the verified GLB (or that exact viewer-state mesh).
export function productFile(id){
  return Number(id)===coating.id?'furniture020/'+coating.sku+'.bin':'v124/catalog/'+id+'.bin';
}
export async function coatingFor(bytes,{id,sku=coating.sku,state,viewer}){
  if(Number(id)!==coating.id)return null;
  const target=coating.states[state??'F042'];
  if(sku!==coating.sku||!target||(state&&target.viewer!==viewer))throw Error('Unregistered product variant');
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  const actual=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
  if(actual!==(state?target.decoded:target.corrected))throw Error('Unverified product finish');
  return {...coating.finish,name:coating.slot,revision:coating.version};
}

// Only fetch packs used by the selected GLB. The index is the material
// table from v0.17, followed by the original sRGB PNG files it references.
export function packName(name) {
  const prefix=name.split('_')[0];
  return ['fr','la','tv','cab','table','chair','final'].includes(prefix)?prefix:'base';
}

export function unpackFinishes(buffer) {
  const size=new DataView(buffer).getUint32(0,true);
  const index=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)));
  for(const entry of Object.values(index)) {
    if(entry.length)entry.png=new Uint8Array(buffer,4+size+entry.start,entry.length);
  }
  return index;
}

export async function loadFinishes(read,signal,materials,override=null) {
  const keys=new Set(materials.map(m=>packName(m.name)));
  const packs=await Promise.all([...keys].map(async key=>
    unpackFinishes(await read('v124/catalog/finish-'+key+'.bin',signal,true))));
  const table=Object.assign({},...packs),loader=new T.TextureLoader();
  const finishes=new Map();
  await Promise.all(materials.map(async ({name})=>{
    if(override&&name===override.name){
      finishes.set(name,{...override});
      return;
    }
    const entry=table[name];
    if(!entry)throw Error('No catalog finish for '+name);
    const {png,...finish}=entry;
    if(png) {
      const url=URL.createObjectURL(new Blob([png],{type:'image/png'}));
      try {
        const map=await loader.loadAsync(url);
        map.colorSpace=T.SRGBColorSpace;
        map.wrapS=map.wrapT=T.RepeatWrapping;
        map.anisotropy=4;
        map.name=name;
        finish.map=map;
      } finally {URL.revokeObjectURL(url);}
    }
    finishes.set(name,finish);
  }));
  signal.throwIfAborted();
  return finishes;
}

// Narrow joints on the refrigerator and cabinet doors are smaller than a
// pixel at the path camera distance. Shade only the edges that face another
// panel. The millimetre gaps and every vertex stay at their source positions.
export function panelJoints(doc) {
  const faces=[];
  for(const {mesh,extras,translation} of doc.nodes) {
    if(!['door_face','door_panel','drawer_front','lid_face'].includes(extras?.role))continue;
    const {attributes}=doc.meshes[mesh].primitives[0];
    const {min,max}=doc.accessors[attributes.POSITION];
    const offset=p=>p.map((x,i)=>x+translation[i]);
    const top=extras.role==='lid_face';
    faces.push({mesh,top,lo:offset(min),hi:offset(max),edges:[1e4,1e4,1e4,1e4]});
  }
  for(const face of faces){
    const {lo,hi,top,edges}=face;
    const v=top?1:2,depth=top?2:1;
    for(const other of faces) {
      if(face===other||other.top!==top||Math.abs(lo[depth]-other.lo[depth])>12)continue;
      for(const axis of [0,v]){
        const cross=axis?0:v;
        if(Math.min(hi[cross],other.hi[cross])-Math.max(lo[cross],other.lo[cross])<12)continue;
        for(const side of [0,1]){
          const gap=side?other.lo[axis]-hi[axis]:lo[axis]-other.hi[axis];
          if(gap>=0&&gap<=14)edges[(axis?2:0)+side]=side?hi[axis]:lo[axis];
        }
      }
    }
  }
  return faces;
}

// No UVs are supplied with the CAD primitives. Project in the original
// millimetre frame so tilting and translating cannot move the grain.
function grain(mat,span,contrast,relief) {
  mat.customProgramCacheKey=()=>'catalog-grain';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.finishScale={value:new T.Vector3(1/span,contrast,relief)};
    const local='varying vec3 panelPosition; varying vec3 panelNormal;\n';
    shader.vertexShader='attribute vec4 jointBounds;attribute float lid; varying vec4 jointDist;\n'+local+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      panelPosition=(instanceMatrix*vec4(position,1.)).xyz;
      panelNormal=normal;
      vec2 axes=vec2(position.x,mix(position.z,position.y,lid));
      jointDist=axes.xxyy-jointBounds;
    `);
    shader.fragmentShader='varying vec4 jointDist;\n'+local+'uniform vec3 finishScale;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 weights=pow(abs(panelNormal),vec3(6.));
        weights/=max(dot(weights,vec3(1.)),.00001);
        vec3 coord=panelPosition*finishScale.x;
        vec3 sampleRGB=texture2D(map,coord.yz).rgb*weights.x+
                       texture2D(map,coord.xz).rgb*weights.y+
                       texture2D(map,coord.xy).rgb*weights.z;
        vec3 variation=sampleRGB-diffuseColor.rgb;
        diffuseColor.rgb=clamp(diffuseColor.rgb+variation*finishScale.y,0.,1.);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+dot(variation,vec3(.333))*finishScale.z,.07,1.);
      `).replace('#include <opaque_fragment>',`
        vec4 border=abs(jointDist);
        float gap=min(min(border.x,border.y),min(border.z,border.w));
        float filterWidth=clamp(fwidth(gap),2.,9.);
        outgoingLight*=.14+.86*smoothstep(.3,2.4+filterWidth,gap);
        #include <opaque_fragment>
      `);
  };
}

// Named finishes distinguish coated sheet, exposed alloy, elastomer and
// glazing even when their diffuse colour is identical. Prefer every supplied
// roughness/metalness value. Only unspecified optical properties are estimated.
export function productFinish({name,pbrMetallicRoughness:pbr},entry) {
  const {family='',map,roughness=pbr.roughnessFactor,rgb}=entry??{};
  const glass=/glass/.test(family)||name==='fr_display';
  const coated=/^(fr|la)_(case|white|beige|black|cotta|cream|greige|option|lavender|rose|realblack|spaceblack|caviar)$/.test(name);
  const metal=family==='metal'||name==='steel_design';
  const cloth=/fabric|leather|upholstery|textile|felt|mesh/.test(family);
  const wood=/oak|walnut|birch|veneer|pine|wood_core|plywood|chair_ash|soundboard|final_wood/.test(name);
  const polished=name==='final_piano_gloss'||name==='la_chrome';
  const color=rgb?new T.Color().setRGB(rgb[0]/255,rgb[1]/255,rgb[2]/255,T.SRGBColorSpace)
    :new T.Color().fromArray(pbr.baseColorFactor);
  const metalness=entry?.metalness??(coated?.42:metal?.78:0);
  // Door and lid glazing transmits light, so the drum or shelf behind it shows.
  // The finish colour tints what passes through. Displays and mirrors stay opaque.
  const clear=glass&&!/display|mirror/.test(name);
  // Dark coated sheet (space black, real black, caviar) reads as a silhouette
  // under the studio light unless its lacquer reflects the softboxes.
  const dark=coated&&color.r+color.g+color.b<.12;
  const params={name,color,map:map??null,metalness,roughness:clear?Math.min(roughness,.08):roughness,side:T.DoubleSide};
  const mat=glass||coated||polished?new T.MeshPhysicalMaterial({...params,
    clearcoat:glass||polished?.84:dark?.92:.58,clearcoatRoughness:glass||polished?.09:dark?.11:.23,
    ...(clear?{transmission:/tint/.test(name)?.62:.9,thickness:5,ior:1.5,
      attenuationColor:color.clone(),attenuationDistance:/tint/.test(name)?.02:.25}:{})
  }):new T.MeshStandardMaterial(params);
  // A transmissive surface takes its colour from the attenuation above.
  if(clear)mat.color.set(1,1,1);
  if(entry?.revision){
    mat.userData.coatingRevision=entry.revision;
    // Smooth coated sheet. Keep the supplied visual RGB estimate.
    mat.clearcoat=.32;
    mat.clearcoatRoughness=.27;
  }
  mat.envMapIntensity=entry?.revision ? .72 : glass||polished?.8:dark?.86:metalness>.1?.68:.28;
  mat.userData.finish=clear?'glazing':dark?'dark-lacquer':glass?'opaque-glass':coated?'coated':metal?'metal':cloth?'textile':wood?'wood':'other';
  mat.defaultAttributeValues={jointBounds:[10000,10000,10000,10000],lid:[0]};
  if(map) {
    grain(mat,cloth?260:wood?930:metal?480:350,cloth?1.45:wood?1.7:1,glass?.14:cloth?.9:.55);
    mat.addEventListener('dispose',()=>map.dispose());
  }
  return mat;
}

// A softbox rig for product finishes. The panels are invisible
// in the product view. Three.js prefilters their radiance per roughness.
function productEnvironment(view,signal) {
  const studio=new T.Scene();
  studio.background=new T.Color(.18,.19,.2);
  const plane=new T.PlaneGeometry(1,1);
  function panel(x,y,z,width,height,intensity) {
    const source=new T.Mesh(plane,new T.MeshBasicMaterial({
      color:new T.Color(intensity,intensity,intensity),side:T.DoubleSide
    }));
    source.position.set(x,y,z);
    source.up.set(0,0,1);
    source.lookAt(0,0,0);
    source.scale.set(width,height,1);
    studio.add(source);
  }
  panel(-4,-2,2,2.6,6,4.2);
  panel(-3,3,.2,1.6,6,2.7);
  panel(2.7,-4,1.1,2.4,4.6,6.5);
  panel(4,1.8,1.1,2.2,4.6,6.5);
  panel(.3,1,5,7,5,2.1);
  panel(1,4,1,1,6,3.5);
  const generator=new T.PMREMGenerator(view.renderer);
  const env=generator.fromScene(studio,.035,.1,30);
  plane.dispose();
  for(const light of studio.children)light.material.dispose();
  generator.dispose();
  signal.addEventListener('abort',()=>env.dispose(),{once:true});
  return env.texture;
}

export function catalogLight(view,signal) {
  view.scene.environment=productEnvironment(view,signal);
  view.scene.environmentIntensity=.26;
}

// Use the same radiance source specifically on reflective payload surfaces.
// Room, vehicle, tyres, clear glass and the rest of the scene retain their lighting.
export function lightPayload(view,signal,object){
  const reflective=new Set();
  object.traverse(node=>{
    const m=node.material;
    if(m&&m.isMeshStandardMaterial&&!m.transmission&&
       (m.userData.coatingRevision||m.metalness>.25||m.userData.finish==='dark-lacquer'))reflective.add(m);
  });
  if(!reflective.size)return;
  const env=productEnvironment(view,signal);
  for(const mat of reflective){
    mat.envMap=env;
    mat.envMapIntensity=mat.name==='la_inox' ? .94 : mat.userData.coatingRevision ? .8 : .66;
    mat.needsUpdate=true;
  }
}
