import * as T from './three.module.min.js';
import {surfaceTexture,studioReflection} from './surfaces.js';

// The v0.6 truck export stores sqrt(baseColorFactor) as an sRGB instance
// colour. Each CAD mesh has one source swatch across every door pose. The
// v0.8 ladders retain linear glTF factors, converted below for the same key.
const swatches={
  paint: 'e5ebf0 f5f5f1 1a4067 2d706d 486b84 1c334b 006c73 e34420',
  glass: '2e4b5d 1a3140',
  lens: '8fb6cb c2ddec f3f4e9 f7f5db d11f25 ff9319 f6a51d',
  mirror: 'a6bec6 d9e5f3',
  polished: 'dee4e9 9daeb6',
  alloy: 'b7c3c7 7c8a91 5d6c74',
  rail: 'b1c6d1',
  chassis: '35404c 1d2b3b 3e4f5f',
  seal: '1a1e21 39464e',
  rubber: '1f2124 292a2f',
  trim: '1c242b 0d1420 131b26 d3dcdd',
  warning: 'ffab1e f4b62a e3651f',
  timber: 'b07745 c08b59 98673f',
  cloth: '3e4752 d84d14',
  foam: 'a4aca0',
};
const roles=new Map(Object.entries(swatches).flatMap(([role,keys])=>keys.split(' ').map(key=>[key,role])));

// Metalness, roughness, clearcoat. The studio hub and satin shell set the
// values for polished fasteners and the brushed extrusions respectively.
const finish={
  paint:[.15,.31,.44],glass:[.24,.115,.93],lens:[.16,.18,.56],
  mirror:[.92,.105],polished:[.92,.205],alloy:[.68,.33],rail:[.74,.29],
  chassis:[.55,.39],seal:[.025,.78],rubber:[.02,.65],trim:[.25,.42],
  warning:[.18,.34],timber:[0,.58],cloth:[0,.82],foam:[0,.9],
};
// Local texture, span (m), tint strength and normal strength.
const grain={
  paint:['painted_plaster_wall',.46,.026,.016],
  alloy:['metal_plate',.68,.095,.055],
  rail:['metal_plate',1.12,.13,.075],
  chassis:['metal_plate',.83,.14,.066],
  rubber:['painted_plaster_wall',.22,.06,.15],
  timber:['wood_table_001',1.72,.54,.19],
  cloth:['rough_linen',.23,.33,.36],
};
const shadow=new Set(['paint','rail','rubber']);

function coat(role,color) {
  const [metalness,roughness,clearcoat]=finish[role];
  const params={color,metalness,roughness,side:T.DoubleSide,name:'vehicle-'+role};
  const mat=clearcoat?new T.MeshPhysicalMaterial({...params,clearcoat,clearcoatRoughness:roughness*.65}):
    new T.MeshStandardMaterial(params);
  if(metalness>.5||role==='glass')studioReflection(mat,1.85);
  if(!grain[role])return mat;
  const [file,span,weight,strength]=grain[role];
  mat.map=surfaceTexture(file);
  mat.normalMap=surfaceTexture(file+'_nor_gl');
  mat.roughnessMap=surfaceTexture(file+'_rough');
  mat.normalScale.setScalar(strength);
  if(!mat.map)return mat;

  // Project on the local CAD part before the per-instance hinge, steering
  // or wheel rotation. No grain slides over a moving panel or turning tire.
  mat.customProgramCacheKey=()=>'vehicle-local-grain';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.vehicleGrain={value:new T.Vector2(1/span,weight)};
    const uniform='uniform vec2 vehicleGrain;\n';
    shader.vertexShader=uniform+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 axisWeight=abs(normal);
      vec2 localUV=axisWeight.z>=max(axisWeight.x,axisWeight.y) ? position.xy :
        (axisWeight.y>=axisWeight.x ? position.xz : position.yz);
      vMapUv=localUV*vehicleGrain.x;
      #ifdef USE_NORMALMAP
        vNormalMapUv=vMapUv;
      #endif
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv=vMapUv;
      #endif
    `);
    shader.fragmentShader=uniform+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 grainTint=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb*=mix(vec3(1.0),grainTint,vehicleGrain.y);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughness,roughnessFactor,.22);
    `);
  };
  return mat;
}

// Scope caches to the individual vehicle. The player fades its ladder
// independently and disposes materials whenever a route is changed.
function apply(group,truck) {
  const used=new Map(),src=new T.Color();
  group.traverse(mesh=>{
    if(!mesh.isInstancedMesh)return;
    if(truck)mesh.getColorAt(0,src);
    else src.copy(mesh.material.color);
    const key=truck?src.getHexString():src.toArray().map(v=>
      Math.round(255*Math.sqrt(v)).toString(16).padStart(2,'0')).join('');
    const role=roles.get(key);
    if(!role)return;
    const token=truck?role:key;
    if(!used.has(token))used.set(token,coat(role,truck?0xffffff:src));
    mesh.material=used.get(token);
    mesh.receiveShadow=true;
    mesh.castShadow=shadow.has(role);
  });
}

// Run after rearMotion() has loaded even the normally hidden ramp colours.
export function finishTruck(truck) {apply(truck,true)}
export function finishLadder(group) {apply(group,false)}
