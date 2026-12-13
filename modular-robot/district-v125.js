import * as T from './three.module.min.js';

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
    shader.vertexShader='varying float heightM;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nheightM=position.z;');
    shader.fragmentShader='varying float heightM;uniform float interval;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      float h=heightM/interval;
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
  const blocks=new T.Mesh(objects,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,flatShading:true,roughness:.88}));
  blocks.castShadow=blocks.receiveShadow=true;
  scene.add(blocks);
  if(trees) {
    const canopy=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
      new T.MeshStandardMaterial({roughness:1,color:'#627658',flatShading:true}),trees);
    const m=new T.Matrix4();
    for(let i=0;i<trees;i++){
      const j=i*6;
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

export function districtPass(view,runs,signal) {
  const camera=new T.PerspectiveCamera(40,1,1,3500);
  camera.up.set(0,0,1);
  let renderer,active,lastW,lastH;
  signal.addEventListener('abort',()=>{
    for(const run of runs)run.land?.scene.traverse(o=>{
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
    run.land??=districtModel(run.district,run.info);
    const {scene,width,center,rise}=run.land;
    if(active!==run)renderer.shadowMap.needsUpdate=true;
    active=run;
    const w=view.clientWidth,h=view.clientHeight;
    if(!w||!h)return;
    if(w!==lastW||h!==lastH) {
      renderer.setSize(w,h,false);
      lastW=w;lastH=h;
    }
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
    const t=T.MathUtils.smootherstep(progress,0,1);
    const d=Math.max(width*(.4+.32*t),rise*(1.85+.42*t))/Math.min(1.22,camera.aspect+.28)/(Number(view.dataset.zoom)||1);
    const az=-1.9+.47*t+view.azimuth;
    const el=T.MathUtils.clamp(view.elevation-.07+.34*t,.34,1.48);
    camera.position.set(Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el)).multiplyScalar(d).add(center);
    camera.lookAt(center);
    renderer.domElement.style.display="block";
    renderer.domElement.style.opacity=opacity;
    renderer.render(scene,camera);
  };
}
