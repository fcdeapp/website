import * as T from './three.module.min.js';

const step = .04;
const margin = .006;
const movingFields = ['x','y','z','slideZ','reach','gripOpen','wheelAngle','scanAngle'];

function between(a,b,f){
  const next={...b};
  for(const key of movingFields)next[key]=T.MathUtils.lerp(a[key],b[key],f);
  next.yaw=a.yaw+Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))*f;
  return next;
}

function intersects(a,b){
  return a.min.x<b.max.x+margin&&a.max.x>b.min.x-margin&&
    a.min.y<b.max.y+margin&&a.max.y>b.min.y-margin&&
    a.min.z<b.max.z+margin&&a.max.z>b.min.z-margin;
}

// Geometry follows the displayed H1, including its fingers and mast.
// Bounds are conservative in the solid's own axes for the rolled bed.
export function helperObstruction(helper){
  const meshes=[];
  helper.root.traverse(o=>{
    if(!o.isMesh)return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    meshes.push(o);
  });
  const bounds=new T.Box3(), transform=new T.Matrix4();
  return (pose,scene)=>{
    if(!pose.visible)return null;
    helper.setPose(pose);
    helper.root.updateMatrixWorld(true);
    for(const mesh of meshes){
      const local=mesh.geometry.boundingBox;
      bounds.copy(local).applyMatrix4(mesh.matrixWorld);
      for(const solid of scene.solids){
        if(intersects(bounds,solid))return solid.reason;
      }
      for(const solid of scene.oriented){
        transform.multiplyMatrices(solid.inverse,mesh.matrixWorld);
        bounds.copy(local).applyMatrix4(transform);
        if(intersects(bounds,solid))return solid.reason;
      }
    }
    return null;
  };
}

// Playback and scrubbing use the same checkpoints. On a rejected move H1
// stays at its last clear pose while that pose remains available.
export function helperTrack(sample,blocked){
  const segments=new Map();
  function advance(previous,frame){
    const desired=frame.pose;
    if(!desired.visible)return {pose:desired,reason:desired.reason??null,held:null};
    const held=previous?.held;
    if(!held){
      const reason=blocked(desired,frame);
      return {pose:{...desired,visible:!reason},reason:reason??desired.reason??null,held:reason?null:desired};
    }
    const distance=Math.hypot(desired.x-held.x,desired.y-held.y,desired.z-held.z);
    const angle=Math.abs(Math.atan2(Math.sin(desired.yaw-held.yaw),Math.cos(desired.yaw-held.yaw)));
    const f=Math.min(1,.043/Math.max(.043,distance),.145/Math.max(.145,angle));
    const mid=between(held,desired,f/2),end=between(held,desired,f);
    const reason=blocked(mid,frame)??blocked(end,frame);
    if(!reason)return {pose:end,reason:desired.reason??null,held:end};
    const keep=!blocked(held,frame);
    return {pose:{...held,visible:keep},reason,held};
  }
  return (key,start,time)=>{
    let rows=segments.get(key);
    if(!rows){rows=[];segments.set(key,rows);}
    const count=Math.max(0,Math.floor((time-start)/step+1e-8));
    for(let i=rows.length;i<=count;i++)rows.push(advance(rows.at(-1),sample(start+i*step)));
    const row=rows[count];
    if(Math.abs(time-start-count*step)<1e-7||!row.pose.visible)return row;
    const reason=blocked(row.pose,sample(time));
    return reason?{...row,pose:{...row.pose,visible:false},reason}:row;
  };
}
