import * as T from './three.module.min.js';
import {surface,studioReflection} from './surfaces.js';

const {clamp,lerp,smootherstep}=T.MathUtils;
const pivots={visitor:1.67,exit:3.63,resident:-2.23};

// This is a detail cut from the current site, in metres. The archived
// clearance trials have their own coordinates and never supply geometry.
export function gateData(buffer,id) {
  const size=new DataView(buffer).getUint32(0,true);
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)));
  // 0.5.6 crops of 1.2.6, and the 0.5.12 east pedestrian gate of Bangbae (1.2.20).
  if(meta.site!==id||!['0.5.6','0.5.12'].includes(meta.version)||meta.surveyed!==false)throw Error('Entrance data mismatch');
  let offset=size+4;
  const take=(Type,count)=>{
    const data=new Type(buffer,offset,count);
    offset+=data.byteLength;
    offset+=(-offset)&3;
    return data;
  };
  const parts=meta.draws.map(([name,n,k])=>({
    name,xyz:take(Float32Array,n*3),index:take(Uint32Array,k),rgb:take(Uint8Array,n*3),
  }));
  if(offset!==buffer.byteLength)throw Error('Incomplete entrance');
  return {...meta,parts};
}

function material(kind) {
  if(kind==='glass')return studioReflection(new T.MeshPhysicalMaterial({
    name:kind,side:T.DoubleSide,color:0x78919a,roughness:.15,metalness:.26,clearcoat:.85,
    transparent:true,opacity:.8,depthWrite:false,
  }),1.5);
  const texture=({road:'asphalt',terrain:'asphalt',ground:'ground',arch:'paving',stone:'paving',
    canopy:'paving',post:'metal',metal:'metal',booth:'enamel',barrier:'enamel',facade:'wall'})[kind];
  const mat=texture?surface(texture):new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.53});
  mat.name=kind;
  mat.flatShading=true;
  mat.vertexColors=!['road','ground','terrain','tree','facade'].includes(kind);
  if(kind==='tree')mat.color.set(0x708063);
  if(kind==='boundary')mat.color.set(0x928c80);
  if(kind==='ground')mat.color.set(0xabb396);
  if(kind==='terrain')mat.color.set(0xc8c8c8);
  if(kind==='facade')mat.color.set(0xe1ddd5);
  if(kind==='canopy') {mat.vertexColors=false;mat.color.set(0xbcb6aa);}
  if(kind==='arch')mat.color.setScalar(1.42);
  if(kind==='stone')mat.color.setScalar(1.17);
  if(kind==='metal'||kind==='post')studioReflection(mat,1.3);
  if(kind==='paint'||kind==='road'||kind==='stone') {
    mat.polygonOffset=true;
    mat.polygonOffsetFactor=-.4;
    mat.polygonOffsetUnits=kind==='paint'?-3:-1;
  }
  return mat;
}

export function entranceModel(data,view) {
  const group=new T.Group(),arms={};
  group.name='gate-'+data.site;
  for(const {name,xyz,index,rgb} of data.parts) {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(xyz,3));
    g.setAttribute('color',new T.BufferAttribute(rgb,3,true));
    g.setIndex(new T.BufferAttribute(index,1));
    const geom=['arch','canopy','post','booth','metal','barrier'].includes(name)?g.toNonIndexed():g;
    geom.computeVertexNormals();
    const mat=material(name);
    if(view&&['facade','tree','glass'].includes(name))mat.clippingPlanes=[name==='tree'?view.treeCut:view.approachCut];
    const mesh=new T.Mesh(geom,mat);
    mesh.name=name;
    mesh.receiveShadow=true;
    mesh.castShadow=!['ground','terrain','road','paint','glass','facade'].includes(name);
    if(Object.hasOwn(pivots,name)) {
      const joint=new T.Group();
      joint.position.set(-.38,pivots[name],1.095);
      mesh.position.copy(joint.position).negate();
      joint.add(mesh);
      group.add(joint);
      arms[name]=joint;
    } else group.add(mesh);
  }
  // Mokdong: only move the active lane. Incoming trucks use the visitor
  // lane, never the lane marked no entry. All poses are absolute for seeks.
  function open(lane,fraction) {
    if(arms[lane])arms[lane].rotation.x=(lane==='exit'?1:-1)*Math.PI*.5*fraction;
  }
  return {group,open};
}

// Bound the whole chassis, not just the front bumper. In the truck file
// local -X is forward. The camera and wheel spin share this same track.
export function entranceTrack(data,spec,outgoing,blocked,frontAxle) {
  const {length,axle}=spec;
  const staging=blocked&&data.site==='mokdong';
  const [a,b,y,h,roll]=data.lanes[Number(outgoing&&!staging)];
  const closed=data.site==='apgujeong';
  const exterior=blocked||closed;
  const dir=outgoing?-1:1;
  const end=exterior&&['bangbae_grand_xi','mokdong','olympic','eunma'].includes(data.site)?-1.15:b;
  const start=a;
  if(end-start<=length)throw Error("Entrance extent shorter than truck");
  const x0=outgoing?end-length:start+length,x1=outgoing?start:end;
  const span=Math.abs(x1-x0);
  const arm=data.site==='mokdong'&&!exterior;
  function value(row,x) {
    const u=clamp((x-a)/(b-a),0,1)*(h.length-1),i=Math.min(h.length-2,Math.floor(u));
    return lerp(row[i],row[i+1],u-i);
  }
  function sample(f) {
    const x=lerp(x0,x1,clamp(f,0,1));
    const fx=x-dir*frontAxle,bx=x-dir*axle;
    const front=value(h,fx),back=value(h,bx);
    const slope=(front-back)/(axle-frontAxle);
    const bank=-dir*(value(roll,fx)+value(roll,bx))/2;
    return [x,y,front+frontAxle*slope,outgoing?0:180,Math.atan(slope)*180/Math.PI,bank];
  }
  return {sample,length:span,lane:outgoing?'exit':'visitor',exterior,
    pose(f) {
      const front=lerp(x0,x1,f);
      const rear=front-dir*length;
      return {center:(front+rear)/2,
        lift:arm?smootherstep(dir*(front+.38),outgoing?-1.75:-4,-.53):0};
    },
  };
}

// Look across the street at the two-cantilever W2 frontage. Elsewhere
// leave the truck cab in view as it closes on the approach.
export function entranceShot(id,outgoing,center) {
  if(id==='onebailey')return {angle:(outgoing?Math.PI:-2*Math.PI)+.38-.014*center,
    range:26,offset:-.29,side:outgoing?-6:3,along:-center*.5,rise:1};
  if(id==='towerpalace') {
    // Both shots stay on the street side of the retail podium.
    return {angle:outgoing?-1.05:-4.18,range:21,offset:-.49,side:0,along:-center*.5,rise:.25};
  }
  const reverse=id==='hannam';
  return {angle:(outgoing?(reverse?2.5:.72):(reverse?-3.7:-5.5))+.012*center,
    range:18,offset:-.15,side:0,along:clamp(-center*.35,-4,4),rise:.3};
}
