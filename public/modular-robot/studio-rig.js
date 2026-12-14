import * as T from './three.module.min.js';
import {studioReflection} from './surfaces.js';

// Colours in the Blender file are already linear. Keep their values, the
// object-space grain scale, and the separately machined hub and tyre.
export function material(name,{color,metal,rough,grain,ribs}) {
  const options={name,color:new T.Color().fromArray(color),metalness:metal,roughness:rough};
  if(name==='Sensor glass')return new T.MeshPhysicalMaterial({...options,clearcoat:1,clearcoatRoughness:.08});
  const mat=new T.MeshStandardMaterial(options);
  if(!grain)return mat;
  // Filter out subpixel grain. The moving pod and the rotating wheels use
  // local metre coordinates so a highlight can move without sliding texture.
  mat.customProgramCacheKey=()=>ribs?'studio-rib':'studio-grain';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.grainScale={value:grain};
    shader.vertexShader='varying vec3 studioLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nstudioLocal=position;');
    shader.fragmentShader='varying vec3 studioLocal;uniform float grainScale;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float footprint=max(length(dFdx(studioLocal)),length(dFdy(studioLocal)));
        float visibleGrain=1.-smoothstep(.26,1.4,footprint*grainScale);
        vec3 cell=fract(floor(studioLocal*grainScale)*vec3(.1031,.1030,.0973));
        cell+=dot(cell,cell.yzx+33.33);
        float noiseStudio=fract((cell.x+cell.y)*cell.z)-.5;
        roughnessFactor+=.065*noiseStudio*visibleGrain;
        diffuseColor.rgb*=1.+.052*noiseStudio*visibleGrain;
        ${ribs?`
          float rib=sin(studioLocal.x*1340.);
          float mask=(1.-smoothstep(.001,.0045,footprint))*smoothstep(.069,.071,studioLocal.z);
          diffuseColor.rgb*=1.+.22*rib*mask;
          roughnessFactor+=.085*rib*mask;
        `:''}
      `);
  };
  return mat;
}

function studioMaterials(finishes) {
  const materials={};
  for(const [key,value] of Object.entries(finishes)) {
    // A fill reflection keeps the shell visible in the shadow beneath
    // the bed, without overexposing the floor or changing the base colour.
    materials[key]=studioReflection(material(key,value),value.metal>.5?8.75:3.5);
  }
  return materials;
}

function readStudio(bytes) {
  const size=new DataView(bytes).getUint32(0,true);
  const {finishes,pieces}=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,size)));
  return {size,pieces,materials:studioMaterials(finishes)};
}

// The platform experiment stores one world pose per simplified solid.
// Preserve those shapes and use the same finishes as the room carrier.
export function platformMaterials(bytes) {
  return readStudio(bytes).materials;
}

export function studioRig(bytes) {
  const {size:header,pieces,materials}=readStudio(bytes);
  const templates={};
  let offset=4+header;
  for(const [name,parts] of Object.entries(pieces)) {
    const group=templates[name]=new T.Group();
    group.name=name;
    for(const [key,vertices,count] of parts) {
      const g=new T.BufferGeometry();
      const buffer=new T.InterleavedBuffer(new Float32Array(bytes,offset,vertices*6),6);
      offset+=buffer.array.byteLength;
      g.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
      g.setAttribute('normal',new T.InterleavedBufferAttribute(buffer,3,3));
      g.setIndex(new T.BufferAttribute(new Uint32Array(bytes,offset,count),1));
      offset+=count*4;
      const mesh=new T.Mesh(g,materials[key]);
      mesh.name=key;
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
    }
  }
  if(offset!==bytes.byteLength)throw Error('Unexpected studio rig data');

  // The transport assembly has a circular swivel under the yoke, and its
  // own lift columns. Only replace render meshes, never a rigid body.
  return (bodies,meta)=>{
    const cursor=new Uint16Array(bodies.length);
    const hidden=[];
    for(const [i,[body,,,center]] of meta.parts.entries()) {
      if(body===15)continue;
      const name=meta.names[i],parent=bodies[body],mesh=parent.children[cursor[body]++];
      if(!mesh.position.equals(new T.Vector3(...center)))throw Error('Carrier assembly mismatch');
      if(name.startsWith('cap')) {
        // The exported wheel already includes its outboard dust cap.
        hidden.push(mesh);
        continue;
      }
      const kind=name.startsWith('housing')?'pod':name.startsWith('tyre')?'wheel':
        name.startsWith('column')?'column':name.startsWith('swivel')?'swivel':null;
      if(kind&&!(kind==='pod'&&meta.names.length!==131)) {
        const part=templates[kind].clone();
        if(kind!=='swivel')part.position.fromArray(center);
        if(kind==='wheel')part.rotation.x=(name.endsWith('L')?-1:1)*Math.PI/2;
        if(kind==='column'){
          const sign=Math.sign(center[0]);
          part.setRotationFromMatrix(new T.Matrix4().set(0,0,sign,0, sign,0,0,0, 0,1,0,0, 0,0,0,1));
        }
        parent.add(part);
        hidden.push(mesh);
      } else {
        mesh.name=name;
        const finish=/^housing/.test(name)?'Satin aluminium':/^caster/.test(name)?'Moulded tread':/^(guide|trunnion)/.test(name)?'Machined hub':
          /^(bearing|nose)/.test(name)?'Satin aluminium':'Bead blasted trim';
        mesh.material=materials[finish];
      }
    }
    for(const mesh of hidden)mesh.removeFromParent();
  };
}

// The general shadow map covers eight metres, too coarse to ground a
// 40 mm tread under the bed. Shade the actual flooring, never a floating
// decal. Both ends use the same live axle positions and a height falloff.
export function groundWheels(group,bodies) {
  const axles=bodies.filter(body=>body.getObjectByName('wheel')).map(body=>body.position);
  if(axles.length!==8)throw Error('Missing transport wheels');
  group.traverse(({material:mat})=>{
    if(!mat||!(mat.userData.floor??(mat.name==='oak')))return;
    const finish=mat.onBeforeCompile;
    const baseKey=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>baseKey+'-wheel-contact';
    mat.onBeforeCompile=shader=>{
      finish(shader);
      shader.uniforms.axles={value:axles};
      const local='varying vec3 floorPoint;\n';
      shader.vertexShader=local+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 floorPosition=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          floorPosition=instanceMatrix*floorPosition;
        #endif
        floorPoint=(modelMatrix*floorPosition).xyz;
      `);
      shader.fragmentShader=local+'uniform vec3 axles[8];\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float cover=0.;
        for(int k=0;k<8;k+=2) {
          vec3 a=axles[k]-floorPoint,b=axles[k+1]-floorPoint;
          float nearFloor=1.-smoothstep(.005,.075,abs(.5*(a.z+b.z)-.05));
          vec2 mid=.5*(a.xy+b.xy);
          float footprintDist=min(dot(a.xy,a.xy),dot(b.xy,b.xy));
          cover+=nearFloor*(.54*exp(-dot(mid,mid)*78.)+.55*exp(-footprintDist*1240.));
        }
        outgoingLight*=1.-min(.84,cover);
        #include <opaque_fragment>
      `);
    };
  });
}
