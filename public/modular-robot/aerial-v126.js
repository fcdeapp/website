// Site v0.5.6 is a separate local frame from the driveway trial. The two
// views meet in screen space. No inferred geographic alignment is applied.
import * as T from './three.module.min.js';

export async function aerialData(read,site,signal,kind='aerial') {
  const packed=await read('v126/'+kind+'-'+site+'.bin',signal,true);
  const buffer=await new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  signal.throwIfAborted();
  return buffer;
}

export function aerialModel(buffer,info) {
  const length=new DataView(buffer).getUint32(0,true);
  const {n,l}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)));
  const start=4+length;
  const xyz=new Float32Array(buffer,start,n*3);
  const indices=new Uint32Array(buffer,start+12*n,l);
  const rgb=new Uint8Array(buffer,start+12*n+4*l);
  if(rgb.length!==3*n||l%3)throw Error('Incomplete aerial mesh');
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(xyz,3));
  geometry.setAttribute('color',new T.BufferAttribute(rgb,3,true));
  geometry.setIndex(new T.BufferAttribute(indices,1));
  geometry.computeBoundingBox();
  const bounds=geometry.boundingBox,center=bounds.getCenter(new T.Vector3());
  const size=bounds.getSize(new T.Vector3());
  const rise=size.z,width=Math.min(size.x,size.y);
  center.z=bounds.min.z+.36*rise;

  const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,flatShading:true,roughness:.8});
  material.onBeforeCompile=shader=>{
    shader.uniforms.contourStep={value:info?.step??(rise>100?5:2)};
    shader.vertexShader='varying vec3 localPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;');
    shader.fragmentShader='varying vec3 localPoint;uniform float contourStep;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
        #include <color_fragment>
        vec3 slope=cross(dFdx(localPoint),dFdy(localPoint));
        float vertical=abs(slope.z)/max(length(slope),.00001);
        float height=localPoint.z/contourStep;
        float footprint=max(fwidth(height),.00001);
        float ink=1.-smoothstep(.12,.94,abs(fract(height+.5)-.5)/footprint);
        ink*=smoothstep(.89,.96,vertical)*(1.-smoothstep(.99995,1.,vertical));
        diffuseColor.rgb*=1.-ink*.32*(1.-smoothstep(.13,.45,footprint));
      `);
  };
  const scene=new T.Scene(),model=new T.Mesh(geometry,material);
  scene.background=new T.Color(0xf6f6f5);
  model.castShadow=model.receiveShadow=true;
  const sun=new T.DirectionalLight(0xfff6e8,2.3);
  sun.position.copy(center).add(new T.Vector3(-width,-width*.5,width*1.15));
  sun.target.position.copy(center);
  sun.castShadow=true;
  const span=Math.max(size.x,size.y)*.63;
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.1,far:width*4});
  sun.shadow.mapSize.set(1536,1536);
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00035;
  scene.fog=new T.Fog(scene.background,width*.51,width*1.58);
  scene.add(model,sun,sun.target,new T.HemisphereLight(0xf8fbff,0xccc4bb,1.45));
  return {scene,center,width,rise};
}
