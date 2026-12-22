// Rigid transforms for a single logged model. No planning or interpolation
// of commands. MuJoCo's quaternion order is (w,x,y,z).
import {Vector3,Quaternion} from "./three.module.min.js";
export function q4([w,x,y,z]){
  return new Quaternion(x,y,z,w).normalize();
}
export function bindRig(info,stream){
  if(!(stream instanceof Float32Array)||info.count*info.stride!==stream.length||
      info.stepMs!==100||info.credited!==0||info.body[0][0]!==0)
    throw Error("Invalid recording");
  const bodies=info.body.map(([parent,p,q,joints],k)=>{
    if(k&&parent>=k)throw Error("Body order");
    return {parent,position:new Vector3(),rotation:new Quaternion(),center:new Vector3(...p),basis:q4(q),
      joints:joints.map(([kind,offset,init,at,axis])=>({kind,offset,init,anchor:new Vector3(...at),axis:new Vector3(...axis)}))};
  });
  const spin=new Quaternion(),v=new Vector3();
  const set=tick=>{
    if(!Number.isInteger(tick)||tick<0||tick>=info.count)throw Error("Invalid tick");
    const n=tick*info.stride;
    for(let k=1;k<bodies.length;k++){
      const {parent,position,rotation,center,basis,joints}=bodies[k];
      const {position:p,rotation:q}=bodies[parent];
      position.copy(center).applyQuaternion(q).add(p);
      rotation.copy(q).multiply(basis);
      for(const {kind,offset,init,axis,anchor} of joints){
        const j=offset+n;
        if(kind==="free"){
          position.fromArray(stream,j);
          rotation.set(stream[j+4],stream[j+5],stream[j+6],stream[j+3]).normalize();
        }else if(kind==="slide"){
          position.addScaledVector(v.copy(axis).applyQuaternion(rotation),stream[j]-init);
        }else if(kind==="hinge"){
          position.add(v.copy(anchor).applyQuaternion(rotation));
          rotation.multiply(spin.setFromAxisAngle(axis,stream[j]-init));
          position.sub(v.copy(anchor).applyQuaternion(rotation));
        }else throw Error("Unexpected joint type");
      }
    }
    return bodies;
  };
  return {bodies,set};
}

// Compare all 58 model transforms at phase boundaries, diagnostic events and
// evenly spaced checks with independent MuJoCo mj_kinematics references.
export function verifyRig(info,stream){
  let peakM=0,peakRad=0,n=0;
  const rig=bindRig(info,stream);
  for(const [tick,rows] of info.reference){
    rig.set(tick);
    if(rows.length!==rig.bodies.length)throw Error("Incomplete reference");
    for(const [k,[x,y,z,w,i,j,l]] of rows.entries()){
      const {position,rotation}=rig.bodies[k];
      peakM=Math.max(peakM,position.distanceTo(new Vector3(x,y,z)));
      peakRad=Math.max(peakRad,rotation.angleTo(new Quaternion(i,j,l,w).normalize()));
      n++;
    }
  }
  if(!(n>=2000&&peakM<.00002&&peakRad<.002))throw Error("Kinematics mismatch "+[peakM,peakRad,n]);
  return {n,peakM,peakRad};
}

// A ray is selected from the recorded sector, never from the scene mesh.
// Omit frozen sensor packets entirely. They were not seen at the current pose.
export function measuredRay(info,f,i){
  if(f.stale||!f.cm[i]||f.ray[i]<0)return null;
  const [x,y,z,theta,dtheta,n]=info.optics[+f.truck][Math.floor(i/16)];
  if(f.ray[i]>=n)throw Error("Invalid beam");
  const a=theta+dtheta*(n*(i%16)+f.ray[i]),d=f.cm[i]/100;
  return [x,y,z,x+Math.cos(a)*d,y+Math.sin(a)*d,z];
}

export function envelope(actor,t){
  return actor.boundsMM[Math.min(actor.boundsMM.length-1,Math.max(0,t-actor.first))];
}
