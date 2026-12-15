import * as T from './three.module.min.js';
import {clearances,prism} from './p0.js';

const {lerp,clamp}=T.MathUtils;
const smooth=x=>x*x*(3-2*x);
const inverse=f=>.5-Math.sin(Math.asin(clamp(1-2*f,-1,1))/3);
const groups={
  bedroom:'pickup',handoff:'window',sideLift:'load',dispatch:'departure',originTerrain:'departure',
  road:'road',destinationTerrain:'approach',open:'unload',platform:'unload',walkway:'lobby',
  waitLift:'lift',corridor:'hall',receive:'placement',arrival:'placement',
};

// The upright bed follows -X on the landing. Fit the original strides
// diagonally within the 4.4 m hall. The P0 clock continues through a hold.
export function crossing(actor,lane){
  const {x,y,z}=lane;
  const person=actor.id==='H01';
  const station=person?7:10.65,stop=station-2.88;
  const angle=person?1.01:-.98;
  const offset=person?2.04:1.9;
  actor.root.rotation.z=angle;
  actor.root.position.set(x-station-offset*Math.cos(angle),y-offset*Math.sin(angle),z);
  // Conservative envelopes for the 1.2.5 rig and upright strapped bed.
  const vehicle=(front,back)=>[
    prism(front,back,y,.64,z,z+.42),
    prism(front+.19,back-.19,y,.33,z+.18,z+2.14),
  ];
  const swept=vehicle(x-station-2.4,x-stop+1.32);
  const parked=vehicle(x-stop-1.32,x-stop+1.32);
  let first,last,lower=Infinity,load=Infinity;
  for(let i=0;i<=Math.ceil(actor.duration*120);i++){
    const t=Math.min(i/120,actor.duration);
    const gap=clearances(actor,t,...swept);
    if(Math.min(gap.lower,gap.load)<=.35){
      first??=t;
      last=t;
    }
    const rest=clearances(actor,t,...parked);
    lower=Math.min(lower,rest.lower);
    load=Math.min(load,rest.load);
  }
  if(first==null||last>=actor.duration)throw Error('Unresolved P0 crossing '+actor.id);
  actor.root.visible=false;
  const materials=new Map();
  actor.root.traverse(o=>{if(o.isMesh)materials.set(o.material,o.material.opacity)});
  return {id:actor.id,stop,first,last,lower,load,duration:actor.duration,root:actor.root,
    draw(t){
      actor.root.visible=t>=0&&t<actor.duration;
      if(!actor.root.visible)return;
      actor.pose(t);
      const opacity=smooth(clamp(Math.min(t,actor.duration-t)/.28,0,1));
      for(const [mat,alpha] of materials){
        const transparent=opacity*alpha<1;
        if(mat.transparent!==transparent){
          mat.transparent=transparent;
          mat.depthWrite=!transparent;
          mat.needsUpdate=true;
        }
        mat.opacity=opacity*alpha;
      }
    }};
}

function summary(key,start){
  return {key,start,peak:0,peakTime:start,angle:0,rms:0,weight:0,sum:0,wait:0,issues:[]};
}
function add(row,t,error,angle,dt){
  if(error>row.peak){row.peak=error;row.peakTime=t}
  row.angle=Math.max(row.angle,angle);
  row.sum+=error*error*dt;
  row.weight+=dt;
}

// Compute one repeatable closed-loop run before drawing. "time" addresses
// the source animation. "at" is the player's clock. The model clock slows
// the compressed movements to the stated velocity caps. The actuator has
// first-order lag, velocity feedforward and proportional position feedback.
// It follows the supplied track, without solving lateral or contact dynamics.
export function simulate({duration,chapters,measure,issues={},crossings=[]}){
  const rows=[],timeline=[],events=[],schedule=[],total=summary('all',0);
  let row,at=0;
  function point(time,error=0,angle=0,dt=0){
    if(!Number.isFinite(error+angle+time+at))throw Error('Invalid drive sample');
    if(dt>0){add(row,at,error,angle,dt);add(total,at,error,angle,dt)}
    timeline.push({at,time,error,angle,key:row.key});
  }
  function run(action,span,source,skip=false){
    const vehicle=action==='departure'||action==='approach';
    const speed=action==='road'?11.1:vehicle?3.2:['ladder','elevator'].includes(action)?1:.45;
    const n=Math.max(1,Math.ceil(span*60));
    const refs=[],start=at;
    let distance=0;
    for(let i=0;i<=n;i++){
      const time=source(i/n);
      const {position,quaternion}=measure(time,action);
      if(i){
        const prev=refs[i-1];
        // One metre of virtual lever arm keeps a pure turn controllable.
        distance+=Math.hypot(position.distanceTo(prev.position),quaternion.angleTo(prev.quaternion));
      }
      refs.push({time,position,quaternion,distance});
    }
    if(skip||distance<.00001){
      point(refs[0].time,null,null);
      at+=span;
      point(refs[n].time,null,null);
      return;
    }
    // Forward and backward passes ensure room to accelerate and brake.
    // A fifth of the speed limit is reserved for feedback correction.
    const accel=action==='road'?1.5:vehicle?.9:.45;
    const limits=new Float64Array(n+1);
    for(let i=1;i<n;i++){
      const ds=refs[i].distance-refs[i-1].distance;
      limits[i]=Math.min(.8*speed,ds*n/span,Math.sqrt(limits[i-1]**2+2*accel*ds));
    }
    for(let i=n-1;i>0;i--){
      const ds=refs[i+1].distance-refs[i].distance;
      limits[i]=Math.min(limits[i],Math.sqrt(limits[i+1]**2+2*accel*ds));
    }
    let s=0,v=0,j=0;
    const pos=new T.Vector3(),q=new T.Quaternion();
    point(refs[0].time);
    for(let i=1;i<=n;i++){
      const a=refs[i-1],b=refs[i],ds=b.distance-a.distance;
      const va=limits[i-1],vb=limits[i];
      const dt=va+vb?2*ds/(va+vb):Math.max(span/n,2*Math.sqrt(ds/accel));
      const count=Math.ceil(dt/.02),step=dt/count;
      const slope=(vb-va)/dt;
      for(let k=0;k<count;k++){
        const elapsed=k*step;
        const mid=elapsed+.5*step;
        const target=a.distance+(va+vb?elapsed*(va+.5*slope*elapsed):ds*k/count);
        const demand=clamp((va+vb?va+slope*mid:ds/dt)+1.8*(target-s),0,speed);
        v+=(demand-v)*(1-Math.exp(-step/.12));
        s=Math.min(distance,s+v*step);
      }
      at=start+span*i/n;
      while(j<n-1&&refs[j+1].distance<s)j++;
      const lo=refs[j],hi=refs[j+1];
      const f=clamp((s-lo.distance)/Math.max(1e-12,hi.distance-lo.distance),0,1);
      const settled=Math.abs(b.distance-s)<1e-8;
      const time=Math.max(timeline.at(-1).time,settled?b.time:lerp(lo.time,hi.time,f));
      const error=1000*pos.copy(lo.position).lerp(hi.position,f).distanceTo(b.position);
      const angle=q.copy(lo.quaternion).slerp(hi.quaternion,f).angleTo(b.quaternion)*180/Math.PI;
      point(time,error,angle,dt);
    }
    // Brake to the waypoint before permitting the next transfer. Do not
    // turn a residual error into a fictitious successful final sample.
    for(let i=0;distance-s>.00001&&i<300;i++){
      const dt=.02;
      v+=(Math.min(speed,1.8*(distance-s))-v)*(1-Math.exp(-dt/.12));
      s=Math.min(distance,s+v*dt);
      while(j<n-1&&refs[j+1].distance<s)j++;
      const lo=refs[j],hi=refs[j+1];
      const f=clamp((s-lo.distance)/Math.max(1e-12,hi.distance-lo.distance),0,1);
      at+=dt/10;
      point(lerp(lo.time,hi.time,f),1000*pos.copy(lo.position).lerp(hi.position,f).distanceTo(refs[n].position),
        q.copy(lo.quaternion).slerp(hi.quaternion,f).angleTo(refs[n].quaternion)*180/Math.PI,dt);
    }
    if(distance-s>.00001)row.issues.push('settle');
  }
  for(let i=0;i<chapters.length;i++){
    const {action,time}=chapters[i];
    const span=(chapters[i+1]?.time??duration)-time;
    const key=action==='arrive'&&row?.key==='approach'?'unload':groups[action]??row?.key;
    if(key!==row?.key){row=summary(key,at);rows.push(row)}
    if(issues[action]&&!row.issues.includes(issues[action]))row.issues.push(issues[action]);
    schedule.push({action,time:at});
    if(action!=='corridor'||!crossings.length){
      run(action,span,f=>time+f*span,['entryGap','levelGap','separate'].includes(action));
      continue;
    }
    // Split the path at observed conflict zones, easing to rest before
    // the first occupied sample. Re-arm only after 600 ms clear.
    let from=0;
    for(const item of [...crossings,null]){
      const to=item?item.stop/16:1;
      const part=span*(to-from);
      run(action,part,f=>time+span*inverse(lerp(from,to,smooth(f))));
      if(item){
        const hold=at,wait=item.last-item.first+.6;
        const start=hold-item.first;
        at+=wait;
        events.push({id:item.id,start,hold,clear:start+item.last,resume:at,end:Math.max(at,start+item.duration),
          lower:item.lower,load:item.load});
        if(Math.min(item.lower,item.load)<=0)row.issues.push('contact');
        row.wait+=wait;
        total.wait+=wait;
        point(time+span*inverse(to),0,0);
      }
      from=to;
    }
  }
  for(const r of [total,...rows])r.rms=r.weight?Math.sqrt(r.sum/r.weight):null;
  function sample(t){
    t=clamp(t,0,at);
    let lo=0,hi=timeline.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(timeline[mid].at<=t)lo=mid;else hi=mid;
    }
    const a=timeline[lo],b=timeline[hi],f=clamp((t-a.at)/Math.max(1e-12,b.at-a.at),0,1);
    const event=events.find(v=>v.start<=t&&t<v.end);
    const mix=key=>a[key]==null||b[key]==null?null:lerp(a[key],b[key],f);
    const waiting=!!event&&event.hold<=t&&t<event.resume;
    return {time:waiting?a.time:lerp(a.time,b.time,f),key:a.key,error:mix('error'),angle:mix('angle'),event,waiting};
  }
  return {duration:at,chapters:schedule,rows,total,events,sample};
}
