// Optical simulator only. The navigator consumes range packets and RGB-D pixels,
// never these scene primitives. Ground-normal coordinates; positive Y is left.
import {PI,clamp,obstacleBox,offset,random} from './geom.js';
export const W=96,H=60,RANGE=6,FOCAL=W/2/Math.tan(55*PI/180),BEAMS=144;
export const paint={sky:0,floor:1,wall:2,detail:3,room:4,yard:5,lift:6,edge:7,van:8,bound:9,step:10,
  carton:11,barrier:12,person:13,column:14,low:15,furniture:16,door:17};
export const colors=[[219,232,242],[205,187,158],[208,213,212],[157,136,115],[236,227,208],
  [137,150,134],[135,163,174],[255,189,39],[160,174,183],[158,173,175],[239,144,33],
  [182,119,67],[214,81,38],[6,116,101],[193,116,63],[242,176,35],[111,74,51],[95,121,138]];
function prism(b){
  const [x,y,l,w,bottom,top,a,kind]=b,c=Math.cos(a),s=Math.sin(a);
  const ex=l*Math.abs(c)+w*Math.abs(s),ey=w*Math.abs(c)+l*Math.abs(s);
  return {x,y,c,s,l,w,bottom,top,color:paint[kind]??2,x0:x-ex,x1:x+ex,y0:y-ey,y1:y+ey};
}
function tree(nodes){
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const n of nodes){x0=Math.min(x0,n.x0);x1=Math.max(x1,n.x1);y0=Math.min(y0,n.y0);y1=Math.max(y1,n.y1)}
  if(nodes.length<=6)return {x0,x1,y0,y1,items:nodes};
  nodes.sort(x1-x0>y1-y0?(a,b)=>a.x-b.x:(a,b)=>a.y-b.y);
  const mid=nodes.length>>1;
  return {x0,x1,y0,y1,left:tree(nodes.slice(0,mid)),right:tree(nodes.slice(mid))};
}
// Intersect one image column with the vertical prisms. Return intervals along
// its optical axis, then depth-test every elevation independently (occlusion).
class Ray{
  cast(fixed,added,x,y,dx,dy,max){
    this.x=x;this.y=y;this.dx=dx;this.dy=dy;this.ix=1/(dx||1e-12);this.iy=1/(dy||1e-12);
    this.limit=max;this.low=this.high=max;
    this.visit(fixed);
    if(added)this.visit(added);
  }
  visit(node){
    const p=(node.x0-this.x)*this.ix,q=(node.x1-this.x)*this.ix;
    const r=(node.y0-this.y)*this.iy,s=(node.y1-this.y)*this.iy;
    if(Math.max(Math.min(p,q),Math.min(r,s),0)>Math.min(Math.max(p,q),Math.max(r,s),this.limit))return;
    if(!node.items){this.visit(node.left);this.visit(node.right);return}
    for(const o of node.items){
      const x=this.x-o.x,y=this.y-o.y;
      const a=x*o.c+y*o.s,b=y*o.c-x*o.s;
      const u=1/((this.dx*o.c+this.dy*o.s)||1e-12),v=1/((this.dy*o.c-this.dx*o.s)||1e-12);
      const x1=(-o.l-a)*u,x2=(o.l-a)*u,y1=(-o.w-b)*v,y2=(o.w-b)*v;
      const near=Math.max(.001,Math.min(x1,x2),Math.min(y1,y2));
      const far=Math.min(this.limit,Math.max(x1,x2),Math.max(y1,y2));
      if(near>far)continue;
      if(this.col<0){
        if(o.bottom<=.108&&o.top>=.108)this.low=Math.min(near,this.low);
        if(o.bottom<=this.top&&o.top>=this.top)this.high=Math.min(near,this.high);
        this.limit=Math.max(this.low,this.high);
      }else{
        const hi=o.top-this.z,lo=o.bottom-this.z;
        const start=Math.max(0,Math.ceil(H/2-.5-FOCAL*hi/(hi>0?near:far)));
        const end=Math.min(H-1,Math.floor(H/2-.5-FOCAL*lo/(lo>0?far:near)));
        for(let row=start;row<=end;row++){
          const j=row*W+this.col;
          if(near>=this.depth[j])continue;
          const slope=(H/2-.5-row)/FOCAL;
          const d=Math.max(near,slope<0?hi/slope:lo/slope);
          if(d<this.depth[j]&&d<=far){this.depth[j]=d;this.image[j]=o.color}
        }
      }
    }
  }
}
export function mounts(frame){
  const [l,w,h]=frame, z=Math.min(h-.07,.8);
  const cameras=[[l/2,0,0,z],[0,w/2,PI/2,z],[-l/2,0,PI,z],[0,-w/2,-PI/2,z]];
  const lasers=[[1,1],[-1,1],[-1,-1],[1,-1]].map(([x,y])=>[x*l/2,y*w/2,Math.atan2(y,x)]);
  return {cameras,lasers};
}
export class Rig{
  constructor(space,cargo,seed){
    this.fixed=tree(space.boxes.map(prism));this.cargo=cargo;
    this.heads=mounts(cargo.frame);this.ray=new Ray();this.rng=random(seed);
  }
  capture(pose,items,doors,clock,options={}){
    const moving=[...items.map(obstacleBox),...doors];
    const added=moving.length?tree(moving.map(prism)):null;
    const r=this.ray,frames=[],lasers=[],noise=(options.error??2)/1000;
    const measure=(x,max)=>x>=max?0:Math.round(clamp(x+(this.rng()-.5)*2*noise,.001,max)*1000);
    // The upper scanner moves with the raised deck. The low scanner and
    // camera bar use their fixed chassis mounts.
    r.col=-1;r.top=this.cargo.frame[2]-.015-(this.cargo.truck?0:.0195-(options.jack??.0195));
    if(!options.lidarOff)for(const [x,y,a] of this.heads.lasers){
      const [ox,oy,yaw]=offset(pose,x,y,a),range=new Uint16Array(BEAMS*2);
      for(let i=0;i<BEAMS;i++){
        const theta=yaw+((i+.5)/BEAMS-.5)*PI;
        r.cast(this.fixed,added,ox,oy,Math.cos(theta),Math.sin(theta),RANGE);
        range[i]=measure(r.low,RANGE);range[i+BEAMS]=measure(r.high,RANGE);
      }
      lasers.push(range);
    }
    if(!options.cameraOff)for(const [x,y,a,z] of this.heads.cameras){
      const [ox,oy,yaw]=offset(pose,x,y,a),c=Math.cos(yaw),s=Math.sin(yaw);
      const depth=new Uint16Array(W*H),rgb=new Uint8Array(W*H*3);
      r.z=z;r.depth=new Float32Array(W*H);r.image=new Uint8Array(W*H);
      for(let i=0;i<W;i++){
        const u=(W/2-i-.5)/FOCAL,range=RANGE/Math.sqrt(1+u*u);
        r.col=i;
        for(let j=0;j<H;j++){
          const t=(j+.5-H/2)/FOCAL;
          const floor=t>0?z/t:Infinity;
          r.depth[j*W+i]=Math.min(floor,range);
          r.image[j*W+i]=floor<range?paint.floor:paint.sky;
        }
        r.cast(this.fixed,added,ox,oy,c-s*u,s+c*u,range);
        for(let j=i;j<W*H;j+=W){
          const d=r.depth[j],color=colors[r.image[j]];
          depth[j]=r.image[j]===paint.sky?0:measure(d,range);
          rgb[j*3]=color[0];rgb[j*3+1]=color[1];rgb[j*3+2]=color[2];
        }
      }
      frames.push({depth,rgb});
    }
    return {frames,lasers,clock,upper:r.top};
  }
}
