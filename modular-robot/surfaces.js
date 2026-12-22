import * as T from './three.module.min.js';
import {sceneFiles} from './scene-input-v1225.js';

// All images are local. The dimensional mapping follows each solid, so
// neither the grain nor the upholstery slides when the carrier rolls.
const directory='/modular-robot/journey/materials/';
const profiles={
  oak:['wooden_floor_02',3.8,.63,.16],
  walnut:['wood_table_001',1.7,.64,.21],
  wall:['painted_plaster_wall',2.75,.89,.23],
  fabric:['rough_linen',.38,.88,.42],
  asphalt:['asphalt_02',4.75,.93,.46],
  paving:['concrete_floor_02',4.1,.86,.28],
  plate:['metal_plate',1.55,.63,.35],
  ground:['grass_path_2',3,.99,0],
  metal:['metal_plate',1.4,.4,.06],
  enamel:['painted_plaster_wall',1.2,.46,.04],
  belt:['rough_linen',.16,.7,.28],
};
const textures=new Map();
export function surfaceTexture(file) {return textures.get(file)??null;}
// The image has a horizontal equator. The replay uses +Z as up, while
// three.js samples equirectangular maps with +Y as up by default.
export function studioReflection(mat,strength) {
  mat.envMap=surfaceTexture('studio');
  mat.envMapRotation.x=Math.PI/2;
  mat.envMapIntensity=strength;
  return mat;
}
let ready;

export function loadSurfaces() {
  if (ready) return ready;
  const loader=new T.TextureLoader();
  const files=new Set(['studio']);
  for (const [file] of Object.values(profiles)) {
    files.add(file);
    if (file!=='grass_path_2') {
      files.add(file+'_nor_gl');
      files.add(file+'_rough');
    }
  }
  ready=sceneFiles([...files].map(file=>async()=>{
    if(textures.has(file))return;
    const texture=await loader.loadAsync(directory+file+'.webp');
    if (!file.endsWith('_nor_gl')&&!file.endsWith('_rough')) texture.colorSpace=T.SRGBColorSpace;
    if (file==='studio') texture.mapping=T.EquirectangularReflectionMapping;
    else {
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.anisotropy=4;
    }
    textures.set(file,texture);
  })).catch(err=>{ready=null;throw err;});
  return ready;
}

export function illuminate(scene,renderer) {
  scene.environment=textures.get('studio')??null;
  scene.environmentIntensity=.62;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.06;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
}

// Use the same nominal albedo and optical response as the Cycles render.
// The swatch supplies relief and luminance only. Its original stain must
// not replace the selected site's wood, tile or wall colour.
export function architecturalMaterial(schedule,kind) {
  const spec=schedule.palette[kind];
  if(!spec)throw Error('Missing finish '+kind);
  const [color,roughness,metalness,file,span,strength,opacity]=spec;
  if(opacity<1) {
    const glass=new T.MeshPhysicalMaterial({name:kind,color,roughness,metalness,opacity,
      transparent:true,depthWrite:false,side:T.FrontSide,ior:1.52,clearcoat:.9,clearcoatRoughness:.09});
    return studioReflection(glass,1.55);
  }
  if(!file) {
    const mat=new T.MeshStandardMaterial({name:kind,color,roughness,metalness,side:T.DoubleSide});
    return metalness>.5?studioReflection(mat,3.5):mat;
  }
  return mappedMaterial(kind,color,1,[file,span,roughness,strength]);
}

export function surface(kind,color='#ffffff',units=1) {
  return mappedMaterial(kind,color,units);
}

function mappedMaterial(kind,color,units,recipe) {
  const [file,span,roughness,strength]=recipe??profiles[kind];
  const metal=kind==='plate'||kind==='metal';
  const tint={oak:'#ffffff',walnut:'#ffffff',wall:'#fffbf3',paving:'#dfd9d0',fabric:'#fff8ec',
    plate:'#c8ced2',asphalt:'#afb2b3',ground:'#849068'}[kind];
  const mat=new T.MeshStandardMaterial({
    color:recipe?color:tint??color,roughness,metalness:metal?.58:kind==='enamel'?.24:0,side:T.DoubleSide,
    map:textures.get(file)??null,normalMap:textures.get(file+'_nor_gl')??null,
    roughnessMap:textures.get(file+'_rough')??null,
    normalScale:new T.Vector2(strength,strength),
  });
  const muted=['fabric','belt','metal','plate','enamel','ground','asphalt','paving','walnut','wall'].includes(kind);
  const weight={fabric:.33,belt:.2,metal:.15,plate:.87,enamel:.1,ground:.66,asphalt:.86,paving:.65,walnut:.8,wall:.36}[kind]??.94;
  mat.name=kind;
  const wood=recipe&&file==='wood_table_001';
  mat.customProgramCacheKey=()=>recipe?'architectural-'+file+'-'+span:kind+units;
  mat.onBeforeCompile=shader=>{
    shader.uniforms.scaleMeters={value:units/span};
    shader.vertexShader='uniform float scaleMeters;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      #ifdef USE_MAP
        #ifdef USE_INSTANCING
          vec3 p=(instanceMatrix * vec4(position,1.0)).xyz;
          vec3 n=abs(mat3(instanceMatrix)*normal);
        #else
          vec3 p=position*vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
          vec3 n=abs(normal);
        #endif
        vec2 coord=n.z>=max(n.x,n.y) ? p.xy : (n.y>=n.x ? p.xz : p.yz);
        vMapUv=${wood?'coord.yx':'coord'}*scaleMeters;
        #ifdef USE_NORMALMAP
          vNormalMapUv=vMapUv;
        #endif
        #ifdef USE_ROUGHNESSMAP
          vRoughnessMapUv=vMapUv;
        #endif
      #endif
    `);
    const detail=kind==='fabric'?`
      vec2 uv=vMapUv*0.38;
      vec2 fold=abs(sin(vec2(uv.x+uv.y,uv.x-uv.y)*19.635));
      float stitch=pow(min(fold.x,fold.y),.4);
      diffuseColor.rgb*=.76+.24*stitch;
      float band=abs(uv.y);
      if (band<.073 || abs(band-.089)<.0025) diffuseColor.rgb*=vec3(.48,.61,.65);
    `:'';
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 sampleColor=texture2D(map,vMapUv).rgb;
        ${muted?'sampleColor=mix(vec3(dot(sampleColor,vec3(.299,.587,.114))),sampleColor,.52);':''}
        ${recipe?
          'diffuseColor.rgb*=clamp(dot(sampleColor,vec3(.299,.587,.114))*'+(wood?'9.+.76':'.35+.90')+',.68,1.28);':
          'diffuseColor.rgb*=mix(vec3(1.0),sampleColor,'+weight.toFixed(2)+');'}
        ${detail}
      #endif
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(mix(roughness,roughnessFactor,.48),.22,1.);
    `);
  };
  return mat;
}

// Preserve all transforms, instance colours and clipping planes. Split by
// finish to batch thousands of building solids into a few draw calls.
export function batches(parent,source,kinds) {
  const groups=new Map(),matrix=new T.Matrix4(),color=new T.Color();
  kinds.forEach((kind,i)=>{
    if(!groups.has(kind)) groups.set(kind,[]);
    groups.get(kind).push(i);
  });
  for (const [kind,indices] of groups) {
    const mat=surface(kind);
    if (kind==='ground') {
      mat.polygonOffset=true;
      mat.polygonOffsetFactor=1;
      mat.polygonOffsetUnits=3;
    }
    mat.clippingPlanes=source.material.clippingPlanes;
    mat.clipIntersection=source.material.clipIntersection;
    const batch=new T.InstancedMesh(source.geometry,mat,indices.length);
    indices.forEach((i,j)=>{
      source.getMatrixAt(i,matrix);
      batch.setMatrixAt(j,matrix);
      source.getColorAt(i,color);
      if (kind==='enamel'||kind==='metal') batch.setColorAt(j,color);
    });
    batch.receiveShadow=true;
    batch.castShadow=kind!=='oak'&&kind!=='ground'&&kind!=='asphalt'&&kind!=='paving';
    if (mat.clippingPlanes) mat.clipShadows=true;
    parent.add(batch);
  }
  source.dispose();
}

export function rigMaterial(index,body,color,name) {
  if (name) {
    if (name==='mattress') return surface('fabric');
    if (name.startsWith('webbing_')) return surface('belt','#ef8029');
    if (name.includes('curved_slat')) return surface('oak');
    if (name.startsWith('tyre')) return surface('enamel','#d18739');
    if (name.startsWith('cap')) return surface('metal','#9baebc');
    return surface('enamel',color);
  }
  if(index===114) return surface('fabric');
  if([116,117,118,120,121,122].includes(index)) return surface('belt','#ef8029');
  if (body===15 && index>=62 && index<=99) return surface('oak');
  if (body===15) return surface('enamel',color);
  if (body>=3 && body<=13 && ![4,5,8,9,12,13].includes(body)) return surface('metal',color);
  return surface('enamel',color);
}

export function roomMaterial(id,box,obstruction) {
  if (id===obstruction) return 'enamel';
  if (box.z1<.0001 || /floor_oak|_F4_/.test(id)&&box.z1<.016) return 'oak';
  if (/lever|hinge|spindle|handle/.test(id)) return 'metal';
  if (/D4[124]_|door|casing|wardrobe|wood|cabinet/.test(id)) return 'walnut';
  return 'wall';
}

// Packed local vertices are expressed as signed fractions of the measured
// half-extents. The body transform is applied once, in the apartment frame.
export function roomPositions([,c,h,a],vertices,indices,output,offset=0) {
  for(const i of indices) {
    const x=vertices[3*i]*h[0]/32767;
    const y=vertices[3*i+1]*h[1]/32767;
    const z=vertices[3*i+2]*h[2]/32767;
    output[offset++]=c[0]+a[0]*x+a[1]*y+a[2]*z;
    output[offset++]=c[1]+a[3]*x+a[4]*y+a[5]*z;
    output[offset++]=c[2]+a[6]*x+a[7]*y+a[8]*z;
  }
  return offset;
}

function primitive(geometry) {
  const vertices=geometry.attributes.position.array.map(x=>x*32767);
  const indices=geometry.index.array;
  geometry.dispose();
  return [vertices,indices];
}

const cube=primitive(new T.BoxGeometry(2,2,2));
const cylinder=primitive(new T.CylinderGeometry(1,1,2,24).rotateX(Math.PI/2));

export function apartmentSurfaces(parent,parts,{shapes,meshes,finishes},cut) {
  const groups=new Map();
  for(const {row,floor=false} of parts) {
    const kind=finishes.byId[row[0]];
    const token=kind+(floor?'/floor':'');
    const shape=shapes[row[0]]??0;
    const [v,f]=shape===0?cube:shape===-1?cylinder:meshes[shape-1];
    if(!groups.has(token))groups.set(token,{kind,floor,size:0,items:[]});
    const group=groups.get(token);
    group.size+=3*f.length;
    group.items.push({row,v,f});
  }
  for(const {kind,floor,size,items} of groups.values()) {
    const data=new Float32Array(size);
    let offset=0;
    for(const {row,v,f} of items)offset=roomPositions(row,v,f,data,offset);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(data,3));
    geometry.computeVertexNormals();
    const mat=architecturalMaterial(finishes,kind);
    mat.userData.floor=floor;
    // Keep the entire floor. Cut the foreground wall, trim and door together
    // so neither detached skirting nor a second set of door faces is drawn.
    if(!floor) {
      mat.clippingPlanes=[cut];
      mat.clipShadows=true;
    }
    const mesh=new T.Mesh(geometry,mat);
    mesh.castShadow=!floor&&!mat.transparent;
    mesh.receiveShadow=true;
    parent.add(mesh);
  }
}

export function equipmentMaterial(color) {
  switch(color) {
    case '#e1d9c9': return surface('oak');
    case '#bac7c6': return surface('paving');
    case '#8e9a9d': return surface('asphalt');
    case '#d0dad7': return surface('wall');
    case '#658998': return studioReflection(new T.MeshPhysicalMaterial({
      name:'facade-glass',color:'#638294',metalness:.33,roughness:.16,clearcoat:.94,clearcoatRoughness:.08,
    }),1.9);
    case '#344956': return studioReflection(surface('plate'),1.65);
    case 'lift-trim':case '#a6bab7':case '#879eaa':return studioReflection(new T.MeshStandardMaterial({
      name:'equipment-satin',color:color==='lift-trim'?'#85898e':color==='#879eaa'?'#b3b6b9':'#c6c8c9',
      roughness:.32,metalness:.72,
    }),3.5);
    default:return surface('enamel',color);
  }
}
