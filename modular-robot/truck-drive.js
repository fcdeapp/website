import * as T from './three.module.min.js';
import {makeTrack} from './truck-v122.js';

// Both tracks are stored in travel order. A blocked origin has no outbound
// scene. The destination still uses the recorded limit, including a stop.
export function accessTrack(index,world,spec,truckId,departure) {
  const trial=index.trials.find(t=>t.approach==='inbound'&&t.truck===truckId);
  if(!trial)throw Error('Missing access trial');
  let poses;
  if(departure) {
    if(trial.status!=='clear')return null;
    const row=departure.index.sites[departure.site]?.[truckId];
    if(!row)throw Error('Missing departure path');
    poses=new Float32Array(departure.data,row.offset*20,row.count*5);
  } else {
    poses=new Float32Array(world,index.worldCount*80+trial.offset*20,trial.count*5);
  }
  return makeTrack(poses,spec,index.gate);
}

// Hub paths include the inside/outside difference in turns and the ramp
// gradient. Local -X is forward. Rolling about +Y therefore has a negative
// sign. Use absolute distances, so manual seeks cannot accumulate rotations.
const rad=Math.PI/180;
export function wheelPath(track,center,axle) {
  const [x,y,radius]=center;
  const n=Math.max(1,Math.ceil(track.length/.12));
  const angles=new Float64Array(n+1),steer=new Float64Array(n+1);
  const hub=new T.Vector3(),prev=new T.Vector3(),rotation=new T.Euler(0,0,0,'ZYX');
  for(let i=0;i<=n;i++) {
    const [u,v,z,yaw,pitch,bank=0]=track.sample(i/n);
    rotation.set(bank,pitch*rad,yaw*rad);
    hub.fromArray(center).applyEuler(rotation);
    hub.x+=u;hub.y+=v;hub.z+=z;
    if(i)angles[i]=angles[i-1]-hub.distanceTo(prev)/radius;
    prev.copy(hub);
    if(x<axle-.01&&track.length>0) {
      // Average curvature across a short span at straight/arc junctions.
      const a=Math.max(i-3,0),b=Math.min(i+3,n);
      const turn=(track.sample(b/n)[3]-track.sample(a/n)[3])*rad;
      const k=Math.atan2(Math.sin(turn),Math.cos(turn))*n/((b-a)*track.length);
      steer[i]=Math.atan2((axle-x)*k,1+y*k);
    }
  }
  return fraction=>{
    const t=n*T.MathUtils.clamp(fraction,0,1),i=Math.min(n-1,Math.floor(t));
    return [T.MathUtils.lerp(angles[i],angles[i+1],t-i),T.MathUtils.lerp(steer[i],steer[i+1],t-i)];
  };
}

export function truckDrive(truck,runs,wheels,axle) {
  const spin=new T.Matrix4(),pivot=new T.Matrix4(),out=new T.Matrix4();
  const meshes=new Set();
  const apply=wheels.map(({center,parts})=>{
    const [x,y,z]=center;
    const paths=runs.map(({track})=>track&&wheelPath(track,center,axle));
    const local=parts.map(([j,i])=>{
      const mesh=truck.children[j],m=new T.Matrix4();
      mesh.getMatrixAt(i,m);
      meshes.add(mesh);
      return {mesh,i,m:m.premultiply(new T.Matrix4().makeTranslation(-x,-y,-z))};
    });
    return (site,fraction)=>{
      const [roll,turn]=paths[site]?.(fraction)??[0,0];
      pivot.makeRotationZ(turn).multiply(spin.makeRotationY(roll)).setPosition(x,y,z);
      for(const {mesh,i,m} of local)mesh.setMatrixAt(i,out.multiplyMatrices(pivot,m));
    };
  });
  let lastSite,lastFraction;
  return pose=>{
    const site=Number(pose.inbound>0||pose.approach>0);
    const fraction=site?pose.approach:pose.departure;
    if(lastSite===site&&lastFraction===fraction)return;
    lastSite=site;lastFraction=fraction;
    for(const update of apply)update(site,fraction);
    for(const mesh of meshes)mesh.instanceMatrix.needsUpdate=true;
  };
}
