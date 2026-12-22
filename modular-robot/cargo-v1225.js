// Indoor motion is an illustration. Measured R2 bench segments drive the
// guided webbing and a detachable four-column loader on stock vehicles.
import * as T from './three.module.min.js';
import {surface} from './surfaces.js';
import {lightPayload} from './catalog-finish.js?v=1226';
import {createHelperH1} from './helper-h1.js?v=1218';
import {assembly,productShell} from './study-v126.js?v=1226';
import {buildTruck,loadModel} from './truck-v122.js';
import {finishTruck,finishLadder} from './vehicle-finish.js';
import {fleet,ladderStation,rearMotion} from './move-v123.js?v=r2';
import {unpack} from './mechanics-v125.js';
import {loadAsset,sceneFiles} from './scene-input-v1225.js';
import {exteriorData,exteriorPose,exteriorScene,exteriorVersion} from './site-v060.js?v=1226';
import {PAD,RADIUS,HALF_TRACK,INSERT_STROKE,TOP,BAY,BERTH,REAR,MID,ROOM,HEADER,DOOR,TRAY_HALF,bedSet,truckIDs,packageSize,liftFit,planTransfer} from './transfer-v1225.js?v=r2b';
import {receiverTray,poweredStraps,carrierModule} from './mechanism-r2.js?v=r2b';

const {clamp,lerp,smoothstep}=T.MathUtils;
const half=Math.PI/2;
const grey=0x454b50,steel=0xa1a5a5,black=0x252727,cream=0xf1ece3,orange=0xd38336;
const sat=x=>clamp(x,0,1);
function group(parent,name){
  const g=new T.Group();
  parent.add(g);g.name=name;return g;
}

function workshop(view){
  const mats=new Map();
  const cut=new T.Plane(new T.Vector3(0,0,-1),100);
  const floor=new T.Plane(new T.Vector3(0,0,1),100);
  function paint(key,color,clip=''){
    const id=key+'_'+color+'_'+clip;
    if(!mats.has(id)){
      const m=key?surface(key,color):new T.MeshStandardMaterial({color,roughness:.69,metalness:.08,side:T.DoubleSide});
      m.shadowSide=T.BackSide;
      if(clip==='wall'){m.clippingPlanes=[cut,floor];m.clipIntersection=true;}
      if(clip)m.clipShadows=true;
      mats.set(id,m);
    }
    return mats.get(id);
  }
  function box(parent,pos,size,mat,name=''){
    const m=new T.Mesh(view.box,mat);
    m.position.fromArray(pos);m.scale.fromArray(size);
    m.castShadow=m.receiveShadow=true;m.name=name;parent.add(m);return m;
  }
  return {box,paint,cut,floor};
}

// Rigid partition of the pinned 422-draw POD CAD. Bake the original instance
// matrices once and share the same positions, normals and finishes across four
// bases. Rotate the actual tyre, hub, central axle and retaining hardware only.
export const axleMarker=Object.freeze({offset:.161,depth:.008,span:.084});
export function rollingPod(bytes){
  const cad=assembly(bytes,false,true);
  if(cad.children.length!==422)throw Error('Unrecognised POD revision');
  cad.updateMatrixWorld(true);
  const templates=[];
  const root=new T.Group();
  const anchor=new T.Matrix4(),part=new T.Matrix4(),combined=new T.Matrix4();
  for(const [label,axis] of [['frame',0],['left',1],['right',-1]]){
    const body=group(root,label);
    body.position.set(0,axis*HALF_TRACK,axis?RADIUS:0);
    anchor.makeTranslation(0,-body.position.y,-body.position.z);
    templates.push({body,byFinish:new Map(),reference:anchor.clone()});
  }
  cad.children.forEach((mesh,i)=>{
    if(mesh.count!==1||!mesh.geometry.index||mesh.geometry.attributes.color)throw Error('POD geometry '+i);
    const target=templates[i<79?1:i>=129&&i<208?2:0];
    mesh.getMatrixAt(0,part);
    combined.multiplyMatrices(mesh.matrixWorld,part).premultiply(target.reference);
    const geom=mesh.geometry.applyMatrix4(combined);
    if(!target.byFinish.has(mesh.material))target.byFinish.set(mesh.material,[]);
    target.byFinish.get(mesh.material).push({i,geom});
  });
  for(const {body,byFinish} of templates){
    for(const [mat,parts] of byFinish){
      const n=parts.reduce((s,a)=>s+a.geom.attributes.position.count,0);
      const count=parts.reduce((s,a)=>s+a.geom.index.count,0);
      const positions=new Float32Array(n*3),normals=new Float32Array(n*3);
      const indices=n<=65535?new Uint16Array(count):new Uint32Array(count);
      let v=0,k=0;
      for(const {geom} of parts){
        positions.set(geom.attributes.position.array,v*3);
        normals.set(geom.attributes.normal.array,v*3);
        for(const index of geom.index.array)indices[k++]=index+v;
        v+=geom.attributes.position.count;
      }
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.BufferAttribute(positions,3));
      geometry.setAttribute('normal',new T.BufferAttribute(normals,3));
      geometry.setIndex(new T.BufferAttribute(indices,1));
      geometry.userData.partIDs=parts.map(a=>a.i);
      const mesh=new T.Mesh(geometry,mat);
      mesh.castShadow=mesh.receiveShadow=true;
      body.add(mesh);
    }
  }
  for(const mesh of cad.children){mesh.geometry.dispose();mesh.dispose()}
  return root;
}

// Two side cheeks with a guided hinge on the low edge. Each pin belongs to
// the rotating rail. Its mating slide belongs to the translating tray.
// The mechanism is illustrative. No motor torque is inferred from these poses.
function tiltGuides(kit,support,tilt,d,metal,dark,accent){
  if(!(d.roll||d.pitch))return ()=>{};
  const {box}=kit;
  const halfSpan=(d.roll?d.across:d.along)*.5;
  const halfDepth=(d.roll?d.along:d.across)*.5;
  const run=halfSpan-.059;
  const up=.034;
  const offset=d.h/2-up;
  const axis=(u,v,z)=>d.roll?[v,u,z]:[u,v,z];
  const shifts=[];
  for(const sign of [-1,1]){
    const tag=sign>0?'A':'B';
    const arm=group(tilt,'rotary-cheek-'+tag);
    // On the pitched bookcase the drive lives on the long side. Offset
    // both yokes beyond the reel motor and mount the pads at the ends.
    const extra=d.pitch?.059:0;
    const cheek=sign*(halfDepth+.009+extra);
    const pin=sign*(halfDepth+.019+extra);
    box(arm,axis(0,cheek,-offset),axis(2*run+(d.pitch?.114:.075),.014,.052),metal,'drive-rail');
    box(arm,axis(0,cheek+sign*.0075,-offset),axis(2*run-.06,.001,.012),dark);
    // Pads locate both contact points just outside the unmodified GLB.
    for(const k of [-1,1]){
      box(arm,axis(k*(run+(d.pitch?.043:0)),sign*(halfDepth+.001+extra/2),-offset),axis(d.pitch?.024:.080,.002+extra,.054),dark,'side-pad');
      box(arm,axis(k*run,cheek,-offset+.034),axis(.056,.014,.016),accent);
    }
    const bracket=group(support,'moving-housing-'+tag);
    const stand=box(bracket,axis(0,pin,0),axis(.055,.012,.04),dark,'bearing-block');
    box(bracket,axis(0,pin,.005),axis(.084,.018,.010),metal,'slide-sole');
    const shaft=group(arm,'bearing-pin-'+tag);
    shaft.position.fromArray(axis(run,pin,-offset));
    const face=(r,length,v,material)=>{
      const part=new T.Mesh(new T.CylinderGeometry(r,r,length,24),material);
      if(d.roll)part.rotation.z=half;
      part.position.fromArray(axis(0,sign*v,0));
      part.castShadow=part.receiveShadow=true;
      shaft.add(part);
    };
    face(.025,.012,0,accent);
    face(.016,.004,.008,metal);
    face(.008,.002,.011,dark);
    shifts.push({bracket,stand});
  }
  return angle=>{
    const v=run*Math.cos(angle)-offset*Math.sin(angle);
    const z=PAD+(.059+(d.roll?.036:0))*Math.sin(angle)+up*Math.cos(angle);
    for(const {bracket,stand} of shifts){
      bracket.position.fromArray(axis(v,0,0));
      stand.scale.z=z;
      stand.position.z=z/2;
    }
  };
}

export function shipmentPayload(view,kit,visual,podFile,plan){
  const {box,paint}=kit,d=plan.dims;
  const root=group(view.scene,'loaded-equipment');
  const support=group(root,'tray');
  const tilt=group(support,'tilt-bearing');
  visual.name='product-'+d.id;
  visual.rotation.z=d.turn?half:0;
  tilt.add(visual);
  const deck=paint('metal',0x666b6e),rail=paint('metal',0x2c3236),pad=paint('belt',black);
  const amber=paint('belt',orange);
  receiverTray(kit,support,d);
  const rests=[];
  const cushion=group(support,'protective-pad');
  const shoes=[];
  // Four separate contact heads. Strokes in the transfer are logged in
  // mm. The folding cradle between room poses remains illustrative.
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const x=sx*(d.roll?.19:.338)*d.length,y=sy*.32*d.width;
    const lift=d.roll?box(cushion,[x,y,0],[.132,.073,.036],rail,'rising-support'):null;
    const body=d.roll||d.pitch?box(cushion,[x,y,.003],[.123,.065,.0048],deck,'pad-head'):null;
    const surface=box(cushion,[x,y,.0054],[.127,.069,body?.0012:PAD],pad,'support-liner');
    shoes.push({sx,sy,lift,surface,body});
  }
  const template=rollingPod(podFile);
  const span=plan.layout[2].x;
  const pods=[],pairs=[];
  for(const sx of [-1,1]){
    const beam=group(root,'rail-'+sx);
    const lift=box(beam,[0,0,.14],[.192,d.y-.035,.024],deck,'jack-beam');
    const band=box(beam,[0,0,.136],[.196,d.y-.03,.009],rail);
    pairs.push({beam,sx,lift,band});
    for(const sy of [-1,1]){
      const chassis=group(beam,'mobile-pod-'+pods.length);
      chassis.position.y=plan.layout[pods.length].y;
      const pod=template.clone();
      chassis.add(pod);
      box(pod,[sx*axleMarker.offset,0,.094],[axleMarker.depth,axleMarker.span,.012],amber);
      const jack=box(chassis,[0,0,.129],[.131,.125,.01],rail);
      pods.push({chassis,jack,pod,left:pod.getObjectByName('left'),right:pod.getObjectByName('right')});
    }
    if(d.roll)rests.push(box(support,[0,sx*.49,-.014],[d.x-.006,.54,.023],deck));
  }
  const guides=tiltGuides(kit,support,tilt,d,deck,rail,amber);
  const belts=poweredStraps(kit,tilt,d);
  const helper=createHelperH1();
  view.scene.add(helper.root);
  function update(p){
    root.position.set(p.x,p.y,p.z);
    root.rotation.set(0,p.attached?p.module.cp:0,p.yaw,'ZYX');
    support.position.z=p.rise;
    const compression=p.special==='webbing'?-p.straps[0].deflection:0;
    tilt.position.z=p.body.h/2+PAD+p.toe+(p.attached?p.module.caseMm*.001:compression);
    shoes.forEach(({body,sx,sy,lift,surface},i)=>{
      const u=sx*(d.roll?.19:.338)*p.body.l,v=sy*.32*p.body.w;
      if(lift){
        lift.visible=p.toe>.000001;
        lift.scale.z=Math.max(p.toe,.000001);
        lift.position.set(u,v,p.toe/2);
      }
      const delta=p.attached?(p.module.capMm[i]??0)*.001:compression;
      const top=p.toe+PAD+delta;
      surface.position.set(u,v,top-(body?.0006:PAD/2));
      if(body)body.position.set(u,v,top-.0036);
    });
    // Keep the clasp on the upper side of the mattress after rolling.
    tilt.rotation.set(d.roll?-p.tilt:0,d.pitch?p.tilt:0,0);
    guides(p.tilt);
    const h=p.rise-.024-.126;
    const axles=plan.axlesAt(p.t);
    for(const [i,j] of pods.entries()){
      j.pod.rotation.z=axles[i].pivot;
      j.left.rotation.y=axles[i].left;
      j.right.rotation.y=axles[i].right;
      j.jack.position.z=.126+Math.max(.002,h-.013)/2;
      j.jack.scale.z=Math.max(.002,h-.013);
    }
    for(const r of pairs){
      r.beam.position.x=r.sx*(span+INSERT_STROKE*(1-p.insert));
      const level=lerp(.136,p.rise-.031,p.insert);
      r.lift.scale.z=.014;r.lift.position.z=level;
      r.band.position.z=level-.008;
    }
    rests.forEach((m,i)=>{
      const extra=.5*Math.max(0,p.body.w+.116-d.y);
      m.visible=extra>.0001;
      m.scale.y=extra; m.position.y=(i?1:-1)*(.5*d.y+.5*extra);
    });
    belts(p);
    const anchor=p.side?BAY+4.8:BAY-4.8;
    const gap=.625+(1-p.assistant)*.77;
    // H1 monitors the pickup. It does not push an invisible hook or move the web.
    helper.setPose({visible:p.z>=TOP-.01&&Math.abs(p.x-anchor)<7.5,
      x:anchor-.12,y:ROOM-d.across/2-gap,z:TOP,yaw:half,slideZ:.61,
      target:{x:anchor,y:ROOM-d.across/2-.13,z:TOP+p.rise+PAD+.15},
      targetBlend:0,gripOpen:.8,
      scanAngle:.47*Math.sin(p.scan*Math.PI*2),wheelAngle:(1.395-gap)/.05});
  }
  return {root,update};
}

function wheelAnimation(truck,wheels){
  const part=new T.Matrix4(),temp=new T.Matrix4(),rot=new T.Matrix4();
  const sets=wheels.map(({center,parts})=>{
    const [x,y,z]=center;
    const grouped=parts.map(([index,j])=>{
      const m=truck.children[index];
      m.getMatrixAt(j,part);
      return [m,j,part.clone().premultiply(new T.Matrix4().makeTranslation(-x,-y,-z))];
    });
    return {x,y,z,grouped};
  });
  return distance=>{
    for(const {x,y,z,grouped} of sets){
      rot.makeRotationY(-distance/z).setPosition(x,y,z);
      for(const [mesh,j,matrix] of grouped){
        mesh.setMatrixAt(j,temp.multiplyMatrices(rot,matrix));mesh.instanceMatrix.needsUpdate=true;
      }
    }
  };
}

function vehicle(view,kit,plan,bytes,wheels){
  const {box,paint}=kit;
  const spec=fleet[truckIDs[plan.truckIndex]];
  const data=buildTruck(bytes,surface('enamel')),truck=data.truck;
  const doors=rearMotion(data,spec.sill,false);
  finishTruck(truck);
  const rolling=wheelAnimation(truck,wheels);
  truck.name='truck-with-payload';truck.rotation.z=half;
  view.scene.add(truck);
  const cut=new T.Plane(),lip=new T.Plane(new T.Vector3(0,0,-1),spec.deck+.006);
  const boxEnd=new T.Plane(new T.Vector3(0,-1,0),REAR-3.02);
  // Moving doors have a lower seal beneath the cargo datum. The wall
  // cut used to leave that seal hanging in the air across the camera.
  // Clip complete leaf batches together and keep the actual deck visible.
  const leafFinishes=new Map();
  truck.traverse(q=>{
    if(!q.material)return;
    if(q.userData.wholeLeaf){
      if(!leafFinishes.has(q.material))leafFinishes.set(q.material,q.material.clone());
      q.material=leafFinishes.get(q.material);
      q.material.clippingPlanes=[cut,boxEnd];
    }else q.material.clippingPlanes=[cut,lip,boxEnd];
    q.material.clipIntersection=true;
    q.material.clipShadows=true;
  });
  return function update(p,direction){
    doors(p.rear);
    truck.position.set(plan.x,REAR-spec.sill+p.truckY,0);
    rolling(-p.truckY);
    const inBay=p.surface==='window'||p.z<3||p.special==='truck'||p.special==='road';
    truck.visible=inBay;
    const cross=p.rear>.88&&(p.attached||p.special==='standby');
    if(cross){
      // Only the near wall above the floor is cut. Keep the sill, tyres,
      // contact patch, bumper and ground visible during every load change.
      const side=Math.sign(direction.x)||1;
      cut.set(new T.Vector3(-side,0,0),side*plan.x+lerp(4,.33,smoothstep(p.rear,.88,1)));
    }else cut.set(new T.Vector3(0,0,1),5);
  };
}


function portal(box,parent,mat,edge,x,y,z,yaw,opening,height,span,top){
  const g=group(parent,'portal');
  g.position.set(x,y,z);g.rotation.z=yaw;
  for(const sign of [-1,1]){
    const w=(span-opening)/2-.04;
    box(g,[sign*(opening/2+.04+w/2),0,top/2],[w,.13,top],mat);
    box(g,[sign*(opening/2+.02),0,height/2],[.04,.158,height],edge);
    box(g,[sign*(opening/2+.04+w/2),0,.037],[w,.145,.074],edge);
  }
  box(g,[0,0,height+.021],[opening+.08,.167,.042],edge);
  if(top>height+.042)box(g,[0,0,(height+.042+top)/2],[opening+.08,.13,top-height-.042],mat);
  return g;
}

export function transferBuilding(view,kit,plan,index){
  const {box,paint}=kit;
  const root=group(view.scene,'demonstration-'+plan.ends[index].site);
  const upper=group(root,'upper-floor'),ground=group(root,'access'),car=group(root,'car');
  const {lift,method}=plan.ends[index],windowRoute=method==='window';
  const x=plan.x;
  const wall=paint('wall',0xf4eee6,'wall'),trim=paint('walnut',0xb69578,'wall'),
    oak=paint('oak',0xf2e2d2),edge=paint('metal',steel,'wall'),
    glass=paint('enamel',0x84949d,'wall'),concrete=paint('paving',0xdbd7cd),
    amber=paint('enamel',orange),steelPlate=paint('metal',grey);
  upper.position.z=TOP;
  const s=index?1:-1,room=BAY+s*4.8,door=BAY+s*2.18;
  // Only the ready work area is drawn. It is not a reconstructed dwelling.
  box(upper,[BAY+s*2.49,4.55,-.091],[9.48,9.1,.182],oak);
  box(upper,[BAY+s*2.49,9.1,1.345],[9.48,.125,2.69],wall);
  box(upper,[BAY+s*2.49,9.026,.046],[9.48,.038,.092],trim);
  box(upper,[BAY-s*2.19,4.55,1.345],[.112,9.1,2.69],wall);
  box(upper,[BAY+s*7.18,4.55,1.345],[.121,9.1,2.69],wall);
  portal(box,upper,wall,trim,door,ROOM,0,half,DOOR,HEADER,4.24,2.69);
  box(upper,[door,2.4,1.345],[.13,4.8,2.69],wall);
  // Furniture on the margins of the example room makes the clear working area legible.
  const chair=paint('oak',0xc69564,'wall'),white=paint('enamel',0xece6d8,'wall');
  for(let i=0;i<4;i++){
    const nx=room+(i-1.5)*.835;
    box(upper,[nx,.45,1.255],[.825,.64,2.51],white);
    box(upper,[nx,.801,2.12],[.822,.049,.773],chair);
    box(upper,[nx+.31,.791,1.05],[.02,.063,.35],steelPlate);
  }
  for(const px of [-1.65,0,1.65])box(upper,[room+px,9.016,1.55],[1.56,.018,1.15],paint('wall',index?0xc2c3c2:0xc4b7a8,'wall'));
  for(const py of [-.48,.48]){
    box(upper,[room+s*1.97,ROOM-2.15+py,.39],[.45,.934,.78],white);
    box(upper,[room+s*1.97,ROOM-2.15+py,.79],[.48,.94,.04],chair);
  }
  const pedestal=group(upper,'retractable-pickup-support');
  pedestal.position.set(room,ROOM,0);
  box(pedestal,[0,0,.069],[.28,plan.dims.y-.08,.138],steelPlate,'cradle-core');
  box(pedestal,[0,0,.14],[.294,plan.dims.y-.07,.004],amber,'cradle-cap');
  if(windowRoute){
    portal(box,upper,wall,edge,BAY,0,0,0,3.23,2.36,4.45,2.69);
    box(upper,[BAY+s*4.74,0,1.345],[5.04,.13,2.69],wall);
    const ledge=-BERTH-1.406;
    box(upper,[BAY,-ledge/2,-.028],[2.8,ledge,.056],steelPlate);
    for(const sign of [-1,1])box(upper,[BAY+sign*1.32,-ledge/2,.002],[.054,ledge,.003],amber);
    const sideWall=paint('wall',0xe6dfd4);
    for(const dir of [-1,1]){
      const px=BAY+s*2.49+dir*4.68;
      box(upper,[px,4.6,-TOP/2-.091],[.12,9,TOP-.182],sideWall);
      for(let k=1;k<4;k++)box(upper,[px+dir*.067,4.59,-TOP+k*3.11],[.02,9.02,.07],edge);
    }
    for(let k=0;k<4;k++){
      const z=-TOP+k*3.11;
      box(upper,[BAY+s*2.49,.09,z+.58],[9.48,.18,1.16],wall);
      box(upper,[BAY+s*2.49,.112,z+2.125],[9.48,.113,1.95],glass);
      for(let i=-3;i<=3;i++)box(upper,[BAY+s*2.49+i*1.45,.04,z+2.125],[.064,.09,1.95],edge);
    }
  }
  const doors=[],panels=[];
  if(!windowRoute){
    const [w,d,h]=lift.car,[dw,dh]=lift.door,cy=-.12-d/2;
    // Cutaway shaft. Intermediate slabs sit outside the moving cabin.
    const shaft=paint('wall',0xe2ded7,'wall');
    box(root,[BAY,cy-d/2-.54,TOP/2+1],[w+2.03,.15,TOP+2],shaft);
    for(const dir of [-1,1])box(root,[BAY+dir*(w/2+.68),cy,TOP/2+1],[.13,d+.97,TOP+2],shaft);
    for(let floor=1;floor<4;floor++){
      const z=floor*TOP/4;
      box(root,[BAY,cy-d/2-.317,z],[w+1.24,.41,.13],edge);
      for(const sign of [-1,1]){
        const x=BAY+sign*(w/2+.41);
        box(root,[x,cy-.05,z],[.44,d+.105,.13],edge);
        box(root,[x,cy-d/2,z+.36],[.255,.12,.605],glass);
      }
    }
    for(const {name,bounds} of yardOpenings(x,plan.ends[index])){
      if(name==='lobby-floor'||name==='dock-apron')tile(box,ground,concrete,bounds,0,.2,name);
    }
    box(ground,[(x+BAY)/2,5.2,1.43],[x-BAY+4.55,.14,2.86],wall);
    box(ground,[BAY-2.18,2.52,1.43],[.113,5.22,2.86],wall);
    portal(box,ground,wall,edge,x,0,0,0,1.53,2.46,3.93,2.83);
    for(const k of [0,TOP]){
      const portalRoot=portal(box,k?upper:ground,wall,edge,BAY,0,0,0,dw,dh,4.32,2.69);
      for(const sign of [-1,1]){
        const m=box(portalRoot,[0,-.026,dh/2],[dw*.5,.046,dh],edge,'landing-leaf');
        doors.push({m,sign,k});
      }
      box(portalRoot,[0,-.06,-.008],[dw,.135,.013],steelPlate);
      const px=dw/2+.264;
      box(portalRoot,[px,.09,1.06],[.16,.04,.4],steelPlate);
      panels.push({panel:box(portalRoot,[px,.119,1.06],[.065,.016,.066],amber),k});
    }
    box(upper,[BAY+s*4.7,0,1.345],[5,.13,2.69],wall);
    box(car,[BAY,cy,-.059],[w,d,.118],paint('metal',0xb3b2ae),'cabin-floor');
    box(car,[BAY,cy-d/2-.032,h/2],[w,.064,h],edge);
    for(const sign of [-1,1]){
      const cx=BAY+sign*(w/2+.036);
      box(car,[cx,cy,h/2],[.072,d,h],edge);
      box(car,[cx,cy,.027],[.076,d,.054],glass);
      box(car,[BAY+sign*(w+dw)/4,-.115,h/2],[(w-dw)/2,.066,h],glass);
      const a=box(car,[0,-.104,dh/2],[dw*.5,.035,dh],edge,'cabin-leaf');
      doors.push({m:a,sign,k:null});
      box(root,[cx+sign*.1,cy,TOP/2+1.13],[.065,.065,TOP+2.32],steelPlate);
    }
    box(car,[BAY,-.12,.5*(dh+h)],[dw,.04,h-dh],glass);
    box(car,[BAY,cy,h+.029],[w+.14,d,.058],edge);
    box(car,[BAY,cy-d/2+.002,h*.48],[w-.17,.017,.056],paint('metal',0xdde0e2,'wall'));
    for(const sign of [-1,1])box(car,[BAY+sign*(w/2-.14),cy,h-.012],[.031,d-.26,.013],paint('enamel',0xf5f2ed,'wall'));
  }
  return (p,isTruck)=>{
    root.visible=index===p.side&&!isTruck;
    if(!root.visible)return;
    upper.visible=p.z>TOP-3.3||(windowRoute&&p.z>3);
    ground.visible=p.z<3.24;
    const idleHome=index?p.x>BAY+3:p.x<BAY-3;
    pedestal.scale.z=Math.max(.001,idleHome?p.cradle:0);
    car.position.z=p.cabin;
    for(const {m,k,sign} of doors){
      const ratio=k===null||Math.abs(p.cabin-k)<.001?p.doors:0;
      m.position.x=(k===null?BAY:0)+sign*lift.door[0]*(.25+.5*ratio);
    }
    for(const {panel,k} of panels)panel.material=Math.abs(p.cabin-k)<.001?amber:steelPlate;
  };
}

// Roadside staging area for illustration only. Leave a flush second bay
// on the boom side. Its outriggers extend beyond the native truck body.
// The lobby, walkway and cabin meet finished grade at z=0.
// Partition the paving instead of drawing a second coplanar face below them.
// Rectangles are [west,east,south,north] in the same metre frame as the lifts.
export function yardOpenings(x,end){
  if(!end)return [];
  const openings=[];
  if(end.method==='lift'){
    const [w,d]=end.lift.car;
    openings.push({name:'dock-apron',bounds:[x-1.45,x+1.45,BERTH+TRAY_HALF,0]},
      {name:'lobby-floor',bounds:[BAY-2.26,x+2.26,0,MID-.45+2.635]},
      {name:'shaft-pit',bounds:[BAY-w/2-.105,BAY+w/2+.105,-.12-d-.13,0]});
  }
  return openings;
}

export function tileYard(x,openings){
  const left=x-16,right=x+16,front=-34.24,back=15.76;
  const rows=[...new Set([front,back,...openings.flatMap(r=>r.bounds.slice(2))])].sort((a,b)=>a-b);
  const tiles=[];
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    let edge=left;
    const spans=openings.map(r=>r.bounds).filter(r=>r[2]<b&&r[3]>a).sort((m,n)=>m[0]-n[0]);
    for(const [u,v] of spans){
      if(u<edge-1e-8||v>right||a<front||b>back)throw Error('Overlapping yard cutouts');
      if(u>edge)tiles.push([edge,u,a,b]);
      edge=v;
    }
    if(edge<right)tiles.push([edge,right,a,b]);
  }
  return tiles;
}

function tile(box,parent,material,[west,east,south,north],top,depth,name){
  return box(parent,[(west+east)/2,(south+north)/2,top-depth/2],[east-west,north-south,depth],material,name);
}

export function loadingApron(view,kit,x,end=null){
  const {box,paint}=kit;
  const road=group(view.scene,'yard');
  const holes=yardOpenings(x,end);
  const surface=paint('asphalt',0xededee);
  for(const r of tileYard(x,holes))tile(box,road,surface,r,0,.2,'service-pad');
  for(const {name,bounds} of holes){
    if(name.endsWith('-pit'))tile(box,road,paint('',0x80786f),bounds,-.18,.02,name);
  }
  const stripe=paint('enamel',cream);
  for(const sign of [-1,1]){
    for(let j=0;j<13;j++){
      box(road,[x+sign*1.69,-1.3-2.65*j,.0009],[.061,1.32,.0018],stripe);
    }
    const edge=sign===-1?-1.88:x+6.34;
    box(road,[edge,-17.18,.064],[2.1,33.98,.128],paint('paving',0xf4eee5),'service-curb');
  }
  return road;
}

function loading(view,kit,plan,station){
  const x=plan.x;
  const rig=carrierModule(view,kit,plan);
  if(station?.group){
    finishLadder(station.group);
    view.scene.add(station.group);
  }
  const roads=[...plan.ends,null].map(end=>loadingApron(view,kit,x,end));
  return (p,isTruck)=>{
    const ladder=p.surface==='window'&&p.z>3&&!isTruck;
    roads.forEach((road,i)=>{road.visible=i===(isTruck?2:p.side)&&(ladder||p.z<3||isTruck);});
    if(station?.group){
      station.group.visible=ladder;
      if(ladder)station.sample(p.sled);
    }
    rig(p);
  };
}

export function transferShot(p,plan){
  const h=Math.min(1.12,.15+p.body.h*.49),out=p.side===0;
  let x=p.x,y=p.y,z=p.z+h;
  let distance=Math.max(4.22,p.body.h*2.4),az=out?-1.07:-2.14,el=.43;
  if(p.special==='webbing'){
    const state=p.straps[p.action==='out_strap'?0:1];
    const active=state.state==='feed'||state.state==='wind';
    const b=plan.dims,passing=T.MathUtils.smoothstep(state.s-b.h+.07,0,Math.max(.15,b.across));
    const zz=active?Math.min(b.h+.02,Math.max(.08,state.s+.079),Math.max(.08,2*b.h+b.across-.065-state.s)):.115;
    const near=T.MathUtils.smoothstep(p.progress,0,.12)*(1-T.MathUtils.smoothstep(p.progress,.9,1));
    const bay=out?1:-1;
    const side=lerp(-1,1,passing);
    const aim=new T.Vector3(p.x+bay*.11*b.along,p.y+side*b.across*.34,p.z+p.rise+zz);
    // Always include the return track in the wide shot, then move in on the pin.
    const far=Math.max(2.7,2.1*b.along,2*b.h);
    const wide=new T.Vector3(p.x,p.y,p.z+p.rise+b.h/2);
    const focus=wide.lerp(aim,(active?.43:.84)*near);
    const endYaw=out?-.98:-2.16;
    const normal=out?0:-Math.PI;
    return {focus,distance:lerp(far,Math.max(1.22,far*.52),near*(active?.15:1)),
      az:lerp(endYaw,normal+bay*side*1.06,near),el:active?.34+.33*Math.sin(Math.PI*passing):.23};
  }
  if(p.special==='handling'||p.special==='standby'||['openTruck','reopenTruck','shutTruck','closeTruck'].includes(p.action)){
    const empty=p.special==='standby',car=p.module;
    const nose=T.MathUtils.smoothstep(car.x,-2.6,-.72);
    const aimY=REAR-car.x;
    const range=empty?6.4:Math.max(5.15,4.42+plan.dims.z*.61);
    const focus=new T.Vector3(plan.x,aimY+Math.max(-.70,Math.min(.55,(REAR-aimY)*.35)),
                              car.z*.68+(empty?.58:Math.max(.48,plan.dims.z*.42)));
    const az=lerp(.93,.40,nose);
    return {focus,distance:range+(!p.attached&&!empty?2.9:0),az,el:lerp(.34,.215,nose)};
  }
  if(p.action.endsWith('_inspect')||p.action.endsWith('_approach')){
    const a=p.action==='out_inspect'?0:smoothstep(p.progress,0,1);
    distance=lerp(6.72,distance,a);
    el+=.105*(1-a);
  }
  if(p.action.endsWith('_finish')||p.action.endsWith('_withdraw')){
    const a=p.action==='in_finish'?1:smoothstep(p.progress,0,1);
    distance=lerp(distance,6.45,a);
  }
  if(Math.abs(p.y-ROOM)<.05&&p.z>TOP-.02){
    const turning=smoothstep(3.26-Math.abs(p.x-BAY),.42,3);
    el=lerp(el,.81,turning);
    distance=lerp(distance,5.43,turning);
    az+=turning*(out?.48:-.48);
  }else if(p.surface==='lift'&&Math.abs(p.x-BAY)<.03){
    const transit=1-smoothstep(Math.abs(p.z-TOP/2),TOP/2-3,TOP/2);
    az=out?.97:2.09;
    el=lerp(.56,.24,transit);
    distance=5.35+3*transit;
    if(p.y>MID-.1)el=.82;
    if(p.action.endsWith('request')||p.action.endsWith('board')||p.action.endsWith('leave')){
      y=lerp(p.y,-.16,.4);distance=6.65;
    }
  }else if(p.surface==='window'&&p.z>TOP-.1){
    const dest=p.ladderFocus;
    if(dest){
      return {focus:new T.Vector3(dest.x-.84,BERTH,5.6),
        distance:39.4,az:-1.01,el:.24};
    }
    el=.51;az=-1.15;distance=7.7;
    if(p.action.endsWith('window'))y=lerp(p.y,0,.23);
  }else if(p.special==='truck'||p.special==='road'){
    const l=fleet[truckIDs[plan.truckIndex]].length;
    distance=7.6+l*.69;
    y=REAR+p.truckY-l*.49;z=1.38;el=.31;
    // Keep the vehicle's nose to the left as it approaches the receiving bay.
    az=(out?-.42:.36)+(p.progress-.5)*.26;
  }else if(p.y<BERTH+.13){
    distance=6.4;el=.4;az=.85;
    y=lerp(y,REAR,.28);
  }else{
    el=.57;distance=6.42;az=out?-.92:-2.20;
  }
  return {focus:new T.Vector3(x,y,z),distance,az,el};
}

// Project swept support points onto the current camera axes. Reserve safe
// bands for controls and the overlay, especially for a mast at full stroke.
export function fitRig(dims,p,focus,az,el,aspect){
  const m=p.module;
  const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(el),se=Math.sin(el);
  const tan=Math.tan(19*Math.PI/180);
  const dx=p.x-focus.x,dy=REAR-m.x+p.truckY-focus.y;
  let range=0;
  function point(x,y,z){
    const u=x*ca+y*sa,v=-x*sa+y*ca;
    const wz=z-focus.z;
    const height=wz*ce-u*se,depth=u*ce+wz*se;
    range=Math.max(range,depth+Math.max(Math.abs(v)/(.82*aspect),height/.81,-height/.62)/tan);
  }
  for(const s of [-1,1]){
    for(const [k,x] of [.370,-1.120].entries()){
      const low=m.z-m.legs[k];
      point(dx+s*.634,dy-x,low);
      point(dx+s*.634,dy-x,low+1.578);
    }
    for(const x of [-1.24,1.33])point(dx+s*.634,dy-x,m.z+.22);
    if(p.attached)for(const x of [-1,1]){
      point(dx+s*dims.y/2,p.y-focus.y+x*dims.x/2,p.z+dims.z);
    }
  }
  return range+.065;
}
function cameraPose(view,plan,p,kit){
  const t=p.t;
  // A short time window rather than prior browser frames makes seeking reversible
  // and independent of display rate. Don't blend across the two reference frames.
  const shots=[-.6,-.3,0,.3,.6].map(dt=>{
    const q=plan.at(t+dt);
    return transferShot(q.side===p.side&&q.special!=='break'&&p.special!=='break'&&Math.abs(q.z-p.z)<3&&!['street','exterior','road'].includes(q.special)?q:p,plan);
  });
  const target=new T.Vector3();
  let az=0,el=0,distance=0;
  const weights=[.06,.24,.40,.24,.06];
  let previous=shots[0].az;
  for(const [i,s] of shots.entries()){
    const w=weights[i];
    previous+=Math.atan2(Math.sin(s.az-previous),Math.cos(s.az-previous));
    target.addScaledVector(s.focus,w);az+=previous*w;el+=s.el*w;distance+=s.distance*w;
  }
  const close=view.dataset.view==='detail';
  if(close&&p.special==='webbing'){
    const d=plan.dims,st=p.straps[1],enter=d.h-.054;
    const f=clamp((st.s-enter)/d.across,0,1);
    const tipH=clamp(Math.min(st.s+.079,2*d.h+d.across-.065-st.s),.079,d.h+.025);
    target.set(p.x+.312*d.along,p.y+(f-.5)*(d.across+.036),p.z+p.rise+PAD+tipH);
    az=.42+(f-.5)*2.08;el=.29+Math.sin(f*Math.PI)*.79;
    distance=1.05;
  }else if(close&&(p.special==='handling'||p.special==='standby')){
    const car=p.module;
    const front=['load','nose','legsFront','retreat'].includes(p.action);
    const fore=p.action==='couple'||p.action==='uncouple'?0:(front?.75:-.74);
    target.set(plan.x+.39,REAR-car.x-fore,car.z+.15);
    distance=2.86;el=.215;az=.34;
  }else if(close&&p.special!=='ladder'){
    distance= Math.min(distance,3.15);
    target.set(p.x,p.y,p.z+(p.y<BERTH?.59:.31));
    el=.27;
  }
  const ratio=view.clientWidth/view.clientHeight;
  az+=view.azimuth;
  el=clamp(view.elevation-.66+el,.065,1.52);
  distance/=Math.min(1,.17+.9*ratio);
  if(!close&&(p.special==='handling'||p.special==='standby'))distance=Math.max(distance,fitRig(plan.dims,p,target,az,el,ratio));
  distance/=Number(view.dataset.zoom)||1;
  const dir=new T.Vector3(Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el));
  // Use the local shot's depth budget. Long exterior shots use their own camera.
  view.camera.near=clamp(distance*.024,.045,.23);
  view.camera.far=Math.max(78,distance+46);
  view.camera.updateProjectionMatrix();
  view.camera.position.copy(target).addScaledVector(dir,distance);
  const away=new T.Vector3(-dir.x,-dir.y,0).normalize();
  kit.cut.set(away,.34-away.dot(target));
  kit.floor.set(new T.Vector3(0,0,-1),p.z+.14);
  view.sun.target.position.copy(target);
  view.sun.position.copy(target).add(new T.Vector3(3.85,-4.2,9.8));
  const span=clamp(distance*.86,3.1,13);
  const cam=view.sun.shadow.camera;
  Object.assign(cam,{left:-span,right:span,top:span,bottom:-span});
  cam.updateProjectionMatrix();
  return {target,dir};
}

export async function prepareShipment(read,signal,ds){
  const {site:from,destination:to,truck,ladder}=ds;
  const items=await loadAsset(()=>read('v1225/items.json',signal),signal);
  const product=[bedSet,...items.products].find(q=>q.id===Number(ds.item));
  const truckIndex=truckIDs.indexOf(truck);
  if(!product||truckIndex<0||!['06','07'].includes(ladder)||from===to)throw Error('Invalid selection');
  const dims=packageSize(product),needsLadder=[from,to].some(k=>liftFit(dims,items.lifts[k]).method==='window');
  const [visual,pod,vehicleFile,ladderFile,departures,...districts]=await sceneFiles([
    async()=>{
      const frame=await productShell({id:product.id,sku:product.sku,origin:product.origin},signal);
      if(product.id!==3)return frame;
      const second=await productShell({id:10,origin:[750,1000,120]},signal);
      // Preserve the bed frame and mattress as separate native meshes.
      const both=new T.Group();
      const a=group(both,'bed-frame'),b=group(both,'mattress');
      a.add(frame);b.add(second);a.position.z=-.12;b.position.z=.135;
      return both;
    },
    ()=>read('v126/POD.bin',signal,true).then(bytes=>new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),
    ()=>loadModel(truck,signal,'v124'),()=>needsLadder?unpack('ladder-'+ladder,signal):null,
    ()=>read('v125/departures.json',signal),
    ...[from,to].flatMap(k=>[false,true].map(near=>()=>exteriorData(read,k,signal,near)))
  ],signal);
  signal.throwIfAborted();
  const station=needsLadder?ladderStation(ladderFile):null;
  const plan=planTransfer({from,to,product,lifts:items.lifts,truckIndex,deck:fleet[truck].deck,
    station,roadMetres:Number(ds.metres)});
  return view=>{
    const kit=workshop(view);
    lightPayload(view,signal,visual);
    const cargo=shipmentPayload(view,kit,visual,pod,plan);
    const truckUpdate=vehicle(view,kit,plan,vehicleFile,departures.wheels[truck]);
    const rooms=[0,1].map(k=>transferBuilding(view,kit,plan,k));
    const dock=loading(view,kit,plan,station);
    const scenes=[];
    const cam=new T.PerspectiveCamera(40,1,.12,6500);
    cam.up.set(0,0,1);
    view.scene.environmentRotation.x=half;
    view.scene.environmentIntensity=.67;
    view.sun.shadow.normalBias=.014;
    view.sun.shadow.bias=-.00028;
    view.renderer.toneMappingExposure=.89;
    view.renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));
    signal.addEventListener('abort',()=>{
      for(const a of scenes)if(a){
        a.model.geometry.dispose();a.model.material.dispose();
        a.scene.traverse(obj=>obj.shadow?.dispose());
      }
    },{once:true});
    const statusAt=t=>{
      const p=plan.at(t),r=p.module;
      return {stage:p.special,bands:p.straps,ground:r.ground,deck:r.deck,stroke:Math.max(...r.legs.slice(0,2)),
        left:r.left,right:r.right,padMin:r.padMin,active:p.attached};
    };
    const info={statusAt,chapters:plan.chapters,duration:plan.duration,product,scope:plan.scope,ends:plan.ends,autonomousClaim:false};
    let last=null;
    return {info,draw(time){
      const p=plan.at(time||0);
      const st=p.special==='street',aerial=p.special==='exterior'||st;
      const site=plan.ends[p.side].site;
      view.dataset.activeProduct=product.code;
      view.dataset.action=p.action;
      view.dataset.r2=p.special;
      view.dataset.attached=p.attached?'true':'false';
      view.dataset.activeSite=site;
      view.dataset.geometry=aerial?exteriorVersion(site):'reference';
      if(aerial){
        const i=p.side*2+Number(st);
        const a=scenes[i]??=exteriorScene(districts[i],{site,street:st});
        cam.aspect=view.clientWidth/view.clientHeight;cam.updateProjectionMatrix();
        const {eye,center}=exteriorPose(a,p.progress,p.side,cam.aspect,view.azimuth,view.elevation-.66,Number(view.dataset.zoom)||1);
        cam.position.copy(eye);cam.lookAt(center);
        view.renderer.shadowMap.autoUpdate=false;
        if(last!==i)view.renderer.shadowMap.needsUpdate=true;
        if(view.width!==view.clientWidth||view.height!==view.clientHeight){
          view.width=view.clientWidth;view.height=view.clientHeight;
          view.renderer.setSize(view.width,view.height,false);
        }
        last=i;
        view.renderer.render(a.scene,cam);
        return;
      }
      last=null;
      view.renderer.shadowMap.autoUpdate=true;
      cargo.update(p);
      const onRoad=p.special==='road'||p.special==='truck';
      rooms.forEach(r=>r(p,onRoad));
      const {target,dir}=cameraPose(view,plan,p,kit);
      dock(p,onRoad);
      truckUpdate(p,dir);
      view.renderFrame(target);
    }};
  };
}
