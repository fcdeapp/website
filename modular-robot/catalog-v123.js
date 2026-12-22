import {architecturalMaterial,apartmentSurfaces} from './surfaces.js';
import {loadFinishes,productFinish,catalogLight,panelJoints,coatingFor,productFile} from './catalog-finish.js?v=1226';
import * as T from './three.module.min.js';

function documentOf(bytes) {
  const n=new DataView(bytes).getUint32(12,true);
  return JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
}

// The release's Z-up GLBs have millimetre positions and translation-only
// instances. Share the original material across all its part prototypes.
export function productGeometry(bytes,origin,finishes,doc=documentOf(bytes)) {
  const n=new DataView(bytes).getUint32(12,true);
  const group=new T.Group(),matrix=new T.Matrix4();
  const instances=doc.meshes.map(()=>[]);
  const panels=panelJoints(doc);
  const materials=doc.materials.map(m=>productFinish(m,finishes?.get(m.name)));
  for (const node of doc.nodes) if(node.mesh!=null)instances[node.mesh].push(node.translation);
  function attribute(index,Type,stride) {
    const a=doc.accessors[index],v=doc.bufferViews[a.bufferView];
    return new T.BufferAttribute(new Type(bytes,28+n+(v.byteOffset||0)+(a.byteOffset||0),a.count*stride),stride);
  }
  doc.meshes.forEach(({primitives,name},index)=>{
    const p=primitives[0],geometry=new T.BufferGeometry();
    geometry.setAttribute('position',attribute(p.attributes.POSITION,Float32Array,3));
    geometry.setIndex(attribute(p.indices,Uint32Array,1));
    geometry.computeVertexNormals();
    const faces=panels.filter(p=>p.mesh===index);
    if(faces.length) {
      geometry.setAttribute('jointBounds',new T.InstancedBufferAttribute(new Float32Array(faces.flatMap(p=>p.edges)),4));
      geometry.setAttribute('lid',new T.InstancedBufferAttribute(new Float32Array(faces.map(p=>Number(p.top))),1));
    }
    const mesh=new T.InstancedMesh(geometry,materials[p.material],instances[index].length);
    mesh.name=name;
    instances[index].forEach((p,i)=>mesh.setMatrixAt(i,matrix.makeTranslation(p[0]-origin[0],p[1]-origin[1],p[2]-origin[2])));
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  });
  group.scale.setScalar(.001);
  return group;
}

function doorway(view,opening,trial) {
  const layers=[[],[],[]];
  const section=new T.Plane(new T.Vector3(0,0,-1),2.38);
  const limits=[section,new T.Plane(new T.Vector3(1,0,0),.25),
    new T.Plane(new T.Vector3(-1,0,0),.25),new T.Plane(new T.Vector3(0,1,0),1.46),
    new T.Plane(new T.Vector3(0,-1,0),1.46)];
  opening.rows.forEach((row,i)=>{
    const [id,[,y,z],half]=row;
    const hit=trial.blocked_state==='passage'&&i===trial.object_index;
    if(!hit&&(/^(C4[12]_|P41_)|:ceiling_|:fixing:/.test(id)||z>2.4||(z>2.26&&half[2]<.01)))return;
    const door=/D4[124]_|:d4[124]_door:/.test(id);
    const frame=door&&Math.abs(y)<.65&&/jamb|stop|casing/.test(id);
    layers[frame||Math.abs(y)<.28?1:y<0?0:2].push({row});
  });
  const sides=layers.map(parts=>{
    const group=new T.Group();
    apartmentSurfaces(group,parts,opening,section);
    for(const mesh of group.children){
      const mat=mesh.material;
      mat.clippingPlanes=limits;
      mat.userData.restOpacity=mat.opacity;
    }
    view.scene.add(group);
    return group;
  });
  const floor=new T.Mesh(view.box,architecturalMaterial(opening.finishes,opening.finishes.floor));
  floor.scale.set(7,4,.05);
  floor.position.z=-.026;
  floor.receiveShadow=true;
  view.scene.add(floor);
  // Keep the far jamb and the tested stop. Only fade the partition that
  // would otherwise obscure the object as it moves or the viewer orbits.
  return (p,direction)=>{
    for(const i of [0,2]) {
      const front=(i-1)*direction.y;
      const occlusion=T.MathUtils.smoothstep(front,.02,.32)*
        T.MathUtils.smoothstep(-p.x*direction.x,-.12,.1);
      for(const mesh of sides[i].children) {
        const mat=mesh.material;
        const glass=mat.userData.restOpacity<1;
        mat.opacity=(1-occlusion)*mat.userData.restOpacity;
        mat.transparent=glass||occlusion>0;
        mat.depthWrite=!mat.transparent;
        mesh.castShadow=!glass&&occlusion<.5;
        mesh.visible=occlusion<1;
      }
    }
  };
}

async function cargoBay(site,signal) {
  const [{buildTruck,loadModel},{finishTruck},{fleet}]=await Promise.all([
    import('./truck-v122.js'),import('./vehicle-finish.js'),import('./move-v123.js')
  ]);
  const data=await loadModel(site,signal,'v124');
  return view=>{
    const model=buildTruck(data);
    model.setMode('rear_only');
    finishTruck(model.truck);
    // The sweep takes the inner rear face, 26 mm beyond the bridge hinge,
    // and the deck surface as its origin. The truck faces along +X.
    const spec=fleet[site];
    model.truck.rotation.z=Math.PI;
    model.truck.position.set(spec.sill+.026,0,.02-spec.deck);
    const side=new T.Plane(),roof=new T.Plane(new T.Vector3(0,0,-1),1.67);
    for(const mesh of model.truck.children) {
      mesh.material.clippingPlanes=[side,roof];
      mesh.material.clipShadows=true;
    }
    view.scene.add(model.truck);
    return (p,direction)=>{
      // Slope the cut so the deployed bridge and deck stay intact.
      side.normal.set(0,direction.y>0?-1:1,-.94);
      side.constant=1.25+2*(1-T.MathUtils.smoothstep(Math.abs(direction.y),.1,.55));
      side.normalize();
    };
  };
}

// Indicate the nearby edges of the exact test obstruction as the product
// stops. A wall can span several metres beyond the actual contact area.
function markContact(view,trial,boxes,travel) {
  if(trial.blocked_state!=='passage')return;
  const [x,y,z,w,d,h]=boxes[trial.object_index];
  const center=trial.start_m.map((v,i)=>i===0?v+travel:v);
  const planes=[];
  for(const [i,mm] of trial.size_mm.entries()){
    const radius=mm/2000+trial.reserve_mm/1000+.035;
    for(const sign of [-1,1]) {
      const axis=new T.Vector3().setComponent(i,sign);
      planes.push(new T.Plane(axis,radius-sign*center[i]));
    }
  }
  const outline=new T.LineSegments(new T.EdgesGeometry(view.box),new T.LineBasicMaterial({
    clippingPlanes:planes,color:'#bf512c',transparent:true,depthWrite:false,depthTest:false,toneMapped:false
  }));
  outline.position.set(x,y,z);
  outline.scale.set(2*w,2*d,2*h);
  outline.renderOrder=1;
  view.scene.add(outline);
  return f=>{outline.material.opacity=.82*T.MathUtils.smoothstep(f,.65,1);};
}

export async function prepareProduct(read,signal,{item,site,dimensions,profile}) {
  const path='v124/catalog/';
  const solo=site==='solo',truck=/^\d/.test(site);
  const [world,surround,asset]=await Promise.all([
    solo?null:read(path+site+'.json',signal),
    solo?null:truck?cargoBay(site,signal):Promise.all([
      read(path+site+'-opening.json',signal),read('v125/'+site+'-finishes.json',signal)
    ]).then(([door,finishes])=>({...door,finishes})),
    read(productFile(item),signal,true).then(async data=>{
      const bytes=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
      const doc=documentOf(bytes);
      const finishes=await loadFinishes(read,signal,doc.materials,await coatingFor(bytes,{id:item}));
      return {bytes,doc,finishes};
    }),
  ]);
  const {origin_mm,dims_mm}=JSON.parse(dimensions);
  const trial=world?.trials.find(r=>r.id===Number(item)&&r.bottom_mm+'-'+r.reserve_mm===profile);
  if(!solo&&!trial)throw Error('Trial unavailable');
  const travel=solo?0:Math.max(0,trial.travel_m-(trial.clear?0:.001));
  const duration=travel>0?5:0;
  return view=>{
    const product=productGeometry(asset.bytes,origin_mm,asset.finishes,asset.doc);
    catalogLight(view,signal);
    for(const mesh of product.children)mesh.material.envMap=view.scene.environment;
    view.renderer.toneMappingExposure=.81;
    view.camera.near=.1;
    view.camera.far=60;
    view.camera.updateProjectionMatrix();
    // Cover subpixel door gaps on desktop displays without supersampling
    // high-density phones or very large canvases.
    if(view.renderer.getPixelRatio()===1&&view.clientWidth<=1400)view.renderer.setPixelRatio(1.5);
    for(const light of view.scene.children)if(light.isHemisphereLight)light.intensity=.7;
    view.scene.add(product);
    const [w,d,h]=(duration?trial.size_mm:dims_mm).map(mm=>mm*.001);
    const yaw=duration&&trial.orientation.includes('yaw90');
    let update,contact;
    if(duration) {
      product.rotation.set(trial.orientation.includes('roll90')?Math.PI/2:0,0,yaw?Math.PI/2:0,'XYZ');
      update=truck?surround(view):doorway(view,surround,trial);
      contact=markContact(view,trial,world.boxes,travel);
    } else {
      // A blocked starting pose has no valid replay. Still show the same
      // assembled product, upright and isolated, without claiming a pass.
      const floor=new T.Mesh(new T.PlaneGeometry(18,18),new T.ShadowMaterial({opacity:.16}));
      floor.position.z=-h/2-.002;
      floor.receiveShadow=true;
      view.scene.add(floor);
    }
    const {sun}=view;
    sun.color.set('#fffaf2');
    sun.intensity=1.66;
    sun.shadow.mapSize.set(2048,2048);
    sun.shadow.normalBias=.003;
    sun.shadow.bias=-.00025;
    sun.shadow.intensity=.52;
    Object.assign(sun.shadow.camera,{left:-2.5,right:2.5,bottom:-2.5,top:2.5});
    sun.shadow.camera.updateProjectionMatrix();
    const fill=new T.DirectionalLight('#edf4ff',.84);
    view.scene.add(fill);
    const focus=new T.Vector3(),direction=new T.Vector3();
    function draw(time) {
      const f=duration?T.MathUtils.clamp(time/duration,0,1):0;
      if(duration) {
        product.position.fromArray(trial.start_m);
        product.position.x+=travel*f*f*(3-2*f);
      }
      const a=view.azimuth+(yaw?(truck?.52:1.08):-.49);
      const el=T.MathUtils.clamp(view.elevation-(h>1.35?.38:.28),.045,1.48);
      direction.set(Math.cos(el)*Math.sin(a),-Math.cos(el)*Math.cos(a),Math.sin(el));
      focus.copy(product.position);
      if(duration){
        focus.x*=truck?.86:.78;
        focus.z=Math.max(.72,focus.z);
      }
      // Frame the rotated product without shrinking tall appliances to
      // half the mobile viewport width. Keep the whole trial in context.
      const aspect=view.clientWidth/view.clientHeight;
      const span=w*Math.abs(Math.cos(a))+d*Math.abs(Math.sin(a));
      const radius=Math.hypot(w,d)*.5;
      const width=duration?Math.max(2.15,span+.88):span;
      const height=duration?Math.max(2.4,h+.44):h;
      const distance=(Math.max(height*.5+radius*Math.sin(el),width*.5/aspect)*(duration?3.18:3.02)+radius)/(Number(view.dataset.zoom)||1);
      view.camera.position.copy(focus).addScaledVector(direction,distance);
      update?.(product.position,direction);
      contact?.(f);
      sun.target.position.copy(focus);
      sun.position.set(yaw?4.2:-4.2,-4,7).add(focus);
      fill.position.set(yaw?-4:4,-1,3);
      view.renderFrame(focus);
    }
    return {info:{duration,trial},draw};
  };
}
