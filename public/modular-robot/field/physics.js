// MuJoCo simulation of the loaded assembly. Four rolling contacts have a
// force-limited, planar drive. The synchronized jacks share one vertical DOF.
// The load itself is a floating body, held on two pads by four elastic straps.
import init from './engine/mujoco.js';
import {clamp,norm} from './geom.js';
let module;
export const engine=()=>module??=init();
const vec=a=>a.join(' ');
const quat=a=>[Math.cos(a/2),0,0,Math.sin(a/2)];
export const dt=.005;
export const stroke=.0195;
const BAR_KG=.066;
const turn=(q,i)=>Math.atan2(2*(q[i]*q[i+3]+q[i+1]*q[i+2]),1-2*(q[i+2]**2+q[i+3]**2));
const tilt=(q,i)=>Math.acos(clamp(1-2*(q[i+1]**2+q[i+2]**2),-1,1));
const origin=([x,y,a],z=0)=>' pos="'+vec([x,y,z])+'" quat="'+vec(quat(a))+'"';
function xml(space,load,pose,items){
  const [l,w,h]=load.frame,[front,back,r]=load.support;
  const [L,W,H]=load.size,m=load.total,truck=load.truck;
  const box=([x,y,hx,hy,lo,hi,a])=>
    '<geom type="box" size="'+vec([hx,hy,(hi-lo)/2])+'" pos="'+vec([x,y,(lo+hi)/2])+'" quat="'+vec(quat(a))+'"/>';
  const obs=items.map(o=>'<body mocap="true"><geom type="box" size="'+vec([o.length/2,o.width/2,o.height/2])+'"/></body>').join('');
  const wheels=[[front,r],[front,-r],[back,r],[back,-r]];
  const touch=(n,i)=>'<touch name="'+n+i+'" site="'+n+i+'"/>';
  let vehicle='',payload='',extra='',sensors='';
  if(truck){
    vehicle='<geom type="box" size="'+vec([l/2,w/2,(h-.04)/2])+'" pos="0 0 '+(h+.04)/2+'" mass="'+(m-load.kg)+'" contype="2" conaffinity="1"/>'+
      '<body pos="'+vec(load.cg)+'"><inertial pos="0 0 0" mass="'+load.kg+'" diaginertia="'+vec(load.inertia)+'"/></body>';
  }else{
    // A reduced drive assembly, total mass equals the declared assembly mass.
    const lower=4*(11.16-1.65),item=load.kg+8*BAR_KG,deck=m-lower-item;
    const z=Math.min(.62*H,1.05);
    let anchors='',ties='',tendons='';
    for(const a of [-1,1])for(const b of [-1,1]){
      const id=(a<0?'r':'f')+(b<0?'r':'l');
      const first=[a*(l/2-.03),b*(w/2-.02),.150],end=[a*(L/2-.03),b*W/2,z];
      anchors+='<site name="belt'+id+'" size=".004" pos="'+vec(first)+'"/>';
      ties+='<site name="cargo'+id+'" size=".004" pos="'+vec(end)+'"/>';
      const length=Math.hypot(end[0]-first[0],end[1]-first[1],z+.172-.15)-250/30000;
      tendons+='<spatial name="strap'+id+'" stiffness="30000" damping="300" springlength="0 '+length+'">'+
        '<site site="belt'+id+'"/><site site="cargo'+id+'"/></spatial>';
    }
    const pads=load.pads.map((x,i)=>{
      sensors+=touch('pad',i);
      return '<geom type="box" pos="'+x+' 0 .169" size=".05 '+(W/2-.012)+' .003" mass="0" contype="16" conaffinity="32" friction=".65 .003 .0002" solref=".012 1" priority="1"/>'+
        '<site type="box" name="pad'+i+'" pos="'+x+' 0 .169" size=".055 '+(W/2+.002)+' .014"/>';
    }).join('');
    vehicle='<geom type="box" size="'+vec([l/2,w/2,.046])+'" pos="0 0 .065" mass="'+lower+'" contype="2" conaffinity="1"/>'+
      '<body name="deck"><joint name="jack" type="slide" axis="0 0 1" range="0 .020" damping="480" armature="24"/>'+
      '<geom type="box" size="'+vec([l/2,w/2,.026])+'" pos="0 0 .14" mass="'+deck+'" contype="2" conaffinity="1"/>'+
      anchors+pads+'</body>';
    payload='<body name="goods"'+origin(pose,.1723)+'><freejoint/>'+
      '<inertial pos="'+vec(load.cg)+'" mass="'+item+'" diaginertia="'+vec(load.inertia.map(x=>Math.max(.02,x)))+'"/>'+
      '<geom type="box" size="'+vec([L/2,W/2,H/2])+'" pos="0 0 '+H/2+'" contype="34" conaffinity="17"/>'+
      ties+'</body>';
    extra='<tendon>'+tendons+'</tendon><actuator><position joint="jack" kp="1200000" kv="24000" ctrlrange="0 .02" forcerange="-4200 4200"/></actuator>';
  }
  return '<mujoco><compiler inertiafromgeom="auto"/><option timestep="'+dt+'" integrator="implicitfast" iterations="18" cone="elliptic"/>'+
    '<default><geom solref=".018 1" solimp=".85 .95 .002" friction=".48 .0002 .0001" contype="1" conaffinity="2"/></default>'+
    '<worldbody><geom type="plane" size="0 0 .1" condim="1" contype="4" conaffinity="8"/>'+
    space.boxes.filter(q=>q[4]<h+.08&&q[5]>.005).map(box).join('')+
    '<body name="platform"'+origin(pose)+'><freejoint/>'+vehicle+
    wheels.map(([x,y],i)=>'<geom type="sphere" size=".05" pos="'+x+' '+y+' .05" mass="0" condim="1" contype="8" conaffinity="5"/>'+
      '<site name="wheel'+i+'" pos="'+x+' '+y+' .02" size=".08"/>').join('')+
    '</body>'+payload+obs+'</worldbody>'+extra+'<sensor>'+wheels.map((p,i)=>touch('wheel',i)).join('')+sensors+'</sensor></mujoco>';
}
export class Plant{
  constructor(mj,space,cargo,pose,items=[],raised=false,restore=false){
    this.mj=mj;this.cargo=cargo;this.space=space;
    this.m=mj.MjModel.from_xml_string(xml(space,cargo,pose,items));
    this.d=new mj.MjData(this.m);
    this.obstacles(items);
    this.mass=cargo.total;this.height=cargo.truck?cargo.frame[2]/2:.065;
    this.yawInertia=(cargo.total-cargo.kg)*(cargo.frame[0]**2+cargo.frame[1]**2)/12+cargo.inertia[2];
    this.impact=false;
    if(restore)return;
    this.initialization=[];
    const sample=step=>this.initialization.push([step*dt,...this.d.sensordata]);
    if(raised&&!cargo.truck){
      this.d.ctrl[0]=stroke;this.d.qpos[7]=stroke;this.d.qpos[10]+=stroke;
    }
    mj.mj_forward(this.m,this.d);sample(0);
    for(let n=1;n<=80;n++){mj.mj_step(this.m,this.d);sample(n)}
    this.inspectContacts();this.read();
  }
  obstacles(items){
    if(!items.length)return;
    const p=this.d.mocap_pos,q=this.d.mocap_quat;
    for(let i=0;i<items.length;i++){
      const o=items[i];p.set([o.x,o.y,o.height/2],3*i);q.set(quat(o.angle),4*i);
    }
  }
  read(){
    const d=this.d,q=d.qpos,v=d.qvel;
    this.pose=[q[0],q[1],turn(q,3)];
    this.velocity=[v[0],v[1],v[5]];
    this.wheels=Array.from(d.sensordata.slice(0,4));
    this.pads=Array.from(d.sensordata.slice(4,6));
    this.tilt=tilt(q,3);this.z=q[2];
    if(!this.cargo.truck){
      this.orientation=Array.from(q.slice(11,15));this.loadPose=[q[8],q[9],turn(q,11)];this.loadZ=q[10];this.jack=q[7];this.jackSpeed=v[6];
      this.slip=Math.hypot(q[8]-q[0],q[9]-q[1]);this.twist=Math.abs(norm(this.loadPose[2]-this.pose[2]));
      this.loadSpeed=Math.hypot(...v.slice(7,10));this.spin=Math.hypot(...v.slice(10,13));this.tilt=Math.max(this.tilt,tilt(q,11));
      this.straps=Array.from(d.ten_length).map((v,i)=>Math.max(0,30000*(v-this.m.tendon_lengthspring[2*i+1])+300*d.ten_velocity[i]));
    }
    if(!q.every(Number.isFinite)||!Number.isFinite(this.tilt))throw Error('unstable_dynamics');
  }
  tick(cmd,grade=0,lift=0){
    const d=this.d,mass=this.mass,v=d.qvel;
    let ax=(cmd[0]-v[0])*18,ay=(cmd[1]-v[1])*18;
    const limit=this.cargo.truck?1.42:Math.min(.95,98/mass);
    const gain=Math.min(1,limit/(Math.hypot(ax,ay)||1));
    ax*=gain;ay*=gain;
    const hill=9.81*grade;
    const traction=this.cargo.truck?1:Math.min(1,Math.min(1.4,146/mass)/(Math.hypot(ax+hill,ay)||1));
    const fx=mass*(ax+hill)*traction,fy=mass*ay*traction;
    const a=d.xfrc_applied;
    a[6]=fx-mass*hill;a[7]=fy;
    a[9]=this.height*fy;a[10]=-this.height*fx;
    a[11]=this.yawInertia*clamp((cmd[2]-v[5])*15,-1.35,1.35);
    if(!this.cargo.truck)d.ctrl[0]=clamp(lift,0,1)*stroke;
    this.mj.mj_step(this.m,d);
    this.inspectContacts();
    this.read();
  }
  inspectContacts(){
    // These are owned Embind copies. Release the vector and each element,
    // including on an early return after the first external contact.
    const contacts=this.d.contact;
    try{
      for(let i=0;i<contacts.size();i++){
        const pair=contacts.get(i);
        try{
          const kinds=this.m.geom_contype;
          if(kinds[pair.geom1]===1||kinds[pair.geom2]===1){this.impact=true;return}
        }finally{pair.delete()}
      }
    }finally{contacts.delete()}
  }
  // Preserve the independent load pose, jack displacement and velocities across
  // a registered cabin coordinate change. A new deck is not an opportunity to
  // recenter the cargo, correct tilt, retighten a belt or zero out slip.
  capture(){
    const d=this.d;
    return {pose:this.pose.slice(),q:d.qpos.slice(),v:d.qvel.slice(),ctrl:d.ctrl.slice(),time:d.time};
  }
  restore(state,goal){
    const {pose,q,v,ctrl,time}=state;
    const a=norm(goal[2]-pose[2]),c=Math.cos(a),s=Math.sin(a),h=Math.cos(a/2),j=Math.sin(a/2);
    for(const [i,k] of [[0,0],[8,7]]){
      const x=q[i]-pose[0],y=q[i+1]-pose[1];
      const [w,u,t,z]=q.slice(i+3,i+7);
      q.set([goal[0]+x*c-y*s,goal[1]+x*s+y*c,q[i+2],w*h-z*j,u*h-t*j,t*h+u*j,z*h+w*j],i);
      v.set([v[k]*c-v[k+1]*s,v[k]*s+v[k+1]*c],k);
    }
    this.d.qpos.set(q);this.d.qvel.set(v);this.d.ctrl.set(ctrl);this.d.time=time;
    this.mj.mj_forward(this.m,this.d);this.read();
  }
  replace(items){
    const p=new Plant(this.mj,this.space,this.cargo,this.pose,items,false,true);
    p.d.qpos.set(this.d.qpos);p.d.qvel.set(this.d.qvel);p.d.ctrl.set(this.d.ctrl);p.d.time=this.d.time;
    p.mj.mj_forward(p.m,p.d);p.read();this.dispose();return p;
  }
  dispose(){this.d.delete();this.m.delete()}
}
