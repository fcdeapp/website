import * as T from './three.module.min.js';

const step = .04;
const margin = .006;
const movingFields = ['x','y','z','slideZ','reach','gripOpen','wheelAngle','scanAngle'];

function between(a,b,f){
  const next={...b};
  for(const key of movingFields)next[key]=T.MathUtils.lerp(a[key],b[key],f);
  next.yaw=a.yaw+Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw))*f;
  if(a.targetBlend!=null||b.targetBlend!=null){
    next.targetBlend=T.MathUtils.lerp(a.targetBlend??0,b.targetBlend??0,f);
  }
  if(a.target&&b.target){
    next.target={
      x:T.MathUtils.lerp(a.target.x,b.target.x,f),
      y:T.MathUtils.lerp(a.target.y,b.target.y,f),
      z:T.MathUtils.lerp(a.target.z,b.target.z,f),
    };
  }else if(a.target||b.target){
    next.target=b.target??a.target;
  }
  return next;
}

function intersects(a,b){
  return a.min.x<b.max.x+margin&&a.max.x>b.min.x-margin&&
    a.min.y<b.max.y+margin&&a.max.y>b.min.y-margin&&
    a.min.z<b.max.z+margin&&a.max.z>b.min.z-margin;
}

function isArmChainMesh(obj){
  for(let cur=obj;cur;cur=cur.parent){
    if(cur.name==='h1_shoulder')return true;
  }
  return false;
}

// Geometry follows the displayed H1, including its fingers and mast.
// Bounds are conservative in the solid's own axes for the rolled bed.
export function helperObstruction(helper){
  const meshes=[];
  helper.root.traverse(o=>{
    if(!o.isMesh||o.userData.tool)return;
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
    meshes.push({mesh:o,isArm:isArmChainMesh(o)});
  });
  const bounds=new T.Box3(), transform=new T.Matrix4();
  return (pose,scene)=>{
    if(!pose.visible)return null;
    helper.setPose(pose);
    helper.root.updateMatrixWorld(true);
    for(const {mesh,isArm} of meshes){
      const local=mesh.geometry.boundingBox;
      bounds.copy(local).applyMatrix4(mesh.matrixWorld);
      for(const solid of scene.solids){
        if(intersects(bounds,solid))return solid.reason;
      }
      for(const solid of scene.oriented){
        if(pose.rigging&&isArm&&solid.reason==='bed')continue;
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
    const position=Math.max(0,(time-start)/step);
    const count=Math.floor(position+1e-8);
    for(let i=rows.length;i<=count;i++)rows.push(advance(rows.at(-1),sample(start+i*step)));
    const row=rows[count];
    const fraction=T.MathUtils.clamp(position-count,0,1);
    if(fraction<1e-7||!row.pose.visible)return row;
    const next=rows[count+1]??advance(row,sample(start+(count+1)*step));
    rows[count+1]=next;
    const frame=sample(time);
    const pose=next.pose.visible?between(row.pose,next.pose,fraction):row.pose;
    const reason=blocked(pose,frame);
    if(reason){
      const held=blocked(row.pose,frame);
      return {...row,pose:held?{...row.pose,visible:false}:row.pose,reason};
    }
    return {
      pose,
      reason:fraction>=1-1e-7?next.reason:row.reason,
      held:next.held,
    };
  };
}
