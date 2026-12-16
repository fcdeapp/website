import * as T from './three.module.min.js';
import {material} from './studio-rig.js';
import {studioReflection} from './surfaces.js';

// The fastening record of v1.2.18 drives this kit. Order, timing, insertion
// depth, pin and nut travel and webbing tension are recorded values. Where the
// parts sit on the bedroom rig, and the shape of the slack, are illustrative.
const {clamp,lerp}=T.MathUtils;
const smooth=t=>t*t*(3-2*t);
const ease=(t,a,b)=>smooth(clamp((t-a)/(b-a),0,1));
const strapX=.68,seat=.054,nutTravel=.0208,locked=.031;
const tabFace=.856;                     // outer face of a push tab when seated, from the bed centre
export const toolReach=.057;            // tool tip ahead of the grip point of H1
const order=['bar','left','right'];

export async function loadRigging(read,signal) {
  const data=await read('v1218/rigging.json',signal);
  const {columns,unit,rate}=data,index=Object.fromEntries(columns.map((name,i)=>[name,i]));
  function table(rows,start) {
    return time=>{
      const f=clamp((time-start)*rate,0,rows.length-1),i=Math.min(rows.length-2,Math.floor(f)),u=f-i;
      const a=rows[i],b=rows[i+1];
      return Object.fromEntries(columns.map((name,j)=>[name,lerp(a[j],b[j],u)*unit[j]]));
    };
  }
  const phase=(list,time)=>list.reduce((v,[name,at])=>at<=time+1e-6?name:v,list[0][0]);
  const at=name=>data.connect.phases.find(([key])=>key===name)[1];
  const connect=table(data.connect.rows,0),release=table(data.release.rows,data.release.start);
  return {
    data,index,connect,release,
    length:data.connect.end,releaseLength:data.release.end-data.release.start,
    phase:time=>phase(data.connect.phases,time),
    releasePhase:time=>phase(data.release.phases,data.release.start+time),
    chapters:[{action:'rigConnect',time:0},{action:'rigLeft',time:at('APPROACH_STRAP_LEFT')},
      {action:'rigRight',time:at('APPROACH_STRAP_RIGHT')},{action:'helperRigging',time:at('H1_WAIT_LANDING')}],
    at,
  };
}

// Which terminal H1 works on, and how far it has moved on from the previous one.
export function workStation(rigging,time,side) {
  const place={bar:0,left:side*strapX,right:-side*strapX};
  const first=rigging.at('APPROACH_STRAP_LEFT'),second=rigging.at('APPROACH_STRAP_RIGHT'),back=rigging.at('H1_WAIT_LANDING');
  if(time<first)return {from:'bar',to:'bar',blend:1,place};
  if(time<second)return {from:'bar',to:'left',blend:ease(time,first,first+1.75),place};
  if(time<back)return {from:'left',to:'right',blend:ease(time,second,second+1.9),place};
  return {from:'right',to:'right',blend:1,place,leave:ease(time,back+.1,back+2.4)};
}

const height={bar:-.006,left:.004,right:.004};
// Tool tip in the bed frame: x along the bed, y outward from the bed side, z from the rail centre.
export function toolTip(rigging,time,side) {
  const row=rigging.connect(time),s=workStation(rigging,time,side);
  const point=key=>[s.place[key]+side*-row.dx,tabFace+seat-row.dy,height[key]+(key==='bar'?0:nutTravel)+row.dz];
  const a=point(s.from),b=point(s.to);
  return {row,station:s,tip:a.map((v,i)=>lerp(v,b[i],s.blend)),baseX:lerp(lerp(s.place[s.from],s.place[s.to],s.blend),0,s.leave??0)};
}

function rounded(size,radius=.0025,steps=2) {
  const n=2*steps+1,g=new T.BoxGeometry(1,1,1,n,n,n),{position,normal}=g.attributes;
  const h=size.map(v=>v/2),r=Math.min(radius,...h.map(v=>v*.92)),q=new T.Vector3(),out=new T.Vector3();
  const edge=x=>Math.sign(x)*Math.max(0,n*Math.abs(x)-.5);
  for(let i=0;i<position.count;i++) {
    q.fromBufferAttribute(position,i);
    out.set(edge(q.x),edge(q.y),edge(q.z)).normalize();
    position.setXYZ(i,Math.sign(q.x)*(h[0]-r)+out.x*r,Math.sign(q.y)*(h[1]-r)+out.y*r,Math.sign(q.z)*(h[2]-r)+out.z*r);
    normal.setXYZ(i,out.x,out.y,out.z);
  }
  return g;
}

function finishes() {
  const make=(name,color,metal,rough,grain)=>studioReflection(material(name,{color,metal,rough,grain}),metal>.5?5.5:1.65);
  return {
    beam:make('rigging-beam',[.60,.61,.62],.86,.27,1500),
    body:make('rigging-body',[.115,.135,.15],.72,.40,1500),
    steel:make('rigging-steel',[.66,.67,.68],.95,.16,1700),
    brass:make('rigging-pin',[.62,.40,.12],.88,.22,1500),
    tab:make('rigging-tab',[.72,.20,.035],.10,.44,1100),
    motor:make('rigging-motor',[.20,.215,.23],.80,.30,1500),
    cable:make('rigging-cable',[.022,.023,.025],.02,.62,900),
  };
}

const strapWidth=.042,strapThick=.0026,sections=96;
// Taut and loose courses from the far rail, across the mattress, to the terminal.
function course(u,out,loose,drop) {
  const reach=.7835,topZ=.2795;
  const far=.30,top=1.533,near=.235,total=far+top+near;
  const s=u*total;
  if(s<far)return [-reach,-.030+s*(topZ+.030)/far];
  if(s<far+top) {
    const v=(s-far)/top,y=-reach+v*2*reach;
    const wave=.034*Math.sin(Math.PI*v)**2*(.62+.38*Math.sin(7.4*v+.8))+.030*Math.exp(-(((v-.93)/.06)**2));
    return [y,topZ+loose*Math.max(0,wave)];
  }
  const v=(s-far-top)/near,end=[.808+out,.050+drop];
  const tight=v<.86?[reach+.0005,topZ-(v/.86)*(topZ-.072-drop)]:[lerp(reach+.0005,end[0],smooth((v-.86)/.14)),lerp(.072+drop,end[1],(v-.86)/.14)];
  const w=1-v,c1=[reach+.062,topZ+.016],c2=[end[0]+.052,.155+drop];
  const slack=[0,1].map(i=>w**3*[reach,topZ+.030*Math.exp(-(((.07)/.06)**2))][i]+3*w*w*v*c1[i]+3*w*v*v*c2[i]+v**3*end[i]);
  return [lerp(tight[0],slack[0],loose),lerp(tight[1],slack[1],loose)];
}

function ribbon(mat) {
  const g=new T.BufferGeometry(),count=sections+1;
  const position=new Float32Array(count*8*3),normal=new Float32Array(count*8*3),index=[];
  // Four faces: outside, inside and both hems, each with its own normals.
  const faces=[[0,1,0],[3,2,1],[1,2,2],[3,0,3]];
  for(let i=0;i<sections;i++)for(let f=0;f<4;f++) {
    const a=i*8+f*2,b=a+1,c=a+8,d=b+8;
    index.push(a,c,b,b,c,d);
  }
  g.setIndex(index);
  g.setAttribute('position',new T.BufferAttribute(position,3));
  g.setAttribute('normal',new T.BufferAttribute(normal,3));
  g.setAttribute('uv',new T.BufferAttribute(new Float32Array(count*8*2),2));
  const mesh=new T.Mesh(g,mat);
  mesh.scale.x=strapWidth;
  mesh.castShadow=mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  let last;
  return {mesh,shape(side,out,loose,drop) {
    const key=[side,out,loose,drop].map(v=>v.toFixed(5)).join();
    if(key===last)return;
    last=key;
    const points=Array.from({length:count},(_,i)=>course(i/sections,out,loose,drop));
    for(let i=0;i<count;i++) {
      const a=points[Math.max(0,i-1)],b=points[Math.min(sections,i+1)];
      let ny=-(b[1]-a[1]),nz=b[0]-a[0];
      const l=Math.hypot(ny,nz)||1;ny/=l;nz/=l;
      const [y,z]=points[i],h=strapThick/2;
      const corners=[[-.5,1],[.5,1],[.5,-1],[-.5,-1]];
      faces.forEach(([p,q,kind],f)=>[p,q].forEach((corner,k)=>{
        const [x,o]=corners[corner],at=(i*8+f*2+k)*3;
        position.set([x,side*(y+o*h*ny),z+o*h*nz],at);
        const n=kind===0?[0,side*ny,nz]:kind===1?[0,-side*ny,-nz]:[kind===2?1:-1,0,0];
        normal.set(n,at);
      }));
    }
    g.attributes.position.needsUpdate=g.attributes.normal.needsUpdate=true;
    g.computeBoundingSphere();
  }};
}

// Everything hangs on the bed body, so it stays attached through the whole move.
export function riggingKit(bed,side) {
  const mat=finishes(),root=new T.Group();
  root.name='rigging-kit';
  bed.add(root);
  const strapMaterial=bed.getObjectByName('webbing_top0').material;
  strapMaterial.side=T.DoubleSide;
  for(const mesh of bed.children)if(mesh.name.startsWith('webbing_'))mesh.visible=false;
  function part(parent,size,[x,y,z],finish,radius,name) {
    const mesh=new T.Mesh(rounded(size,radius),mat[finish]);
    mesh.position.set(x,side*y,z);
    mesh.castShadow=mesh.receiveShadow=true;
    if(name)mesh.name=name;
    parent.add(mesh);
    return mesh;
  }
  function rod(parent,radius,length,[x,y,z],finish,axis='z',segments=20) {
    const g=new T.CylinderGeometry(radius,radius,length,segments);
    if(axis==='z')g.rotateX(Math.PI/2);
    if(axis==='x')g.rotateZ(Math.PI/2);
    const mesh=new T.Mesh(g,mat[finish]);
    mesh.position.set(x,side*y,z);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  function lamp(parent,at) {
    const m=new T.MeshStandardMaterial({name:'rigging-lamp',color:'#1b1d1f',roughness:.3,emissive:new T.Color('#e08a1e'),emissiveIntensity:1.5});
    const mesh=new T.Mesh(new T.CylinderGeometry(.0042,.0042,.004,18),m);
    mesh.position.set(at[0],side*at[1],at[2]);
    parent.add(mesh);
    let was;
    return done=>{if(done!==was){was=done;m.emissive.set(done?'#37c978':'#e08a1e');}};
  }
  const bolt=(parent,x,y,z)=>{rod(parent,.0055,.004,[x,y,z],'steel','y',6);rod(parent,.0078,.0016,[x,y-.0026,z],'motor','y',20);};

  // Side beams of the two cradles, with a shadow groove and bolted end plates.
  for(const s of [-1,1]) {
    part(root,[.885,.018,.052],[s*.5925,.7925,-.004],'beam',.003,'rigging-beam');
    part(root,[.865,.003,.010],[s*.5925,.8020,-.004],'body',.001);
    part(root,[.020,.052,.060],[s*1.030,.7755,-.004],'body',.003);
    for(const x of [.19,.50,.86])bolt(root,s*x,.8025,-.004+.0175);
  }

  // Tie bar at the middle. Its two bosses slide into open pockets on the beams.
  const tie=new T.Group();
  root.add(tie);
  part(tie,[.300,.017,.019],[0,.818,0],'steel',.003,'tie-bar');
  for(const s of [-1,1])part(tie,[.036,.023,.034],[s*.128,.818,0],'steel',.004);
  part(tie,[.050,.012,.038],[0,.8325,0],'tab',.004,'tie-tab');
  part(tie,[.024,.016,.016],[0,.847,0],'tab',.004);
  part(tie,[.016,.0016,.016],[0,.8552,0],'steel',.0007);
  for(const s of [-1,1]) {
    const pocket=new T.Group();
    pocket.position.x=s*.128;
    root.add(pocket);
    for(const z of [-1,1])part(pocket,[.052,.034,.008],[0,.8185,z*.0225],'body',.002);
    part(pocket,[.052,.007,.052],[0,.8035,0],'body',.002);
    for(const x of [-1,1])bolt(pocket,x*.018,.8370,.0225);
  }
  const tiePin=new T.Group();
  root.add(tiePin);
  rod(tiePin,.0046,.052,[.128,.8185,.024],'brass');
  rod(tiePin,.0085,.010,[.128,.8185,.053],'brass','z',28);
  const pinGuide=part(root,[.026,.020,.013],[.128,.8185,.033],'body',.003);
  pinGuide.name='tie-pin-guide';
  const tieLamp=lamp(root,[.148,.8365,0]);

  // One receiver per strap on a short screw slide. The motor draws it down.
  const terminals=Object.fromEntries(['left','right'].map(key=>{
    const x=(key==='left'?1:-1)*side*strapX,fixed=new T.Group(),slide=new T.Group(),tongue=new T.Group(),pin=new T.Group();
    fixed.position.x=slide.position.x=x;
    root.add(fixed,slide);
    slide.add(tongue,pin);
    for(const s of [-1,1])rod(fixed,.0042,.168,[s*.034,.8105,-.012],'steel');
    rod(fixed,.0052,.160,[0,.8095,-.014],'brass','z',28);
    part(fixed,[.092,.022,.012],[0,.8105,.074],'body',.003);
    part(fixed,[.092,.026,.014],[0,.8125,-.098],'body',.003);
    rod(fixed,.0175,.050,[0,.8145,-.131],'motor','z',32);
    rod(fixed,.0182,.004,[0,.8145,-.117],'steel','z',32);
    rod(fixed,.0182,.004,[0,.8145,-.151],'steel','z',32);
    const wire=new T.CatmullRomCurve3([[0,.814,-.156],[.02,.808,-.176],[.075,.796,-.150],[.120,.792,-.052]].map(([a,b,c])=>new T.Vector3(a,side*b,c)));
    const lead=new T.Mesh(new T.TubeGeometry(wire,28,.0028,8),mat.cable);
    lead.castShadow=true;
    fixed.add(lead);
    part(slide,[.084,.030,.016],[0,.8165,.034],'body',.004,'receiver-'+key);
    part(slide,[.084,.030,.016],[0,.8165,-.034],'body',.004);
    for(const s of [-1,1])part(slide,[.016,.030,.054],[s*.034,.8165,0],'body',.004);
    part(slide,[.084,.005,.084],[0,.8025,0],'motor',.002);
    for(const s of [-1,1])for(const z of [-1,1])bolt(slide,s*.034,.8330,z*.034);
    part(tongue,[.044,.052,.007],[0,.8165,-.004],'steel',.0015,'tongue-'+key);
    part(tongue,[.046,.013,.036],[0,.8395,0],'tab',.0045,'tab-'+key);
    part(tongue,[.022,.010,.014],[0,.8490,0],'tab',.004);
    part(tongue,[.016,.0016,.014],[0,.8552,0],'steel',.0007);
    part(tongue,[.050,.006,.020],[0,.8120,.046],'steel',.002);
    rod(tongue,.0030,.052,[0,.8075,.052],'steel','x',16);
    rod(pin,.0046,.046,[.034,.8165,.052],'brass');
    rod(pin,.0085,.010,[.034,.8165,.080],'brass','z',28);
    const belt=ribbon(strapMaterial);
    belt.mesh.position.x=x;
    belt.mesh.name='webbing-'+key;
    root.add(belt.mesh);
    return [key,{slide,tongue,pin,belt,lamp:lamp(slide,[-.034,.8322,0])}];
  }));

  return {root,update(row) {
    tie.position.y=side*(seat-row.bar);
    tiePin.position.z=.035-row.pin_bar;
    tieLamp(row.pin_bar>locked);
    for(const key of ['left','right']) {
      const {slide,tongue,pin,belt,lamp}=terminals[key];
      const out=Math.max(0,seat-row[key]),drop=nutTravel-clamp(row['nut_'+key],-.012,nutTravel);
      slide.position.z=drop;
      tongue.position.y=side*out;
      pin.position.z=.035-row['pin_'+key];
      lamp(row['pin_'+key]>locked);
      const loose=clamp(.62*out/seat+.38*drop/nutTravel,0,1);
      belt.shape(side,out,loose*(row['T_'+key]>25?.15:1),drop);
    }
  }};
}

// Camera keys in the bed frame. The weight blends from the room view of the
// move and back, so there is no cut between the approach, the fastening and the lift.
export function riggingShot(rigging,time,side) {
  const {at}=rigging,left=side*strapX;
  const keys=[
    [at('FLOOR_REST')+.1,0,[0,.80,.02],.95,.46,2.1],
    [at('PRESS_BAR')-.2,1,[side*-.06,.84,.03],1.08,.42,1.06],
    [at('LOCK_BAR')+.5,1,[side*-.05,.83,.03],1.02,.46,.94],
    [at('TOUCH_PADS'),1,[0,.80,.04],.78,.52,1.5],
    [at('APPROACH_STRAP_LEFT')+1.2,1,[left*.62,.80,.08],.60,.62,1.9],
    [at('PRESS_STRAP_LEFT')+.6,1,[left-side*.06,.84,.07],1.06,.42,1.06],
    [at('LOCK_STRAP_LEFT')+.4,1,[left-side*.05,.83,.06],1.00,.46,.96],
    [at('TENSION_STRAP_LEFT')+.5,1,[left,.62,.16],.72,.74,1.75],
    [at('APPROACH_STRAP_RIGHT')+1.0,1,[0,.72,.12],0,.80,2.5],
    [at('PRESS_STRAP_RIGHT')+.5,1,[-left+side*.06,.84,.07],-1.06,.42,1.06],
    [at('LOCK_STRAP_RIGHT')+.4,1,[-left+side*.05,.83,.06],-1.00,.46,.96],
    [at('TENSION_STRAP_RIGHT')+.5,1,[-left,.62,.16],-.72,.74,1.75],
    [at('H1_WAIT_LANDING')+1.0,.8,[0,.60,.16],-.35,.78,2.4],
    [rigging.length-.1,0,[0,.4,.2],0,.7,3.2],
  ];
  if(time<=keys[0][0]||time>=keys.at(-1)[0])return null;
  let i=0;
  while(i<keys.length-2&&keys[i+1][0]<=time)i++;
  const a=keys[i],b=keys[i+1],u=smooth(clamp((time-a[0])/(b[0]-a[0]),0,1));
  return {weight:lerp(a[1],b[1],u),target:a[2].map((v,j)=>lerp(v,b[2][j],u)),azimuth:lerp(a[3],b[3],u),elevation:lerp(a[4],b[4],u),distance:lerp(a[5],b[5],u)};
}

export function releaseShot(length,time,side) {
  // Ease in on one terminal while the nuts pay out, then step back.
  const weight=ease(time,-1.3,.25)*(1-ease(time,length+.5,length+2.1));
  if(weight<=0)return null;
  const x=side*strapX;
  return {weight,target:[x,.76,.08],azimuth:.86,elevation:lerp(.46,.60,ease(time,0,length)),distance:lerp(1.35,1.65,ease(time,0,length+1))};
}

// Where the room camera of journey-v121.js would stand, without drawing.
export function roomFrame(view,p,followAngle,distance,offset) {
  const target=new T.Vector3(p.x,p.y,p.z+.86),angle=followAngle+view.azimuth;
  const zoom=Number(view.dataset.zoom)||1,d=distance/zoom/Math.min(1.05,view.clientWidth/view.clientHeight);
  const elevation=Math.max(.12,view.elevation+offset);
  const position=target.clone().add(new T.Vector3(Math.cos(angle)*Math.cos(elevation),Math.sin(angle)*Math.cos(elevation),Math.sin(elevation)).multiplyScalar(d));
  return {position,target,floor:p.z};
}

// Same cut-away, light and zoom handling as the room camera.
export function drawShot(view,wide,bed,side,shot) {
  const aspect=view.clientWidth/view.clientHeight,zoom=Number(view.dataset.zoom)||1;
  const target=bed.localToWorld(new T.Vector3(shot.target[0],side*shot.target[1],shot.target[2]));
  const outward=new T.Vector3(0,side,0).applyQuaternion(bed.quaternion);
  // The two sides of the bed are a half turn apart, so the offset keeps its sign.
  const angle=Math.atan2(outward.y,outward.x)+shot.azimuth+view.azimuth;
  const elevation=clamp(shot.elevation+view.elevation-.66,.10,1.45);
  const d=shot.distance/zoom/Math.min(1.05,aspect);
  const close=target.clone().add(new T.Vector3(Math.cos(angle)*Math.cos(elevation),Math.sin(angle)*Math.cos(elevation),Math.sin(elevation)).multiplyScalar(d));
  const w=shot.weight,aim=wide.target.clone().lerp(target,w);
  // Swing on an arc around the aim point. A straight line would dip through the bed.
  const from=wide.position.clone().sub(wide.target),to=close.sub(target);
  const polar=v=>({r:v.length(),a:Math.atan2(v.y,v.x),e:Math.asin(clamp(v.z/v.length(),-1,1))});
  const p=polar(from),q=polar(to),turn=Math.atan2(Math.sin(q.a-p.a),Math.cos(q.a-p.a));
  const r=lerp(p.r,q.r,w),a=p.a+turn*w,e=lerp(p.e,q.e,w);
  view.camera.position.copy(aim).add(new T.Vector3(Math.cos(a)*Math.cos(e),Math.sin(a)*Math.cos(e),Math.sin(e)).multiplyScalar(r));
  const flat=new T.Vector3(Math.cos(a),Math.sin(a),0);
  view.skirting.constant=wide.floor+.2;
  view.aboveSkirting.constant=-wide.floor-.2;
  view.cut.set(flat.clone().negate(),flat.dot(aim)+.38+.35*w);
  view.foreground.copy(view.cut).negate();
  view.sun.target.position.copy(aim);
  view.sun.position.copy(aim).add(new T.Vector3(3,-4,10));
  view.renderFrame(aim);
}
