// Browser-only straight approach experiment. Separate observation, policy,
// plant and scoring. Neither a trajectory nor scene geometry enters decide().
import * as T from './three.module.min.js';
import {loadP0,p0Index} from './p0.js';

const heights=[.035,.085,.186,.44,1.22,1.76];
const beam=.654,axle=.489,side=.312,step=.05;
const clamp=T.MathUtils.clamp;
const fan=(n,angle)=>Array.from({length:n},(_,i)=>{
  const a=angle*(2*i/(n-1)-1)*Math.PI/180;
  return [Math.abs(Math.cos(a))<1e-9?0:Math.cos(a),Math.sin(a)];
});
const front=fan(609,76),guard=fan(181,90);

// Use the full-height enclosure in the source model, never the viewer cut.
export function enclosure({h,geom}){
  const boxes=[];
  for(let i=0;i<h.finishes.length;i++){
    const j=i*16;
    if(geom[j]!==6||geom[j+1]!==0||!['wall','lift','roof'].includes(h.finishes[i]))continue;
    const p=new T.Vector3().fromArray(geom,j+6);
    const q=new T.Quaternion(geom[j+13],geom[j+14],geom[j+15],geom[j+12]);
    const half=new T.Vector3().fromArray(geom,j+9);
    boxes.push(new T.Box3(half.clone().negate(),half).applyMatrix4(
      new T.Matrix4().makeRotationFromQuaternion(q).setPosition(p)));
  }
  if(boxes.length<6)throw Error('No lift geometry');
  return boxes;
}

// Horizontal slab intersections. First return in each beam models occlusion.
// Distances are in millimetres. -1 signifies no return, never zero clearance.
function scan(boxes,x,y,z,rays,limit){
  const hits=new Int16Array(rays.length).fill(-1);
  for(const {min,max} of boxes){
    if(z<min.z||z>max.z||max.x<x-.0001||min.x>x+limit)continue;
    const a=min.x-x,b=max.x-x,c=min.y-y,d=max.y-y;
    for(let i=0;i<rays.length;i++){
      const [dx,dy]=rays[i];
      if(!dx&&a>0||!dy&&(c>0||d<0))continue;
      const left=dx?a/dx:-Infinity,right=dx?b/dx:Infinity;
      const t=Math.max(left,dy?(dy>0?c:d)/dy:-Infinity,0);
      if(t>limit||t>right||dy&&t>(dy>0?d:c)/dy)continue;
      const mm=Math.max(1,Math.round(t*1000));
      if(hits[i]<0||hits[i]>mm)hits[i]=mm;
    }
  }
  return hits;
}
export function observe(boxes,x,y){
  const sideRay=sign=>scan(boxes,x+axle,y+sign*side,.155,[[0,sign]],6)[0];
  return {front:scan(boxes,x+beam,y,.155,front,6),sides:[sideRay(1),sideRay(-1)],
    guard:heights.map(z=>scan(boxes,x+axle+.17,y,z,guard,4))};
}

function fitDoor(ranges){
  // Fit the dominant transverse plane and measure the break between jambs.
  const bins=new Map();
  for(let i=0;i<front.length;i++){
    if(ranges[i]<1||Math.abs(front[i][1])<.58)continue;
    const d=Math.round(ranges[i]*front[i][0]/5)*5;
    bins.set(d,(bins.get(d)??0)+1);
  }
  let support=0,face;
  for(const [d,count] of bins)if(count>support){support=count;face=d}
  if(support<45)return;
  let plus=Infinity,minus=Infinity;
  for(let i=0;i<front.length;i++){
    const [c,s]=front[i],r=ranges[i];
    if(r<=0||Math.abs(c*r-face)>5)continue;
    if(s>0)plus=Math.min(plus,r*s);else minus=Math.min(minus,-r*s);
  }
  const width=(plus+minus)/1000;
  if(width<.72||width>2)return;
  return {width,y:(minus-plus)/2000,face:face/1000+beam};
}

export function pilot(){
  let y=0,width=null,back=null,goal=null,narrow=false;
  let age=0,clear=0,settle=0,votes=0,observed=false;
  function decide(packet,odometry){
    const dt=odometry.dt??step;
    const {travel,speed,shift}=odometry;
    y+=shift;
    age=packet?0:age+dt;
    let near=null;
    if(packet){
      if(!width){
        const fit=fitDoor(packet.front);
        if(fit&&fit.width>.76&&Math.abs(fit.y)<.12){
          if((votes+=dt)>5.9*step){width=fit.width;y=fit.y}
        }else votes=0;
      }
      const center=packet.front[304]/1000;
      if(width&&back===null){
        const fit=fitDoor(packet.front);
        if(fit&&center>0&&center+beam>fit.face+1.34)back=travel+beam+center;
      }
      const [l,r]=packet.sides;
      if(l>0&&r>0){
        const span=(l+r)*.001+side*2;
        if(Math.abs(l-r)<200)y+=.3*((r-l)*.0005-y);
        if(width&&Math.abs(span-width)<.06)narrow=true;
        if(narrow&&goal===null&&back!==null&&span>width+.16){
          const threshold=travel+axle-speed*step/2;
          if(back-threshold>1.34)goal=(back+threshold)/2;
        }
      }
      // Ignore the already observed cabin end wall. The vertical fans also
      // catch overhangs that the 155 mm scanner may not see.
      const check=(ranges,rays,level,origin)=>{
        for(let i=0;i<rays.length;i++){
          if(ranges[i]<=0)continue;
          const d=ranges[i]*.001;
          const x=d*rays[i][0],offset=d*rays[i][1];
          if(x>1.05||Math.abs(offset+y)>.39||back!==null&&x+origin+travel>=back-.09)continue;
          if(!near||x<near.x)near={x,offset,level,index:i};
        }
      };
      check(packet.front,front,-1,beam);
      packet.guard.forEach((a,j)=>check(a,guard,j,axle+.17));
    }
    let mode,request=0,sideRequest=0;
    if(!packet){mode='STALE';clear=0}
    else if(near){mode='YIELD';clear=-step;observed=true}
    else if(!width||back===null){mode='ACQUIRE';clear=0}
    else if((clear+=dt)<.6){mode=observed?'VERIFY':'ACQUIRE'}
    else{
      observed=false;
      const gap=(goal??back-.742)-travel;
      if(gap<.004&&speed<.008){
        settle+=dt;
        mode=goal===null?'UNRESOLVED':settle>=1?'ARRIVED':'SETTLE';
      }else{
        settle=0;
        request=Math.min(.2,Math.sqrt(.42*Math.max(0,gap)),3*Math.max(0,gap));
        sideRequest=clamp(-1.4*y,-.2*request,.2*request);
        mode=goal!==null?'CENTER':narrow?'THRESHOLD':'ENTER';
      }
    }
    if(mode!=='SETTLE'&&mode!=='ARRIVED')settle=0;
    return {mode,request,sideRequest,near,width,goal,back,y,age,clear};
  }
  return {decide};
}

const placements={H01:[-2.04,.2],D02:[-1.9,1.05],W06:[-1.935,.3],H18:[0,0],O01:[-.39,0]};
export async function loadActors(signal){
  const index=await p0Index(signal);
  return Promise.all(Object.keys(placements).map(id=>loadP0(index,id,signal)));
}

export function experiment(walls,items,origin=-1.8){
  let control,ticks,x,y,v,vy,clock,elapsed,actor,kind,offset,events,state,disconnected;
  function reset(id='H01',position=0,initialY=0){
    if(id!=='clear'&&!placements[id])throw Error('Unknown test');
    control=pilot();
    x=origin;y=clamp(initialY,-.025,.025);v=vy=ticks=clock=elapsed=0;
    events=[];state=null;kind=id;offset=position;disconnected=false;
    actor=items.find(it=>it.id===id);
    for(const it of items)it.root.visible=actor===it;
    return measure();
  }
  function measure(dt=0){
    const boxes=walls.slice();
    if(actor){
      const [dy,delay]=placements[kind];
      actor.root.position.set(-.54,dy+offset,0);
      actor.root.rotation.z=Math.PI/2;
      actor.scan(Math.max(0,clock-delay),b=>boxes.push(b.clone()));
    }
    const packet=disconnected?null:observe(boxes,x,y);
    const command=control.decide(packet,{travel:x-origin,speed:v,shift:vy*dt,dt});
    // Ground truth is evaluated after the decision. Never feed it to pilot.
    const contact=boxes.some(({min,max})=>max.z>0&&min.z<1.89&&min.x<x+.654&&max.x>x-.654&&min.y<y+.33&&max.y>y-.33);
    const mode=contact?'CONTACT':command.mode;
    if(events.at(-1)?.mode!==mode)events=[...events.slice(-29),{at:clock,mode,range:command.near?.x}];
    state={...command,mode,clock,packet,x,y,speed:v,kind,events,
      done:contact||mode==='ARRIVED'||mode==='UNRESOLVED',travel:x-origin,
      miss:Math.abs(y)*1000,available:!disconnected};
    return state;
  }
  function tick(dt){
    elapsed+=dt;
    while(elapsed>=step-1e-10&&!state.done){
      elapsed-=step;
      // A velocity servo with limited acceleration and finite braking.
      const brake=state.request===0?.65:.25;
      const next=v+clamp(state.request-v,-brake*step,.25*step);
      x+=(v+next)*step*.5;
      v=next;
      vy+=clamp(state.sideRequest-vy,-.18*step,.18*step);
      y+=vy*step;
      clock=++ticks*step;
      measure(step);
    }
    return state;
  }
  function change(id,position=0){
    if(state.done||id!=='clear'&&x> -1.62)return reset(id,position);
    if(id!==kind&&id!=='clear')return reset(id,position);
    if(id==='clear'&&actor){actor.root.visible=false;actor=null}
    kind=id;offset=position;
    return measure();
  }
  return {tick,reset,change,signal(on){disconnected=!on;return measure()}};
}

export async function sensorScene(run,source,signal){
  if(source.h.n!==1||source.h.cargo.id!==57)throw Error('Expected a static F057 fixture');
  const items=await loadActors(signal);
  for(const item of items)run.root.add(item.root);
  const origin=run.focus.x;
  const motor=experiment(enclosure(source),items,origin);
  const initial=run.bodies.map(b=>({p:b.position.clone(),q:b.quaternion.clone()}));
  const wheels=new Set();
  source.h.finishes.forEach((role,i)=>{if(role==='tyre')wheels.add(source.geom[i*16+1])});
  const spin=new T.Quaternion(),axle=new T.Vector3(0,1,0);
  let prior;
  function update(state){
    if(prior===state)return;
    prior=state;
    spin.setFromAxisAngle(axle,state.travel/.05);
    for(let i=1;i<run.bodies.length;i++){
      const body=run.bodies[i];
      body.position.copy(initial[i].p);
      body.position.x+=state.travel;
      body.position.y+=state.y;
      if(wheels.has(i))body.quaternion.copy(initial[i].q).multiply(spin);
    }
  }
  return {motor,update};
}
