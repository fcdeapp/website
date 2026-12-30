import {uniqueHorizontalFaces} from './record-surfaces.js?v=1230surface2';
// The estate model around the entrance of a recorded run. It is drawn, never touched by the robot:
// the shapes the robot can touch come from the record.
import * as T from './three.module.min.js';
import {exteriorMesh} from './site-v060.js?v=1230final';
const LIMIT=12;
/** place: {site,y0,rise,floor,yard,front,origin,phi,road}. rooms: boxes of the record that replace the model. */
export function estateLayer(data,place,rooms,planes){
  const mesh=exteriorMesh(data,place.site,'work'),group=new T.Group();
  // An estate mesh is local to this view. Do not change the source index buffer.
  mesh.geometry.setIndex(mesh.geometry.index.clone());
  mesh.userData.duplicateFaces=uniqueHorizontalFaces(mesh.geometry);
  // Prefer the recorded road, threshold and slab at the boundary of the estate cutout.
  Object.assign(mesh.material,{polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2});
  const a=-place.phi*Math.PI/180,[x,y]=place.origin,c=Math.cos(a),s=Math.sin(a);
  group.rotation.z=a;group.position.set(-(c*x-s*y),-(s*x+c*y)+place.y0,-place.road);group.add(mesh);
  const low=Array.from({length:LIMIT},()=>new T.Vector4()),high=Array.from({length:LIMIT},()=>new T.Vector4());
  const list=rooms.slice(0,LIMIT);
  list.forEach(([lo,hi,flat],i)=>{low[i].set(...lo,flat?1:0);high[i].set(...hi,1)});
  const mat=mesh.material;mat.clippingPlanes=planes;mat.clipIntersection=true;mat.clipShadows=true;
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{keepLow:{value:low},keepHigh:{value:high}});
    shader.vertexShader='varying vec3 vPlace;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvPlace=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=`varying vec3 vPlace;uniform vec4 keepLow[${LIMIT}];uniform vec4 keepHigh[${LIMIT}];\n`+
      shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      vec3 face=normalize(cross(dFdx(vPlace),dFdy(vPlace)));
      for(int i=0;i<${LIMIT};i++){
        if(keepHigh[i].w>.5&&all(greaterThan(vPlace,keepLow[i].xyz))&&all(lessThan(vPlace,keepHigh[i].xyz))&&(keepLow[i].w<.5||abs(face.z)>.8))discard;
      }`);
  };
  mat.customProgramCacheKey=()=>'estate';
  return group;
}
