// Reader for one recorded v1.2.30 or v1.2.32-a simulation run. It unpacks joint coordinates, commands and
// readings. It has no planner and no physics.
import {Vector3,Quaternion} from './three.module.min.js';

const types={u1:Uint8Array,i2:Int16Array,u2:Uint16Array};
export const sha256=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),
  b=>b.toString(16).padStart(2,'0')).join('');
export async function unpack(bytes){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return decode(await new Response(stream).arrayBuffer());
}
export function decode(buffer){
  const length=new DataView(buffer).getUint32(0,true),start=4+length;
  const info=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)));
  if(!['1.2.30','1.2.32-a'].includes(info.version)||!(info.count>1))throw Error('Unknown record');
  const part={};
  for(const [name,type,shape,at] of info.blocks){
    const n=shape[0]*shape[1],Kind=types[type],raw=new Uint8Array(buffer,start+at,n*Kind.BYTES_PER_ELEMENT);
    const whole=new Uint8Array(raw.length);
    // Low bytes first, then high bytes.
    for(let b=0,k=0;b<Kind.BYTES_PER_ELEMENT;b++)for(let i=0;i<n;i++)whole[i*Kind.BYTES_PER_ELEMENT+b]=raw[k++];
    part[name]={rows:shape[0],columns:shape[1],data:new Kind(whole.buffer)};
  }
  const {motion,series,points,sector}=part,count=info.count;
  if(motion.columns!==count||motion.rows!==info.moving.length||series.rows!==info.series.length)throw Error('Incomplete record');
  const q=info.moving.map(([,scale,first],r)=>{
    const line=new Float32Array(count);
    for(let i=0,sum=first;i<count;i++){sum+=motion.data[r*count+i];line[i]=sum/scale}
    return line;
  });
  const readings={};
  info.series.forEach(([name,scale],r)=>{
    const line=new Float32Array(series.columns),sum=new Int16Array(1);
    for(let i=0;i<series.columns;i++){sum[0]+=series.data[r*series.columns+i];line[i]=sum[0]/scale}
    readings[name]=line;
  });
  const n=info.points,cloud={frame:new Uint32Array(n),xyz:new Float32Array(n*3)};
  for(let i=0,t=0;i<n;i++){
    t+=points.data[i];cloud.frame[i]=t;
    for(let k=0;k<3;k++)cloud.xyz[i*3+k]=(info.base[k]+points.data[(k+1)*n+i])*info.cell[k];
  }
  return {info,q,readings,cloud,sector:{samples:sector.columns,data:sector.data}};
}
const quaternion=([w,x,y,z])=>new Quaternion(x,y,z,w).normalize();
export function bindRig({info,q}){
  const lane=new Map(info.moving.map(([address],i)=>[address,q[i]])),fixed=info.fixed;
  const bodies=info.bodies.map(([parent,at,turn,joints],k)=>{
    if(k&&parent>=k)throw Error('Body order');
    return {parent,position:new Vector3(),rotation:new Quaternion(),center:new Vector3(...at),basis:quaternion(turn),
      joints:joints.map(([kind,address,init,anchor,axis])=>({kind,address,init,anchor:new Vector3(...anchor),axis:new Vector3(...axis)}))};
  });
  const v=new Vector3(),spin=new Quaternion(),later=new Quaternion();
  let i=0,f=0;
  // Between two stored samples (0.2 s) the drawing is interpolated. The samples are not changed.
  const value=address=>{const line=lane.get(address);return line?line[i]+(line[i+1]-line[i])*f:fixed[address]};
  const exact=(address,k)=>lane.get(address)?.[k]??fixed[address];
  function set(position){
    const p=Math.max(0,Math.min(info.count-1,position));
    i=Math.min(info.count-2,Math.floor(p));f=p-i;
    for(let k=1;k<bodies.length;k++){
      const b=bodies[k],up=bodies[b.parent];
      b.position.copy(b.center).applyQuaternion(up.rotation).add(up.position);
      b.rotation.copy(up.rotation).multiply(b.basis);
      for(const {kind,address:a,init,anchor,axis} of b.joints){
        if(kind==='free'){
          b.position.set(value(a),value(a+1),value(a+2));
          b.rotation.set(exact(a+4,i),exact(a+5,i),exact(a+6,i),exact(a+3,i)).normalize();
          if(f)b.rotation.slerp(later.set(exact(a+4,i+1),exact(a+5,i+1),exact(a+6,i+1),exact(a+3,i+1)).normalize(),f);
        }else if(kind==='slide')b.position.addScaledVector(v.copy(axis).applyQuaternion(b.rotation),value(a)-init);
        else{
          b.position.add(v.copy(anchor).applyQuaternion(b.rotation));
          b.rotation.multiply(spin.setFromAxisAngle(axis,value(a)-init));
          b.position.sub(v.copy(anchor).applyQuaternion(b.rotation));
        }
      }
    }
    return bodies;
  }
  return {bodies,set,value};
}
// The drawing has to agree with the positions MuJoCo computed for the same instants.
export function verifyRig(record){
  const rig=bindRig(record);let metres=0,radians=0,n=0;
  for(const [at,rows] of record.info.check){
    rig.set(at);
    rows.forEach(([x,y,z,w,i,j,k],b)=>{
      metres=Math.max(metres,rig.bodies[b].position.distanceTo(new Vector3(x,y,z)));
      radians=Math.max(radians,rig.bodies[b].rotation.angleTo(new Quaternion(i,j,k,w).normalize()));n++;
    });
  }
  if(!n||metres>.002||radians>.004)throw Error('Record does not match its model: '+[metres,radians]);
  return {n,metres,radians};
}
