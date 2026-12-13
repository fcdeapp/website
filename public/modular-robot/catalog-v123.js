import {surface,batches} from './surfaces.js';
import * as T from './three.module.min.js';

// The release's Z-up GLBs have millimetre positions and translation-only
// instances. Keep shared primitives instanced even on the largest appliances.
export function productGeometry(bytes,origin) {
  const view=new DataView(bytes);
  const n=view.getUint32(12,true);
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n)));
  const group=new T.Group(),matrix=new T.Matrix4();
  const instances=doc.meshes.map(()=>[]);
  for (const node of doc.nodes) if (node.mesh!=null) instances[node.mesh].push(node.translation);
  function attribute(index,Type,stride) {
    const a=doc.accessors[index],v=doc.bufferViews[a.bufferView];
    return new T.BufferAttribute(new Type(bytes,28+n+(v.byteOffset||0)+(a.byteOffset||0),a.count*stride),stride);
  }
  doc.meshes.forEach(({primitives},index)=>{
    const p=primitives[0],geometry=new T.BufferGeometry();
    geometry.setAttribute('position',attribute(p.attributes.POSITION,Float32Array,3));
    geometry.setIndex(attribute(p.indices,Uint32Array,1));
    geometry.computeVertexNormals();
    const color=new T.Color().fromArray(doc.materials[p.material].pbrMetallicRoughness.baseColorFactor);
    const wood=color.r>color.b*1.4 && color.g>color.b*1.08;
    const material=surface(wood?'oak':'enamel',color,.001);
    const mesh=new T.InstancedMesh(geometry,material,instances[index].length);
    instances[index].forEach((p,i)=>mesh.setMatrixAt(i,matrix.makeTranslation(p[0]-origin[0],p[1]-origin[1],p[2]-origin[2])));
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  });
  group.scale.setScalar(.001);
  return group;
}

function surround(view,boxes,trial,truck) {
  const min=truck?[-3,-1.8,-.24]:[-.25,-1.65,-.03];
  const max=truck?[6.5,1.8,2.6]:[.25,1.65,2.55];
  const mesh=new T.InstancedMesh(view.box,view.material('#ffffff'),boxes.length);
  const matrix=new T.Matrix4(),color=new T.Color();
  let count=0;
  const finishes=[];
  boxes.forEach(([x,y,z,w,d,h],i)=>{
    const highlight=trial.object_index===i&&trial.blocked_state==='passage';
    if (truck&&!highlight&&((y<-.4&&x>.12&&z>.04)||(z>1.5&&w>1))) return;
    const a=[x-w,y-d,z-h].map((v,j)=>Math.max(min[j],v));
    const b=[x+w,y+d,z+h].map((v,j)=>Math.min(max[j],v));
    const size=b.map((v,j)=>v-a[j]);
    if (Math.min(...size)<.00002) return;
    mesh.setMatrixAt(count,matrix.makeScale(...size).setPosition((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2));
    finishes.push(highlight?'enamel':truck?'metal':h>.45?'walnut':'wall');
    mesh.setColorAt(count++,color.set(highlight?'#e95424':truck?'#879ea7':h>.45?'#7c9395':'#b7c6bf'));
  });
  mesh.count=count;
  batches(view.scene,mesh,finishes);
  if (!truck) {
    const floor=new T.Mesh(view.box,surface('oak'));
    floor.scale.set(6.2,4.7,.05);
    floor.position.z=-.026;
    floor.receiveShadow=true;
    view.scene.add(floor);
  }
}

export async function prepareProduct(read,signal,{item,site,dimensions,profile}) {
  const path='v124/catalog/';
  const solo=site==='solo';
  const [world,bytes]=await Promise.all([
    solo?null:read(path+site+'.json',signal),
    read(path+item+'.bin',signal,true).then(data=>new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()),
  ]);
  const {origin_mm,dims_mm}=JSON.parse(dimensions);
  const trial=world?.trials.find(r=>r.id===Number(item)&&r.bottom_mm+'-'+r.reserve_mm===profile);
  if (!solo&&!trial) throw new Error('Trial unavailable');
  const travel=solo?0:Math.max(0,trial.travel_m-(trial.clear?0:.001));
  const duration=travel>0?5:0;
  return view=>{
    const product=productGeometry(bytes,origin_mm);
    view.scene.add(product);
    if (!solo) {
      surround(view,world.boxes,trial,/^\d/.test(site));
      const posture=trial.orientation;
      product.rotation.set(posture.includes('roll90')?Math.PI/2:0,0,posture.includes('yaw90')?Math.PI/2:0,'XYZ');
      product.visible=travel>0;
    }
    const size=Math.max(...dims_mm)*.001;
    function draw(time) {
      const f=duration?T.MathUtils.clamp(time/duration,0,1):0;
      if (!solo) {
        product.position.fromArray(trial.start_m);
        product.position.x+=travel*f*f*(3-2*f);
      }
      const focus=new T.Vector3(product.position.x*.74,0,solo?0:Math.max(.65,product.position.z));
      const d=(solo?size*2.6:Math.max(size*2.5,5.6))/(Number(view.dataset.zoom)||1)/Math.min(1,view.clientWidth/view.clientHeight);
      const a=view.azimuth-.42,h=view.elevation-.24;
      view.camera.position.set(d*Math.cos(h)*Math.sin(a),-d*Math.cos(h)*Math.cos(a),d*Math.sin(h)).add(focus);
      view.renderFrame(focus);
    }
    return {info:{duration,trial},draw};
  };
}
