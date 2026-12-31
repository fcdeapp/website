// Distances in metres. Public collision boxes: centre x,y, half length/width,
// bottom/top, yaw in radians, render class. No journey frames are read.
export const PI=Math.PI, TAU=2*PI;
export const clamp=(x,l,h)=>Math.min(h,Math.max(l,x));
export const norm=a=>a-Math.round(a/TAU)*TAU;
export const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export const round=x=>Math.round(x*1000)/1000;
export function random(seed){
  let n=Number(seed)>>>0;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296};
}
export function offset([x,y,a=0],dx,dy,da=0){
  const c=Math.cos(a),s=Math.sin(a);
  return [x+dx*c-dy*s,y+dx*s+dy*c,norm(a+da)];
}
export function relative([x,y,a],[u,v,b]){
  const c=Math.cos(a),s=Math.sin(a);
  return [(u-x)*c+(v-y)*s,(v-y)*c-(u-x)*s,norm(b-a)];
}
export function obb(x,y,l,w,lo,hi,a=0,kind='wall'){
  return [x,y,l/2,w/2,lo,hi,a,kind];
}
export function envelope([x,y,a],cargo,pad=0){
  const [l,w,h]=cargo.frame;
  return [x,y,l/2+pad,w/2+pad,.01,h,a,'carrier'];
}
export function overlap(a,b,pad=0){
  if(a[5]<=b[4]||a[4]>=b[5])return false;
  const dx=b[0]-a[0],dy=b[1]-a[1];
  const mx=a[2]+a[3]+b[2]+b[3]+pad*2;
  if(Math.abs(dx)>mx||Math.abs(dy)>mx)return false;
  const ax=Math.cos(a[6]),ay=Math.sin(a[6]),bx=Math.cos(b[6]),by=Math.sin(b[6]);
  const c=Math.abs(ax*bx+ay*by),s=Math.abs(ax*by-ay*bx);
  return Math.abs(dx*ax+dy*ay)<a[2]+c*b[2]+s*b[3]+pad &&
         Math.abs(dy*ax-dx*ay)<a[3]+s*b[2]+c*b[3]+pad &&
         Math.abs(dx*bx+dy*by)<b[2]+c*a[2]+s*a[3]+pad &&
         Math.abs(dy*bx-dx*by)<b[3]+s*a[2]+c*a[3]+pad;
}
export function within(b,[x,y,u,v]){
  const c=Math.abs(Math.cos(b[6])),s=Math.abs(Math.sin(b[6]));
  const l=b[2]*c+b[3]*s,w=b[2]*s+b[3]*c;
  return b[0]-l>=x&&b[0]+l<=u&&b[1]-w>=y&&b[1]+w<=v;
}
export const spaces=['fromHome','fromGround','road','toGround','toHome'];
export function makeSpace(site,key){
  const upper=key.endsWith('Home');
  const f=upper?site.home:site.ground;
  const {toe,depth,width,door,head}=site.car;
  const boxes=f.boxes.slice(),cab=(lx,ly,l,w,lo,hi,kind='lift')=>{
    const [x,y,a]=offset(f.lift,lx,ly);
    boxes.push(obb(x,y,l,w,lo,hi,a,kind));
  };
  cab(toe+depth+.015,0,.03,width+.06,0,head+.1);
  for(const side of [-1,1]){
    cab(toe+depth/2,side*(width/2+.015),depth,.03,0,head+.1);
    cab(toe-.03,side*(width+door)/4,.06,(width-door)/2,0,head+.1);
    cab((toe-.06)/2,side*(door/2+.045),toe-.06,.09,0,head+.1);
  }
  cab(toe/2,0,toe,door,head,head+.1);
  if(!upper){
    // Reduced transfer fixture. The truck backs up to the marked bay, gate flush
    // with x=1.555. The ramp and lift are locked while the frame is moving.
    for(const s of [-1,1]){
      boxes.push(obb(-1.46,.83*s,2.92,.03,0,.355,0,'van'));
      boxes.push(obb(.785,.73*s,1.54,.04,0,.105,0,'edge'));
      boxes.push(obb(.01,(f.yard+.906)/2*s,3.22,f.yard-.906,0,1.4,0,'bound'));
    }
    boxes.push(obb(-2.96,0,.08,1.8,0,2.10,0,'van'));

    const [x,y,u,v]=f.bounds;
    boxes.push(obb((x+u)/2,v+.035,u-x,.07,0,1.4,0,'bound'),obb((x+u)/2,y-.035,u-x,.07,0,1.4,0,'bound'));
  }
  return {...f,key,upper,site:site.key,car:site.car,boxes};
}
export function obstacleBox(o){
  return obb(o.x,o.y,o.length,o.width,0,o.height,o.angle,o.kind);
}
export function valid(space,b,items=[],pad=.015){
  if(!within(b,space.bounds))return false;
  if(!space.upper&&b[0]<1.62&&Math.abs(b[1])>.86)return false;
  return !space.boxes.some(w=>w[5]>.005&&overlap(b,w,pad))&&!items.some(w=>overlap(b,obstacleBox(w),pad));
}
export function configuration(site,cargo,seed,side){
  const zone=makeSpace(site,side+'Home'),p=zone.home,rng=random(seed+(side==='to'?394289:0));
  // No search for a passable route. Jitter only the packed starting or receiving pose.
  for(let i=0;i<50;i++){
    const r=i<10?.27:i<30?.7:1.45;
    const candidate=offset(p,(rng()-.5)*r,(rng()-.5)*r,(rng()-.5)*.20);
    if(valid(zone,envelope(candidate,cargo,.035)))return candidate.map(round);
  }
  return p.slice();
}

export function truck(load){
  const h=Math.max(1.97,load.frame[2]+.765);
  return {truck:true,kg:load.total,total:1790+4*36+124.1+load.total,
    frame:[5.17,1.84,h],size:load.frame,cg:[-1.12,0,.765+load.frame[2]*.4],
    support:[-1.4,1.4,.69],inertia:load.inertia};
}
export function course(seed){
  const length=round(56+random(seed)()*9);
  return {key:'road',site:'road',upper:false,length,bounds:[-4,-3.5,length+4,3.5],
    boxes:[-1,1].map(s=>obb(length/2,s*3.57,length+8,.14,0,.7,0,'wall'))};
}
export function worlds(from,to,seed){
  return Object.fromEntries(spaces.map(k=>[k,k==='road'?course(seed):makeSpace(k.startsWith('from')?from:to,k)]));
}
export const presets={
  carton:[.60,.42,.52],barrier:[1.8,.22,1.1],person:[.46,.46,1.72],
  column:[.42,.42,2.24],low:[.50,.36,.12],furniture:[1.45,.65,.92]
};
export function validateItem(o){
  return o&&Object.hasOwn(presets,o.kind)&&spaces.includes(o.zone)&&
    [o.x,o.y,o.angle,o.length,o.width,o.height,o.speed,o.range].every(Number.isFinite)&&
    o.length>=.10&&o.length<=5&&o.width>=.10&&o.width<=4&&o.height>=.045&&o.height<=2.5&&
    o.speed>=0&&o.speed<=1.8&&o.range>=0&&o.range<=12;
}
export function pickItem(zone,kind,x,y,angle=0){
  const [length,width,height]=presets[kind];
  return {zone,kind,x:round(x),y:round(y),angle,length,width,height,speed:0,range:0};
}
export function levelAt(space,x){
  const p=space.profile;
  if(!p)return 0;
  for(let i=1;i<p.length;i++){
    if(x<=p[i][0])return p[i-1][1]+clamp((x-p[i-1][0])/(p[i][0]-p[i-1][0]),0,1)*(p[i][1]-p[i-1][1]);
  }
  return p.at(-1)[1];
}
export function doorway(space,open){
  if(!space.car)return [];
  const {door,head,toe}=space.car;
  return [-1,1].map(sign=>{
    const [x,y,angle]=offset(space.lift,Math.max(.098,toe-.202),sign*(door/4+open*(door/2+.035)));
    return {x,y,angle,kind:'door',length:.038,width:door/2,height:head};
  });
}
export function fitsLift(cargo,car){
  const [l,w,h]=cargo.frame;
  return w+.03<=car.door&&h+.014<=car.head&&l+.035<=car.depth;
}

// Operator-side household fixture. The source floor plans have no identified
// resident inventory. Choose moveable products from the declared catalogue
// and fit them around the living area, recording the full layout in the log.
// Never call a route search or score the resulting trial while furnishing it.
export function furnish(space,catalog,origin,load,items,seed){
  const rng=random(seed),list=items.filter(p=>p.zone===space.key),extra=[];
  const family=[['76','F079','F064','F072'],['F085','F084','F087','F082'],['57','F065','F036','F044','89'],['F081','F086','F064']];
  const [cx,cy]=space.home;
  const entry=Math.atan2(space.door[1]-cy,space.door[0]-cx);
  const start=envelope(origin,load,.12);
  const sectors=Array.from({length:24},(_,i)=>[i*PI/12,rng()]).sort((a,b)=>a[1]-b[1]);
  for(const group of family){
    const ids=group.filter(k=>k!==load.id&&!extra.some(o=>o.model===k));
    const chosen=catalog.find(p=>p.id===ids[Math.floor(rng()*ids.length)]);
    if(!chosen||items.length+extra.length>=80)continue;
    let best=null,bestCost=-Infinity;
    for(const [angle] of sectors){
      const dx=Math.cos(angle),dy=Math.sin(angle);
      const yaw=Math.round((angle+PI/2)/(PI/2))*PI/2;
      const distance=1.72+rng()*1.2;
      const make=d=>[cx+dx*d,cy+dy*d,norm(yaw)];
      let last=0;
      for(let d=.22;d<distance;d+=.215){
        const b=envelope(make(d),chosen,.04);
        if(!valid(space,b,list,.006))break;
        last=d;
      }
      if(last<1.24)continue;
      const pose=make(last);
      const frame=envelope(pose,chosen,.08);
      if(overlap(start,frame)||extra.some(o=>overlap(envelope([o.x,o.y,o.angle],catalog.find(v=>v.id===o.model),.12),frame)))continue;
      const cost=last*.5+Math.abs(norm(angle-entry))*.45+rng();
      if(cost<=bestCost)continue;
      const candidate={...pickItem(space.key,'furniture',...pose),model:chosen.id,length:chosen.size[0],width:chosen.size[1],
        height:chosen.size[2],generated:true};
      if(!validateItem(candidate)||!valid(space,obstacleBox(candidate),[...list,...extra]))continue;
      bestCost=cost;best=candidate;
    }
    if(best)extra.push(best);
    if(extra.length===3)break;
  }
  const maxId=Math.max(0,...items.map(q=>q.id));
  return items.concat(extra.map((o,i)=>({...o,id:maxId+i+1})));
}
