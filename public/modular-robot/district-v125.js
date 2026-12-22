import * as T from './three.module.min.js';
import {illuminate,surfaceTexture} from './surfaces.js';

// Keep the source RGB, topology and metre coordinates. The distant render
// omits window layers, so the low-contrast glazing is a finish only. Filter
// the repeat in screen space to avoid flicker as the camera pulls away.
function masonry() {
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,flatShading:true,roughness:.86});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.masonryMap={value:surfaceTexture('concrete_floor_02')};
    shader.vertexShader='varying vec3 facadePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfacadePoint=position;');
    shader.fragmentShader='varying vec3 facadePoint;uniform sampler2D masonryMap;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec3 face=cross(dFdx(facadePoint),dFdy(facadePoint));
      face/=max(length(face),1.e-6);
      float upright=1.-smoothstep(.12,.51,abs(face.z));
      vec2 panel=vec2(dot(facadePoint.xy,vec2(face.y,-face.x)),facadePoint.z);
      vec2 cladding=mix(facadePoint.xy,panel,upright);
      float stone=dot(texture2D(masonryMap,cladding/19.).rgb,vec3(.30,.59,.11));
      diffuseColor.rgb*=clamp(.93+.42*stone,.93,1.13);
      vec2 tile=panel/vec2(3.65,3.05);
      vec2 margin=max(fwidth(tile)*.45,vec2(.01));
      vec2 pane=1.-smoothstep(vec2(.33,.266)-margin,vec2(.33,.266)+margin,abs(fract(tile)-.5));
      float glass=upright*pane.x*pane.y*(1.-smoothstep(.36,.85,max(margin.x,margin.y)));
      diffuseColor.rgb*=mix(vec3(1.),vec3(.30,.40,.48),glass);
      `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.29,glass);
      `);
  };
  return mat;
}

// The relief and the local access trial have no surveyed tie. Keep them in
// separate camera passes, using the source metre scale for all three axes.
export async function districtData(read,id,signal) {
  const data=await read('v125/'+id+'-district.bin',signal,true);
  return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
}

export function districtModel(data,info) {
  const [nv,nf,np,nt,trees]=new Uint32Array(data,0,5);
  let offset=20;
  function take(Type,count) {
    const a=new Type(data,offset,count);
    offset+=a.byteLength;
    return a;
  }
  function geometry(n,m) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(take(Float32Array,n*3),3));
    g.setIndex(new T.BufferAttribute(take(Uint32Array,m*3),1));
    g.computeVertexNormals();
    return g;
  }
  const land=geometry(nv,nf),objects=geometry(np,nt);
  const forest=take(Float32Array,trees*6),colors=take(Uint8Array,np*3);
  if(offset!==data.byteLength||nf!==info.ground)throw Error('District data mismatch');
  const scene=new T.Scene();
  scene.background=new T.Color('#f7f7f5');
  land.computeBoundingBox();
  const center=land.boundingBox.getCenter(new T.Vector3());
  const size=land.boundingBox.getSize(new T.Vector3());
  const width=Math.min(size.x,size.y);
  objects.computeBoundingBox();
  const rise=objects.boundingBox.max.z-info.level;
  center.z=info.level+Math.max(Math.min(23,width*.025),rise*.32);
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:1,color:'#a3af91'});
  // Intersections of the source triangles with horizontal planes at
  // absolute multiples of 2 m or 5 m. Screen-space derivatives anti-alias
  // the lines and suppress dense bands on steep slopes.
  material.onBeforeCompile=shader=>{
    shader.uniforms.interval={value:info.step};
    shader.uniforms.lawnMap={value:surfaceTexture('grass_path_2')};
    shader.vertexShader='varying vec3 reliefPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nreliefPoint=position;');
    shader.fragmentShader='varying vec3 reliefPoint;uniform sampler2D lawnMap;uniform float interval;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      // Broad and fine garden grain remain fixed to this district, even
      // while the viewer orbits. Preserve the original contour elevations.
      vec2 groundUV=reliefPoint.xy/72.;
      vec3 turf=texture2D(lawnMap,groundUV).rgb*.55+texture2D(lawnMap,groundUV*3.7).rgb*.45;
      float grain=dot(turf,vec3(.3,.59,.11));
      diffuseColor.rgb*=clamp(.75+.90*grain,.78,1.24);
      float h=reliefPoint.z/interval;
      float w=max(fwidth(h),0.0001);
      float dist=abs(fract(h+.5)-.5);
      float major=1.-step(.1,mod(floor(h+.5),5.));
      float ink=(1.-smoothstep(.15,.95+major*.55,dist/w))*(1.-smoothstep(.13,.45,w));
      diffuseColor.rgb*=1.-ink*(.31+major*.18);
      `);
  };
  const terrain=new T.Mesh(land,material);
  terrain.receiveShadow=true;
  scene.add(terrain);
  // Keep the source building faces crisp and avoid smoothing across roofs.
  objects.setAttribute('color',new T.BufferAttribute(colors,3,true));
  const blocks=new T.Mesh(objects,masonry());
  blocks.castShadow=blocks.receiveShadow=true;
  scene.add(blocks);
  if(trees) {
    const canopy=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
      new T.MeshStandardMaterial({roughness:.96,color:'#627658'}),trees);
    const m=new T.Matrix4(),tone=new T.Color();
    for(let i=0;i<trees;i++){
      const j=i*6;
      canopy.setColorAt(i,tone.setScalar(.79+.36*((i*.61803398875)%1)));
      canopy.setMatrixAt(i,m.makeScale(forest[j+3],forest[j+4],forest[j+5]).setPosition(forest[j],forest[j+1],forest[j+2]));
    }
    canopy.castShadow=canopy.receiveShadow=true;
    scene.add(canopy);
  }
  const sun=new T.DirectionalLight('#fff3df',2.32);
  sun.position.copy(center).add(new T.Vector3(-width,-width*.47,width*.9));
  sun.target.position.copy(center);
  sun.castShadow=true;
  const edge=width*.62;
  Object.assign(sun.shadow.camera,{left:-edge,right:edge,bottom:-edge,top:edge,near:.1,far:width*3.4});
  sun.shadow.mapSize.set(1536,1536);
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.42;
  sun.shadow.bias=-.00016;
  scene.add(sun,sun.target,new T.HemisphereLight('#f8fbff','#ccbea6',1.38));
  scene.fog=new T.Fog(scene.background,width*.39,width*1.34);
  return {scene,width,center,rise};
}

// Leave the origin from a low orbit and approach the destination from
// above. Both flyovers advance in azimuth as the player clock advances.
export function districtShot(index,progress) {
  const t=T.MathUtils.smootherstep(progress,0,1);
  if(index===0)return {span:.4+.32*t,height:1.85+.42*t,az:-1.9+.47*t,el:-.07+.34*t};
  return {span:.75-.30*t,height:2.34-.38*t,az:-1.46+.37*t,el:.32-.35*t};
}

export function districtPass(view,runs,signal,build=districtModel,viewpoint=null) {
  const camera=new T.PerspectiveCamera(40,1,1,3500);
  camera.up.set(0,0,1);
  let renderer,active,lastW,lastH;
  signal.addEventListener('abort',()=>{
    for(const run of runs)for(const m of [run.land,run.frontage])m?.scene.traverse(o=>{
      o.geometry?.dispose();
      o.material?.dispose();
      if(o.isInstancedMesh)o.dispose();
      o.shadow?.dispose();
    });
    renderer?.dispose();
    renderer?.forceContextLoss();
    renderer?.domElement.remove();
  },{once:true});
  return (index,progress,opacity)=>{
    if(opacity<=0) {
      if(renderer)renderer.domElement.style.display="none";
      return;
    }
    if(!renderer) {
      renderer=new T.WebGLRenderer({antialias:true});
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
      renderer.toneMapping=T.ACESFilmicToneMapping;
      renderer.shadowMap.enabled=true;
      renderer.shadowMap.type=T.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate=false;
      renderer.domElement.style.cssText='position:absolute;inset:0;pointer-events:none';
      view.append(renderer.domElement);
    }
    const run=runs[index];
    // Keep gate geometry and road coordinates separate. The approach view is
    // a cut, never a transform guessed between two independently sourced scenes.
    const split=index?.58:.42;
    const near=!!(viewpoint&&run.street&&(index?progress>=split:progress<split));
    const land=near?(run.frontage??=build(run.street,{...run.info,street:true}))
                   :(run.land??=build(run.district,run.info));
    const {scene,width,center,rise}=land;
    if(active!==land){
      illuminate(scene,renderer);
      scene.environmentIntensity=.26;
      renderer.toneMappingExposure=.98;
      renderer.shadowMap.needsUpdate=true;
    }
    active=land;
    const w=view.clientWidth,h=view.clientHeight;
    if(!w||!h)return;
    if(w!==lastW||h!==lastH) {
      renderer.setSize(w,h,false);
      lastW=w;lastH=h;
    }
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    if(viewpoint){
      const f=progress<split?progress/split:(progress-split)/(1-split);
      const {eye,center:aim}=viewpoint(land,f,index,camera.aspect,view.azimuth,view.elevation-.66,Number(view.dataset.zoom)||1);
      camera.position.copy(eye);
      camera.lookAt(aim);
      renderer.domElement.dataset.exterior=(near?'street-':'overview-')+run.info.site;
      renderer.domElement.dataset.geometry=land.model.userData.version;
    }else{
      const shot=districtShot(index,progress);
      const d=Math.max(width*shot.span,rise*shot.height)/Math.min(1.22,camera.aspect+.28)/(Number(view.dataset.zoom)||1);
      const az=shot.az+view.azimuth;
      const el=T.MathUtils.clamp(view.elevation+shot.el,.34,1.48);
      camera.position.set(Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el)).multiplyScalar(d).add(center);
      camera.lookAt(center);
    }
    renderer.domElement.style.display="block";
    renderer.domElement.style.opacity=opacity;
    renderer.render(scene,camera);
  };
}
