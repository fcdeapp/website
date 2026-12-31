// Weighted lattice search over position and frame orientation. Rasterised space
// is never imported. Candidate edges are accepted against the fused observations.
import {PI,norm,dist} from './geom.js';
class Queue{
  heap=[];
  push(value){
    const h=this.heap;let i=h.length;
    while(i>0){
      const k=(i-1)>>1;if(h[k].score<=value.score)break;
      h[i]=h[k];i=k;
    }
    h[i]=value;
  }
  pop(){
    const h=this.heap,first=h[0],last=h.pop();
    if(!h.length)return first;
    let i=0;
    for(;;){
      let k=i*2+1;if(k>=h.length)break;
      if(k+1<h.length&&h[k+1].score<h[k].score)k++;
      if(h[k].score>=last.score)break;
      h[i]=h[k];i=k;
    }
    h[i]=last;return first;
  }
}
export const fold=a=>a-Math.round(a/PI)*PI;
// The rectangular carrier can traverse an aisle backwards. At delivery its
// front matters, so the final lattice has 24 directed headings rather than 12 axes.
export const reach=(a,b,r,turn=fold)=>dist(a,b)+Math.abs(turn(a[2]-b[2]))*r;
export function sweep(map,p,q,pad,r,delta=.037){
  const turn=map.directed?norm:fold,da=turn(q[2]-p[2]);
  const n=Math.max(1,Math.ceil(reach(p,q,r,turn)/delta));
  for(let i=1;i<=n;i++){
    const t=i/n;
    if(map.blocked(p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+da*t,pad))return false;
  }
  return true;
}
const moves=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1],[0,0,1],[0,0,-1]];
export function search(map,start,goal,{pad=.049,grid=.10,budget=8200,penalties=[]}={}){
  const [l,w]=map.frame;
  const turn=map.directed?norm:fold,period=map.directed?24:12;
  const r=Math.hypot(l,w)/2,queue=new Queue(),seen=new Map();
  const angle=PI/12,base=goal[2]===null?0:goal[2];
  const finish=p=>[goal[0],goal[1],goal[2]??p[2]];
  const hit=finish(start);
  if(sweep(map,start,hit,pad,r))return {path:[hit],expanded:0};
  if(goal[2]!=null&&map.blocked(...goal,pad))return {path:[],expanded:0};
  const cost=(x,y,a)=>Math.hypot(x-goal[0],y-goal[1])+(goal[2]==null?0:Math.abs(turn(a-base))*r*.65);
  const id=(i,j,t)=>(i*4096+j)*32+((t%period)+period)%period;
  const seed={i:0,j:0,t:0,p:start,g:0,score:0,parent:null};
  const i0=Math.round((start[0]-goal[0])/grid),j0=Math.round((start[1]-goal[1])/grid);
  const t0=Math.round(turn(start[2]-base)/angle);
  for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++)for(let t=t0-1;t<=t0+1;t++){
    const p=[goal[0]+i*grid,goal[1]+j*grid,base+t*angle];
    const g=reach(start,p,r,turn),hash=id(i,j,t);
    if(!sweep(map,start,p,pad,r))continue;
    seen.set(hash,g);queue.push({p,i,j,t,g,hash,parent:seed,score:g+1.38*cost(...p)});
  }
  let expanded=0;
  while(queue.heap.length&&expanded<budget){
    const n=queue.pop();
    if(seen.get(n.hash)<n.g)continue;
    expanded++;
    if(n.i===0&&n.j===0&&(goal[2]===null||n.t%period===0)){
      const list=[];
      for(let s=n;s.parent;s=s.parent)list.unshift(s.p);
      const path=[];let p=start;
      for(let i=0;i<list.length;){
        let j=Math.min(i+50,list.length-1);
        while(j>i&&!sweep(map,p,list[j],pad,r))j--;
        p=list[j];path.push(p);i=j+1;
      }
      return {path,expanded};
    }
    for(const [di,dj,dt=0] of moves){
      const i=n.i+di,j=n.j+dj,t=n.t+dt;
      const x=goal[0]+i*grid,y=goal[1]+j*grid,a=base+t*angle;
      const hash=id(i,j,t),prev=seen.get(hash)??Infinity;
      let g=n.g+(dt?r*angle:di&&dj?grid*Math.SQRT2:grid);
      if(g>=prev-1e-8)continue;
      if(map.blocked(x,y,a,pad))continue;
      if(dt){
        if(map.blocked(x,y,a-dt*angle/2,pad+.004))continue;
      }else if(di&&dj&&map.blocked(x-di*grid/2,y-dj*grid/2,a,pad))continue;
      if(!map.known(x,y))g+=grid*.14;
      if(map.blocked(x,y,a,pad+.072))g+=grid*.18;
      for(const p of penalties)if(Math.abs(x-p[0])+Math.abs(y-p[1])<.7)g+=.08;
      if(g>=prev-1e-8)continue;
      seen.set(hash,g);
      queue.push({i,j,t,p:[x,y,a],g,hash,parent:n,score:g+1.38*cost(x,y,a)});
    }
  }
  return {path:[],expanded,timeout:expanded>=budget};
}
