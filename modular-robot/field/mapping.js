// This module is deliberately independent of world geometry and the physics state.
// It accepts only calibrated robot-relative ranges, RGB-D pixels and estimated pose.
import {PI,offset,norm} from './geom.js';
import {W,H,BEAMS,FOCAL,RANGE,mounts,colors,paint} from './sensors.js';
const cell=.035, side=8, bin=cell*side;
const key=(x,y)=>x*8192+y;
export class Evidence{
  constructor(cargo){
    this.frame=cargo.frame;this.mounts=mounts(cargo.frame);
    this.points=new Map();this.free=new Map();this.bins=new Map();
    this.cycles=0;this.humans=[];this.hold=0;
  }
  mark(x,y,source,dynamic=false){
    const ix=Math.round(x/cell),iy=Math.round(y/cell),id=key(ix,iy);
    const prior=this.points.get(id);
    if(prior){
      prior.clock=this.cycles;prior.mask|=source;
      prior.dynamic=dynamic||prior.dynamic;
      return;
    }
    this.points.set(id,{x,y,mask:source,clock:this.cycles,dynamic});
  }
  observe(packet,pose){
    this.cycles++;
    const feedback={ranges:0,pixels:0,steps:0,people:0,changes:0,near:Infinity};
    const humans=[],before=this.points.size;
    const [l,w,h]=this.frame;
    const placed=this.mounts;
    for(let j=0;j<packet.lasers.length;j++){
      const beam=packet.lasers[j],mount=placed.lasers[j];
      const [ox,oy,yaw]=offset(pose,...mount);
      for(let i=0;i<BEAMS;i++){
        const az=yaw+((i+.5)/BEAMS-.5)*PI;
        const c=Math.cos(az),s=Math.sin(az);
        let clear=RANGE;
        for(let level=0;level<2;level++){
          const d=beam[i+BEAMS*level]*.001;
          if(!d)continue;
          this.mark(ox+c*d,oy+s*d,1);
          feedback.ranges++;clear=Math.min(clear,d);
        }
        // Evidence of free space comes only from unobstructed beams.
        if(i%3===0)for(let d=.03;d<clear-.06;d+=.045){
          const x=ox+c*d,y=oy+s*d;
          const id=key(Math.round(x/cell),Math.round(y/cell));
          const p=this.points.get(id);
          if(p&&p.clock<this.cycles-2&&(p.mask===1||p.dynamic))this.points.delete(id);
          this.free.set(key(Math.round(x*5),Math.round(y*5)),this.cycles);
        }
      }
    }
    for(let j=0;j<packet.frames.length;j++){
      const {depth,rgb}=packet.frames[j],mount=placed.cameras[j];
      const [ox,oy,yaw]=offset(pose,...mount),z=mount[3],c=Math.cos(yaw),s=Math.sin(yaw);
      for(let col=0;col<W;col++){
        const lateral=(W/2-.5-col)/FOCAL;
        let closest=Infinity,label=0;
        for(let row=0;row<H;row++){
          const i=row*W+col,d=depth[i]*.001;
          if(d<=0)continue;
          const height=z+(H/2-.5-row)/FOCAL*d;
          if(height<.01||height>h+.007)continue;
          // Optical material swatches of this fixture. No simulator object IDs.
          const red=rgb[3*i],green=rgb[3*i+1];
          if(red===colors[paint.floor][0]&&green===colors[paint.floor][1])continue;
          if(red===colors[paint.person][0]&&green===colors[paint.person][1]){
            if(row%6===0)humans.push([ox+d*(c-s*lateral),oy+d*(s+c*lateral)]);
            feedback.people++;
          }
          if(red===colors[paint.step][0]&&green===colors[paint.step][1])feedback.steps++;
          feedback.pixels++;
          if(d<closest){closest=d;label=red}
        }
        if(Number.isFinite(closest)){
          const x=ox+closest*(c-s*lateral),y=oy+closest*(s+c*lateral);
          const dynamic=[6,214,182,193,242,111,95].includes(label);
          this.mark(x,y,2,dynamic);
        }
      }
    }
    if(humans.length){this.humans=humans;this.hold=this.cycles+5}
    if(this.cycles>this.hold)this.humans=[];
    this.bins.clear();
    const ca=Math.cos(pose[2]),sa=Math.sin(pose[2]);
    const heads=placed.lasers.map(m=>offset(pose,...m));
    const cleared=p=>{
      for(let i=0;i<heads.length;i++){
        const [x,y,a]=heads[i],dx=p.x-x,dy=p.y-y;
        const r=Math.hypot(dx,dy);
        if(r>RANGE-.1)continue;
        const k=Math.floor((norm(Math.atan2(dy,dx)-a)/PI+.5)*BEAMS);
        if(k<1||k>=BEAMS-1)continue;
        const beams=packet.lasers[i];
        let free=true;
        for(let j=k-1;j<=k+1;j++){
          if((beams[j]||6000)<r*1000+65||(beams[j+BEAMS]||6000)<r*1000+65){free=false;break}
        }
        if(free)return true;
      }
      return false;
    };
    for(const [id,p] of this.points){
      const x=p.x-pose[0],y=p.y-pose[1];
      const clearance=Math.max(Math.abs(ca*x+sa*y)-l/2,Math.abs(-sa*x+ca*y)-w/2);
      const age=this.cycles-p.clock;
      if((p.dynamic&&age>5)||(age>3&&p.mask===1&&cleared(p))||clearance<-.023){
        this.points.delete(id);continue;
      }
      feedback.near=Math.min(feedback.near,clearance);
      const k=key(Math.floor(p.x/bin),Math.floor(p.y/bin));
      let bucket=this.bins.get(k);
      if(!bucket)this.bins.set(k,bucket=[]);
      bucket.push(p.x,p.y);
    }
    feedback.changes=this.points.size-before;
    this.stats=feedback;
    return feedback;
  }
  known(x,y){return this.free.has(key(Math.round(x*5),Math.round(y*5)))}
  // Exact rectangle vs measured returns, including cargo length during yaw.
  blocked(x,y,a,pad=0,humans=true){
    const c=Math.cos(a),s=Math.sin(a),l=this.frame[0]/2+pad,w=this.frame[1]/2+pad;
    const u=Math.abs(c)*l+Math.abs(s)*w,v=Math.abs(s)*l+Math.abs(c)*w;
    const left=Math.floor((x-u)/bin),right=Math.floor((x+u)/bin);
    const low=Math.floor((y-v)/bin),high=Math.floor((y+v)/bin);
    for(let i=left;i<=right;i++)for(let j=low;j<=high;j++){
      const pts=this.bins.get(key(i,j));if(!pts)continue;
      for(let k=0;k<pts.length;k+=2){
        const dx=pts[k]-x,dy=pts[k+1]-y;
        if(Math.abs(dx*c+dy*s)<l&&Math.abs(dy*c-dx*s)<w)return true;
      }
    }
    if(humans)for(const p of this.humans){
      const dx=p[0]-x,dy=p[1]-y;
      if(Math.abs(dx*c+dy*s)<l+.32&&Math.abs(dy*c-dx*s)<w+.32)return true;
    }
    return false;
  }
  // Occupancy from a previous view must not trap the planner at a distant
  // threshold. Never forget an unseen obstacle simply because time has passed.
  ageOfBlock([x,y,a],pad){
    const c=Math.cos(a),s=Math.sin(a),l=this.frame[0]/2+pad,w=this.frame[1]/2+pad;
    let age=Infinity;
    for(const p of this.points.values()){
      const dx=p.x-x,dy=p.y-y;
      if(Math.abs(dx*c+dy*s)<l&&Math.abs(dy*c-dx*s)<w)age=Math.min(age,this.cycles-p.clock);
    }
    return age;
  }
  plotting(){
    const a=new Float32Array(this.points.size*3);let k=0;
    for(const p of this.points.values()){a[k++]=p.x;a[k++]=p.y;a[k++]=p.mask}
    return a;
  }
}
