// Read a stored sector at its own sample time. Zeros denote no return, not contact.
export function recordedScan({info,sector},time){
  if(!sector.samples)return null;
  const sample=Math.min(sector.samples-1,Math.max(0,Math.floor((time*10+1e-8)/info.scan)));
  const points=[];
  for(let k=0;k<info.sectors;k++){
    const index=2*k*sector.samples+sample;
    const d=sector.data[index]*.025;
    if(d)points.push([(k+sector.data[index+sector.samples]/255)*2*Math.PI/info.sectors,d]);
  }
  return {time:sample*info.scan/10,points,count:info.sectors};
}

// Diagnostic horizontal slice through the replay's boxes. It is never used
// to fill missing recorded sectors or as an input to motion.
import {Vector3,Quaternion} from './three.module.min.js';
export function bearing(q){
  return Math.atan2(2*(q.w*q.z+q.x*q.y),1-2*(q.y*q.y+q.z*q.z));
}
export function virtualScanner(shapes,bodies,carrier){
  const ignore=new Set(['mark','limit','pod','frame','pad','goods','tyre']);
  const boxes=shapes.filter(([,tag,kind])=>kind==='box'&&!ignore.has(tag))
    .map(([id,,,size,pos,turn])=>({
      body:bodies[id],half:new Vector3(...size),offset:new Vector3(...pos),
      rotation:new Quaternion(turn[1],turn[2],turn[3],turn[0]),radius:Math.hypot(...size)
    }));
  const local=new Vector3(),inverse=new Quaternion(),direction=new Vector3();
  const rays=Array.from({length:120},(_,i)=>i*Math.PI/60);
  return function scan(time){
    const heading=bearing(carrier.rotation),origin=carrier.position;
    const distances=rays.map(()=>Infinity);
    const axes=rays.map(a=>new Vector3(Math.cos(heading+a),Math.sin(heading+a),0));
    for(const {body,half,offset,rotation,radius} of boxes){
      local.copy(offset).applyQuaternion(body.rotation).add(body.position).sub(origin);
      local.z-=.108;
      if(Math.abs(local.z)>radius||local.lengthSq()>(6+radius)**2)continue;
      inverse.copy(body.rotation).multiply(rotation).invert();
      local.negate().applyQuaternion(inverse);
      if(Math.abs(local.z)>half.z+.001&&Math.abs(inverse.x)+Math.abs(inverse.y)<1e-7)continue;
      for(let i=0;i<axes.length;i++){
        direction.copy(axes[i]).applyQuaternion(inverse);
        let near=0,far=Math.min(6,distances[i]);
        for(const k of ['x','y','z']){
          if(Math.abs(direction[k])<1e-8){
            if(Math.abs(local[k])>half[k]){far=-1;break}
          }else{
            const a=(-half[k]-local[k])/direction[k],b=(half[k]-local[k])/direction[k];
            near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
            if(near>far)break;
          }
        }
        if(near>0&&near<=far)distances[i]=near;
      }
    }
    return {time,count:rays.length,points:rays.flatMap((a,i)=>Number.isFinite(distances[i])?[[a,distances[i]]]:[])};
  };
}
