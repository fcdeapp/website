import {clamp,PI,offset,dist,obstacleBox,doorway,overlap,obb,envelope} from './geom.js';
import {BEAMS,mounts} from './sensors.js';
function centre(s){
  if(s.pose)return s.pose.slice(0,2);
  if(s.space.upper)return (s.space.key==='fromHome'?s.start:s.end).slice(0,2);
  if(s.space.key==='road')return [5,0];
  return [s.space.door[0],s.space.door[1]];
}
function grid(ctx,s,chart,w,h){
  const {space,frame}=s,blind=s.mode==='observed',zoom=chart.zoom;
  const [x,y,u,v]=space.bounds;
  const line=(pts,color,width,dash=[])=>{
    if(pts?.length<2||!pts)return;
    ctx.strokeStyle=color;ctx.lineWidth=width/zoom;ctx.setLineDash(dash.map(q=>q/zoom));
    ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
    ctx.stroke();ctx.setLineDash([]);
  };
  function rect([cx,cy,l,d,lo,hi,a],fill,border,width=1){
    ctx.save();ctx.translate(cx,cy);ctx.rotate(a);
    ctx.fillStyle=fill;ctx.fillRect(-l,-d,2*l,2*d);
    if(border){ctx.lineWidth=width/zoom;ctx.strokeStyle=border;ctx.strokeRect(-l,-d,2*l,2*d)}
    ctx.restore();
  }
  ctx.fillStyle=blind?'#eff4f4':'#e6e9e7';ctx.fillRect(0,0,w,h);
  ctx.save();
  ctx.translate(w/2,h/2);ctx.scale(zoom,-zoom);ctx.translate(-chart.center[0],-chart.center[1]);
  if(!blind){
    ctx.fillStyle=space.upper?'#f6f2eb':space.key==='road'?'#e9edee':'#eeeae4';ctx.fillRect(x,y,u-x,v-y);
    if(space.rooms){ctx.fillStyle='#f8f8f5';for(const [a,b,c,d] of space.rooms)ctx.fillRect(a,b,c-a,d-b)}
  }
  const a=Math.floor(chart.center[0]-w/zoom/2),b=Math.floor(chart.center[1]-h/zoom/2);
  for(let i=a;i<=a+w/zoom+1;i++)line([[i,b],[i,b+h/zoom+2]],'#9aadaa42',.7);
  for(let j=b;j<=b+h/zoom+1;j++)line([[a,j],[a+w/zoom+2,j]],'#9aadaa42',.7);
  const footprint=(p,cargo,goal=false)=>{
    rect(envelope(p,cargo),goal?'#187d6617':'#086759',goal?'#147b69':'#034239',1.6);
    const [l,d]=cargo.frame;
    if(!goal)rect(obb(p[0],p[1],l*.7,d*.64,0,1,p[2]),'#b5d8c9');
    line([offset(p,l*.22,d*.19),offset(p,l*.39,0),offset(p,l*.22,-d*.19)],goal?'#178467':'#fff',2);
  };
  if(!blind){
    if(space.car){
      const [lx,ly]=offset(space.lift,space.car.toe+space.car.depth/2,0);
      rect(obb(lx,ly,space.car.depth,space.car.width,0,1,space.lift[2]),'#ccdcdd','#95afac');
    }
    if(!space.upper&&space.key!=='road'){
      rect(obb(-1.46,0,2.92,1.63,0,1), '#aab9b9');
      rect(obb(.785,0,1.54,1.42,0,1), '#b6c1bf','#9ba8a4');
    }
    const c={detail:'#a39b8a',step:'#d69038',lift:'#60797d',van:'#73817f',edge:'#cd9a4f',bound:'#aeb8b5'};
    for(const box of space.boxes){
      if(box[4]>=s.load.frame[2]||box[5]<.014)continue;
      // Avoid thousands of offscreen context state changes on a close-up.
      if(Math.abs(box[0]-chart.center[0])>w/zoom/2+box[2]+box[3]||
         Math.abs(box[1]-chart.center[1])>h/zoom/2+box[2]+box[3])continue;
      rect(box,c[box[7]]||'#5a6362');
    }
    for(const d of frame?.doors??doorway(space,space.key==='toHome'?1:0))rect(obstacleBox(d),'#657d83');
    for(const o of s.items){
      if(o.range)line([[o.x,o.y],offset([o.x,o.y,o.angle],o.range-(o.travel||0),0)],'#b06036',1.3,[5,3]);
      const selected=o.id===s.selected;
      rect(obstacleBox(o),o.kind==='person'?'#5086a1':o.kind==='furniture'?'#b17642':'#dd7745',selected?'#162d2e':'#fff',selected?3:1);
      if(o.kind==='person'){
        ctx.fillStyle='#234555';ctx.beginPath();ctx.arc(o.x,o.y,.103,0,PI*2);ctx.fill();
      }
    }
    if(s.ghost)rect(obstacleBox(s.ghost),'#d8864166','#c57742',1.5);
    if(space.key==='toHome')footprint(s.end,s.load,true);
    if(space.key==='fromHome'&&!s.pose)footprint(s.start,s.load,true);
  }
  if(frame){
    const p=blind?frame.estimate:frame.pose;
    if(blind||s.sensing){
      const q=frame.points,pt=Math.max(1.7/zoom,.032);
      for(let i=0;i<q.length;i+=3){
        ctx.fillStyle=q[i+2]===1?'#377ba3':q[i+2]===2?'#d68d34':'#007465';
        ctx.fillRect(q[i]-pt/2,q[i+1]-pt/2,pt,pt);
      }
      if(frame.packet?.lasers.length){
        const heads=mounts(frame.active.frame).lasers;
        frame.packet.lasers.forEach((r,j)=>{
          const [x,y,t]=offset(p,...heads[j]);
          for(let i=0;i<BEAMS;i+=4){
            const len=Math.min(r[i]||6000,r[i+BEAMS]||6000)/1000,a=t+PI*((i+.5)/BEAMS-.5);
            line([[x,y],[x+len*Math.cos(a),y+len*Math.sin(a)]],'#118a7e3b',.8);
          }
        });
      }
    }
    if(!blind)line(frame.history,'#137861',2.3);
    if(s.showPath)line([p,...frame.path],'#cb632f',2,[6,5]);
    if(frame.goal){
      ctx.beginPath();ctx.arc(frame.goal[0],frame.goal[1],.12,0,PI*2);
      ctx.lineWidth=1.7/zoom;ctx.strokeStyle='#c36032';ctx.stroke();
    }
    footprint(p,frame.active);
  }else if(s.pose)footprint(s.pose,s.load);
  ctx.restore();
  ctx.fillStyle='#425250';ctx.font='600 11px Arial';
  const m=zoom<15?5:zoom<26?2:zoom<90?1:.5;
  ctx.fillRect(18,h-18,zoom*m,1.5);ctx.fillText(m+' m',18,h-23);
}
export class WorkView{
  constructor(parent,getPoint,feedback){
    this.root=parent;this.getPoint=getPoint;this.feedback=feedback;
    this.controller=new AbortController();
    this.top=document.createElement('canvas');this.gl=document.createElement('canvas');
    parent.append(this.top,this.gl);
    this.ctx=this.top.getContext('2d');
    this.gl.addEventListener('webglcontextlost',()=>this.feedback('gpu'),{signal:this.controller.signal});
    this.fit=true;this.follow=true;this.touches=new Map();
    this.resize=new ResizeObserver(()=>this.size());this.resize.observe(parent);
    const on=(what,how)=>parent.addEventListener(what,how,{signal:this.controller.signal,passive:false});
    on('pointerdown',e=>{
      if(e.button>1)return;
      parent.setPointerCapture(e.pointerId);
      const p=this.position(e);
      this.touches.set(e.pointerId,p);
      this.drag={start:p,moved:this.touches.size>1,pan:e.shiftKey||e.button===1};
    });
    on('pointermove',e=>{
      const p=this.position(e),q=this.touches.get(e.pointerId);
      if(!q||!this.drag){
        if(this.s?.brush&&e.pointerType==='mouse')this.hover(p);
        return;
      }
      if(dist(p,this.drag.start)>4)this.drag.moved=true;
      this.touches.set(e.pointerId,p);
      if(!this.drag.moved)return;
      this.ghost=null;
      if(this.touches.size>1){
        const other=Array.from(this.touches).find(row=>row[0]!==e.pointerId)[1];
        this.zoom(dist(p,other)/Math.max(1,dist(q,other)),p);return;
      }
      if(this.flat||this.drag.pan||this.s.pan){
        const a=this.pick(q),b=this.pick(p);
        if(a&&b){
          this.aim.center[0]+=a[0]-b[0];this.aim.center[1]+=a[1]-b[1];
          this.follow=false;this.fit=false;
        }
      }else{
        this.aim.azimuth-=(p[0]-q[0])*.008;
        this.aim.pitch=clamp(this.aim.pitch+(p[1]-q[1])*.006,.23,1.54);
      }
      this.draw();
    });
    const end=e=>{
      if(e.type==='pointerup'&&this.drag&&!this.drag.moved&&this.s){
        const at=this.position(e);
        const hit=!this.flat&&this.renderer?.itemAt(at[0]/this.w,at[1]/this.h);
        const q=hit||this.pick(at);if(q)this.getPoint(q);
      }
      this.touches.delete(e.pointerId);
      if(!this.touches.size)this.drag=null;
      this.ghost=null;this.draw();
    };
    on('pointercancel',end);on('pointerup',end);
    on('pointerleave',()=>{this.ghost=null;this.draw()});
    on('wheel',e=>{
      if(!e.ctrlKey&&!e.metaKey&&!e.shiftKey)return;
      e.preventDefault();this.zoom(Math.exp(-e.deltaY*.003),this.position(e));
    });
    this.size();
    import('./scenery.js').then(({Scene})=>{
      if(this.dead)return;
      this.renderer=new Scene(this.gl,()=>this.draw(),feedback);
      this.size();this.draw();
    }).catch(e=>{console.warn('3D',e);if(!this.dead)feedback('gpu')});
  }
  position(e){
    const b=this.root.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];
  }
  size(){
    const w=this.w=this.root.clientWidth,h=this.h=this.root.clientHeight;
    if(!w||!h)return;
    const d=this.dpr=Math.min(devicePixelRatio,2);
    this.top.width=Math.round(w*d);this.top.height=Math.round(h*d);
    this.renderer?.resize(w,h);
    if(this.s&&this.fit)this.center(true);
    this.draw();
  }
  pick([x,y]){
    if(this.flat)return [this.aim.center[0]+(x-this.w/2)/this.aim.zoom,this.aim.center[1]-(y-this.h/2)/this.aim.zoom];
    return this.renderer?.pick(x/this.w,y/this.h);
  }
  hover(p){
    const q=this.pick(p);
    this.ghost=q?{...this.s.brush,x:q[0],y:q[1]}:null;
    this.draw();
  }
  center(fit=false){
    const s=this.s;if(!s)return;
    const [x,y,u,v]=s.space.bounds;
    this.fit=fit;this.follow=!fit;
    const zoom=Math.min(this.w/(u-x+1),this.h/(v-y+1));
    const road=s.space.key==='road',room=s.space.upper&&!s.frame&&s.items.some(o=>o.model);
    this.aim={
      center:fit?[(x+u)/2,(y+v)/2]:centre(s),
      radius:fit?Math.max((u-x)*this.h/this.w,v-y)*1.5:road?11:room?Math.max(6.55,7.5*this.h/this.w):Math.max(4.3,s.load.frame[2]*3.1),
      pitch:fit?1.47:road?.72:room?1.08:.76,azimuth:fit?-PI/2:-.93,
      zoom:fit?zoom:Math.min(this.w,this.h)/(road?13:6)
    };
    this.draw();
  }
  zoom(factor,at=[this.w/2,this.h/2]){
    if(!this.aim)return;
    const before=this.pick(at);
    this.aim.zoom=clamp(this.aim.zoom*factor,4,370);
    this.aim.radius=clamp(this.aim.radius/factor,1.62,128);this.fit=false;
    if(this.flat&&before&&!this.follow){
      const p=this.pick(at);this.aim.center[0]+=before[0]-p[0];this.aim.center[1]+=before[1]-p[1];
    }
    this.draw();
  }
  update(s){
    const reset=s.mode!==this.s?.mode||s.space!==this.s?.space||(!s.frame&&s.load!==this.s?.load);
    if(!s.brush||reset)this.ghost=null;
    this.s=s;
    if(reset)this.center(s.mode!=='3d'&&s.mode!=='observed');
    if(this.follow)this.aim.center=centre(s);
    this.draw();
  }
  draw(){
    if(this.dead||!this.s||!this.aim||!this.w||!this.h||this.raf)return;
    this.raf=requestAnimationFrame(()=>{
      this.raf=0;
      const s={...this.s,ghost:this.ghost};
      this.flat=s.mode!=='3d'||!this.renderer;
      this.gl.hidden=this.flat;this.top.hidden=!this.flat;
      if(this.flat){
        this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
        grid(this.ctx,s,this.aim,this.w,this.h);
      }else try{this.renderer.render(s,this.aim)}catch(e){
        console.warn('3D',e);this.feedback('gpu');
      }
    });
  }
  dispose(){
    this.dead=true;this.controller.abort();this.resize.disconnect();cancelAnimationFrame(this.raf);
    this.renderer?.dispose();this.top.remove();this.gl.remove();
  }
}
