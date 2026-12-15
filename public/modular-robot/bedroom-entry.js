import {Quaternion,Vector3} from './three.module.min.js';

const stride=108;
const wheelAxis=new Vector3(0,1,0);
const radius=.05; // v1.2.5 drive tyre
const wheel=i=>i>2&&i<14&&i%3!==2;
// Body 1 is the frame. Pods 2, 5, 8 and 11 own their two following
// wheels, 14 is the pivot and 15 is the load (export_v125.py).
const parentOf=i=>i===15?14:wheel(i)?i-(i%3+1):1;
const clamp=t=>Math.max(0,Math.min(1,t));

// The outbound trial supplies spatial constraints, not a clock. Express pods
// in the carrier frame, wheels in their own pod frame and the bed at its pivot.
// This makes turns follow circular arcs instead of pulling the rig apart.
function keyPose(data,offset,index) {
  const pose=[null];
  for(let i=1;i<=15;i++) {
    const j=index*stride+3+7*(i-1);
    const p=new Vector3().fromArray(data,j).add(offset);
    const q=new Quaternion(data[j+4],data[j+5],data[j+6],data[j+3]).normalize();
    pose.push({p,q});
  }
  for(let i=15;i>1;i--) {
    const parent=pose[parentOf(i)],inv=parent.q.clone().invert();
    pose[i].p.sub(parent.p).applyQuaternion(inv);
    pose[i].q.premultiply(inv);
  }
  return pose;
}

// Accelerate from rest, coast at a limited speed, then brake before each
// steering or lift operation. Times are illustrative playback seconds.
function coast(t,ramp=.22) {
  const u=clamp(t);
  if (u<ramp) return u*u/(2*ramp*(1-ramp));
  if (u>1-ramp) return 1-(1-u)**2/(2*ramp*(1-ramp));
  return (u-ramp/2)/(1-ramp);
}

function worldPoseOf15(pose) {
  const w14p=pose[1].p.clone().add(pose[14].p.clone().applyQuaternion(pose[1].q));
  const w14q=pose[1].q.clone().multiply(pose[14].q);
  const w15p=w14p.clone().add(pose[15].p.clone().applyQuaternion(w14q));
  const w15q=w14q.clone().multiply(pose[15].q);
  return {p:w15p,q:w15q};
}

function makeReleasePose(rest,restWorld15,dir,distM,cradleDropM) {
  const out=[null];
  for(let i=1;i<=15;i++) out.push({p:rest[i].p.clone(),q:rest[i].q.clone()});
  out[1].p.x+=dir.x*distM;
  out[1].p.y+=dir.y*distM;
  out[14].p.z-=cradleDropM;
  const w14p=out[1].p.clone().add(out[14].p.clone().applyQuaternion(out[1].q));
  const w14q=out[1].q.clone().multiply(out[14].q);
  const inv14=w14q.clone().invert();
  out[15].p.copy(restWorld15.p).sub(w14p).applyQuaternion(inv14);
  out[15].q.copy(inv14).multiply(restWorld15.q);
  return out;
}

export function planBedroomEntry(record,frames) {
  const data=new Float32Array(frames),offset=new Vector3(...record.offset);
  const start=keyPose(data,offset,record.info.frames-1);
  const blocked=!record.info.passed||!!record.info.obstruction;
  const chapters=[{action:'arrival',time:0}];
  const legs=[];
  let duration=0,from=start;
  function leg(to,seconds,progress=coast,pinBed=null) {
    legs.push({from,to,seconds,time:duration,progress,pinBed});
    duration+=seconds;
    from=to;
  }
  const chapter=action=>chapters.push({action,time:duration});

  const stages=new Map();
  for(let i=0;i<data.length;i+=stride) {
    const stage=data[i+1];
    if(!stages.has(stage))stages.set(stage,{first:i/stride});
    stages.get(stage).last=i/stride;
  }
  const pose=(stage,end='first')=>keyPose(data,offset,stages.get(stage)[end]);
  const travel=(target,speed)=>leg(target,.5+from[1].p.distanceTo(target[1].p)/speed);

  const rest=pose(0);
  const restWorld15=worldPoseOf15(rest);
  const doorXY=record.info.door;
  const openDir=new Vector3(
    doorXY?(offset.x+doorXY[0]-rest[1].p.x):1,
    doorXY?(offset.y+doorXY[1]-rest[1].p.y):0,
    0
  );
  if(openDir.lengthSq()<1e-6) openDir.set(1,0,0);
  else openDir.normalize();

  const disengaged=makeReleasePose(rest,restWorld15,openDir,0,0.03);
  const rolledAway=makeReleasePose(rest,restWorld15,openDir,0.92,0.03);

  if(blocked) {
    // An obstructed doorway holds briefly at the permitted stop pose before
    // demonstrating local levelling, soft floor set-down, and carrier undocking.
    leg(start,1.8);
    chapter('roomLevel');
    leg(pose(1,'last'),.45);
    leg(pose(1),2.6,t=>coast(t,.35));
    chapter('roomSettle');
    const drop=from[14].p.z-rest[14].p.z;
    const split=clamp(1-.035/Math.max(.05,drop));
    leg(rest,3.2,t=>t<.73?split*coast(t/.73):split+(1-split)*coast((t-.73)/.27));
    chapter('roomRelease');
    leg(disengaged,.8,coast,restWorld15);
    leg(rolledAway,2.4,coast,restWorld15);
    leg(rolledAway,.4,coast,restWorld15);
  } else {
    // Upright across the door, stop with the entire load in the room, then
    // swivel the four pods before each lateral or longitudinal adjustment.
    travel(pose(6),.51);
    leg(from,.35);
    chapter('roomAlign');
    for(const stage of [4,3]) {
      leg(pose(stage,'last'),.64);
      travel(pose(stage),.45);
    }
    if(stages.has(2)) {
      chapter('roomTurn');
      leg(pose(2,'last'),.64);
      leg(pose(2),3.35);
    }
    chapter('roomLevel');
    leg(pose(1,'last'),.6);
    leg(pose(1),4,t=>coast(t,.35));
    chapter('roomSettle');
    // Slow to a crawl for the final 35 mm of lowering, then hold and release.
    const drop=from[14].p.z-rest[14].p.z;
    const split=clamp(1-.035/Math.max(.05,drop));
    leg(rest,4.5,t=>t<.73?split*coast(t/.73):split+(1-split)*coast((t-.73)/.27));
    chapter('roomRelease');
    leg(disengaged,.8,coast,restWorld15);
    leg(rolledAway,2.4,coast,restWorld15);
    leg(rolledAway,.4,coast,restWorld15);
  }

  const axle=new Quaternion();
  function apply(bodies,{from,to},u) {
    for(let i=1;i<=15;i++) {
      const body=bodies[i];
      body.position.copy(from[i].p).lerp(to[i].p,u);
      if(!wheel(i))body.quaternion.copy(from[i].q).slerp(to[i].q,u);
      if(i>1) {
        const parent=bodies[parentOf(i)];
        body.position.applyQuaternion(parent.quaternion).add(parent.position);
        if(!wheel(i))body.quaternion.premultiply(parent.quaternion);
      }
    }
  }
  // Integrate signed wheel travel, including the differential motion while
  // swivelling. Cache per-leg angles so a seek has no playback history.
  const scratch=Array.from({length:16},()=>({position:new Vector3(),quaternion:new Quaternion()}));
  const heading=new Vector3(),step=new Vector3();
  const spin=new Float64Array(16);
  for(const leg of legs) {
    leg.before=spin.slice();
    apply(scratch,leg,0);
    const prev=scratch.map(body=>body.position.clone());
    for(let k=1;k<=32;k++) {
      apply(scratch,leg,k/32);
      for(let i=3;i<14;i++)if(wheel(i)) {
        heading.set(1,0,0).applyQuaternion(scratch[parentOf(i)].quaternion);
        step.subVectors(scratch[i].position,prev[i]);
        spin[i]+=step.dot(heading)/radius;
        prev[i].copy(scratch[i].position);
      }
    }
    leg.after=spin.slice();
  }
  function sample(bodies,t) {
    const leg=legs.find(s=>t<s.time+s.seconds)??legs.at(-1);
    const u=leg.progress(clamp((t-leg.time)/leg.seconds));
    apply(bodies,leg,u);
    if(leg.pinBed) {
      bodies[15].position.copy(leg.pinBed.p);
      bodies[15].quaternion.copy(leg.pinBed.q);
    }
    for(let i=3;i<14;i++)if(wheel(i)) {
      const angle=leg.before[i]+(leg.after[i]-leg.before[i])*u;
      const pod=bodies[parentOf(i)];
      bodies[i].quaternion.copy(pod.quaternion).multiply(axle.setFromAxisAngle(wheelAxis,angle)).multiply(start[i].q);
    }
  }
  return {blocked,duration,chapters,sample};
}
