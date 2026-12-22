// U0 R2 engineering replay. Dimensions in SI. The rendered covers, chain,
// yokes and guards are design geometry. The joint travel comes from local logs.
import * as T from './three.module.min.js';
import {keyDrive} from './key-r2.js?v=r2';
import {REAR,RACK} from './fit-r2.js?v=r2';
const half=Math.PI/2;
const signs=[-1,1];
function sub(p,name,at=[0,0,0]){
  const g=new T.Group();g.name=name;g.position.fromArray(at);p.add(g);return g;
}
function tube(p,v,r,m,name){
  const path=new T.CatmullRomCurve3(v);
  const g=new T.TubeGeometry(path,84,r,6,false);
  const mesh=new T.Mesh(g,m);mesh.castShadow=mesh.receiveShadow=true;mesh.name=name;
  p.add(mesh);return mesh;
}
function tools(kit){
  const {paint,box}=kit;
  const metal=paint('metal',0x9ea7ad),edge=paint('metal',0x515960),black=paint('belt',0x26292b);
  const enamel=paint('enamel',0xe6e7e6),orange=paint('enamel',0xe3822e);
  const disks=new Map();
  const disk=(p,pos,r,len,axis,m,name)=>{
    const id=r+'-'+len;
    if(!disks.has(id))disks.set(id,new T.CylinderGeometry(r,r,len,32));
    const a=new T.Mesh(disks.get(id),m);
    a.position.fromArray(pos);if(axis==='x')a.rotation.z=half;if(axis==='z')a.rotation.x=half;
    a.castShadow=a.receiveShadow=true;a.name=name;p.add(a);return a;
  };
  return {metal,edge,black,enamel,orange,box,disk};
}

// Fixed arclength stations around a padded saddle. The moving head and
// webbing share the same centreline. Only an unsupported roof span can sag.
export function strapPath(d){
  const w=d.across,h=d.h,b=w/2,r=.018,heel=.079,top=h+.025;
  const up=top-r-heel,arc=r*half,enter=up+arc,leave=enter+w;
  const length=leave+arc+up;
  function at(c,front=length,sag=0){
    const s=Math.max(0,Math.min(c,length));
    if(s<up)return [-b-r,heel+s-h/2,0];
    if(s<enter){
      const a=(s-up)/r;
      return [-b-r*Math.cos(a),top-r+r*Math.sin(a)-h/2,a];
    }
    if(s<leave){
      const span=Math.max(.00001,Math.min(front-enter,w));
      const u=Math.min(1,(s-enter)/span);
      return [s-enter-b,top-4*sag*u*(1-u)-h/2,half];
    }
    if(s<leave+arc){
      const a=(s-leave)/r;
      return [b+r*Math.sin(a),top-r+r*Math.cos(a)-h/2,a+half];
    }
    return [b+r,heel+length-s-h/2,Math.PI];
  }
  // Co-locate corner samples even for the tallest payload.
  const knots=[0];
  for(const [start,span,n] of [[0,up,20],[up,arc,12],[enter,w,32],[leave,arc,12],[leave+arc,up,20]]){
    for(let i=1;i<=n;i++)knots.push(start+span*i/n);
  }
  return {at,knots,length,enter,leave};
}

function webbing(p,path,mat){
  // A woven ribbon, including two slim reflective selvedges.
  const N=path.knots.length;
  const g=new T.BufferGeometry(),v=new Float32Array(12*N),col=new Float32Array(12*N);
  const idx=[];
  for(let i=0;i<N;i++){
    for(let k=0;k<4;k++){
      const b=(4*i+k)*3;
      v[b]=[-.0155,-.0135,.0135,.0155][k];
      new T.Color(!k||k===3?0x593417:0xf59b38).toArray(col,b);
      if(i&&k<3){const j=4*i+k;idx.push(j-4,j,j+1,j-4,j+1,j-3);}
    }
  }
  g.setAttribute('position',new T.BufferAttribute(v,3).setUsage(T.DynamicDrawUsage));
  g.setAttribute('color',new T.BufferAttribute(col,3));
  g.setIndex(idx);
  const band=new T.Mesh(g,mat);
  band.castShadow=band.receiveShadow=true;band.frustumCulled=false;band.name='woven-web';p.add(band);
  let prev=null;
  return (s,sag,shift)=>{
    if(prev&&prev.s===s&&prev.sag===sag&&prev.shift===shift)return;
    prev={s,sag,shift};let count=0;
    for(let i=0;i<N;i++){
      const k=path.knots[i];
      const at=Math.min(k,s);
      const [y,z]=path.at(at,s,sag);
      // The carriage runs on the unloaded rails. The protective saddles
      // settle with the article. Both lower tangencies stay on the tray.
      const leg=path.enter-.018*half;
      const seated=Math.min(1,at/leg,(path.length-at)/leg);
      const span=Math.min(path.leave-path.enter,Math.max(.00005,s-path.enter));
      const u=Math.min(1,Math.max(0,(at-path.enter)/span));
      const turn=Math.min(1,Math.max(0,(s-path.leave)/(.018*half)));
      const front=s<=path.enter?Math.min(1,Math.max(0,(s-at)/.015)):
        s<=path.leave?1-u:
        s<path.leave+.018*half?1-u*(1-turn):1;
      const fit=Math.min(1,Math.max(0,(s-at)/.01));
      if(i&&path.knots[i-1]<s)count+=18;
      for(let j=0;j<4;j++){const a=12*i+j*3;v[a+1]=y;v[a+2]=z+shift*seated*front*fit;}
    }
    g.setDrawRange(0,count);band.visible=count>0;
    g.attributes.position.needsUpdate=true;
    g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  };
}

// Reversible pull loop. One straight run hauls the tongue while the other
// returns in a parallel plane. Both have the same 18 mm bends as the belt.
// Driven pulley and elastic loop marker follow the recorded shaft angles.
function pullLoop(g,grip,path,d,t){
  const {box,disk,metal,edge,black,enamel,orange}=t;
  const b=d.across/2,z=-d.h/2,cap=z+d.h+.007;
  const turn=(x,y,r,wire,start,end,material,name)=>{
    const ring=new T.Mesh(new T.TorusGeometry(r,wire,8,22,end-start),material);
    ring.position.set(x,y,cap);
    ring.geometry.rotateZ(start);
    ring.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(
      new T.Vector3(0,1,0),new T.Vector3(0,0,1),new T.Vector3(1,0,0)));
    ring.castShadow=ring.receiveShadow=true;ring.name=name;g.add(ring);
  };
  const ends=[];
  for(const x of [.050,.072]){
    disk(g,[x,0,cap+.018],.0006,d.across,'y',orange,'draw-cord');
    box(g,[x,0,cap+.0164],[.004,d.across,.002],metal,'top-channel');
  }
  // The two independent feet bear on the carrier. The latch plate is
  // shorter on the side that passes beneath the rolled bed.
  box(g,[-.014,-b-.027,z-.003],[.184,.054,.006],edge,'drive-base');
  box(g,[-.014,b+.018,z-.003],[.184,.036,.006],edge,'catch-base');
  for(const side of signs){
    const y=side*(b+.018);
    const lo=side>0?0:half;
    for(const x of [.050,.072]){
      disk(g,[x,y,(cap+z+.066)/2],.0006,cap-z-.066,'z',orange,'draw-cord');
      box(g,[x,side*(b+.0164),(cap+z+.076)/2],[.004,.002,cap-z-.076],metal,'cable-channel');
      turn(x,side*b,.018,.0006,lo,lo+half,orange,'draw-bend');
      turn(x,side*b,.0159,.0015,lo,lo+half,metal,'corner-runner');
    }
    const u=new T.Mesh(new T.TorusGeometry(.011,.0006,8,32,Math.PI),orange);
    u.rotation.x=-half;u.position.set(.061,y,z+.066);u.name='return-cord';g.add(u);
    const wheel=sub(g,'pilot-pulley',[.061,y,z+.066]);
    disk(wheel,[0,0,0],.0104,.005,'y',edge,'pulley');
    for(const i of signs)disk(wheel,[0,.003*i,0],.012,.001,'y',metal,'pulley-cheek');
    box(wheel,[0,.0036*side,.006],[.002,.0002,.008],orange,'encoder-mark');
    ends.push({side,wheel});
    disk(g,[.061,side*(b+.013),z+.066],.0025,.022,'y',edge,'pulley-shaft');
    box(g,[.064,side*(b+.008),z+.039],[.011,.010,.078],metal,'pulley-bracket');
    box(g,[.061,side*(b+.0057),(z+.078+cap-.006)/2],[.011,.010,cap-z-.084],edge,'fixed-runner');
    box(g,[.061,side*(b+.007),cap-.003],[.028,.014,.006],metal,'post-seat');
    box(g,[.061,side*(b+.0155),cap-.002],[.018,.003,.004],metal,'turn-spacer');
    if(side<0){
      disk(g,[.061,-b-.037,z+.066],.012,.026,'y',black,'feed-motor');
      disk(g,[.061,-b-.0505,z+.066],.008,.001,'y',enamel,'motor-cap');
      box(g,[.068,-b-.037,z+.027],[.012,.024,.054],metal,'motor-post');
    }else disk(g,[.061,b+.025,z+.066],.004,.002,'y',orange,'idler-lock');
  }
  // Offset the dog to pass above the receiving ears while the pin crosses.
  // The last face of the pickup shoe is tangent to the cord.
  box(grip,[.026,0,-.0135],[.034,.005,.005],orange,'dog-bridge');
  box(grip,[.041,0,-.0035],[.004,.004,.015],orange,'dog-leg');
  box(grip,[.041,.0046,0],[.004,.0052,.006],orange,'dog-elbow');
  box(grip,[.046,.0083,0],[.014,.0022,.006],orange,'cord-grip');
  const mark=box(g,[0,0,0],[.004,.002,.016],orange,'return-marker');
  return pulley=>{
    for(const {side,wheel} of ends)wheel.rotation.y=-side*pulley;
    const [y,z,a]=path.at(path.length-pulley*.011);
    mark.position.set(.072,y-.0016*Math.cos(a),z+.0016*Math.sin(a));
    mark.rotation.x=-a;
  };
}

export function poweredStraps(kit,tilt,d){
  const {metal,edge,black,enamel,orange,box,disk}=tools(kit);
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide});
  const frame=sub(tilt,'restraints'),path=strapPath(d);
  const protector=sub(frame,'pressure-bridges');
  const belts=signs.map((sign,i)=>{
    const g=sub(frame,'strap-'+i,[sign*.312*d.along,0,0]);
    const h=d.h,b=d.across/2;
    const [start,z]=path.at(0);
    const [end]=path.at(path.length);
    const drive=sub(g,'take-up-'+i,[0,-b-.027,.035-h/2]);
    box(drive,[0,-.002,-.031],[.060,.048,.008],edge,'drive-foot');
    const reel=sub(drive,'drum');
    for(const k of signs)box(drive,[k*.027,0,-.010],[.006,.038,.034],edge,'reel-tower');
    box(drive,[.045,0,0],[.026,.033,.033],edge,'reel-drive');
    box(drive,[-.047,0,0],[.018,.032,.034],metal,'reel-brake');
    const tape=disk(reel,[0,0,0],1,.031,'x',black,'wound-web');
    for(const sx of signs){
      disk(reel,[sx*.018,0,0],.0226,.0024,'x',metal,'flange');
      disk(reel,[sx*.021,0,0],.009,.006,'x',edge,'shaft');
      box(reel,[sx*.0195,0,.014],[.002,.004,.014],orange,'witness');
    }
    // The reel and entry idler have opposite winding senses. Join them
    // along the common internal tangent, updated for the actual roll radius.
    const idlerY=start+.006115;
    const leader=box(g,[0,0,0],[.031,.00023,1],orange,'leader');
    const arc=box(g,[0,0,0],[.031,.00023,1],orange,'entry-wrap');
    disk(g,[0,idlerY,z],.006,.039,'x',metal,'idler');
    function rewind(radius){
      const dy=idlerY-drive.position.y,dz=z-drive.position.z,L=Math.hypot(dy,dz);
      const c=(radius+.006115)/L,u=Math.sqrt(1-c*c);
      const ny=(c*dy+u*dz)/L,nz=(c*dz-u*dy)/L;
      const b=drive.position.y+radius*ny,a=drive.position.z+radius*nz;
      const q=idlerY-.006115*ny,w=z-.006115*nz;
      leader.position.set(0,(q+b)*.5,(w+a)*.5);
      leader.rotation.x=Math.atan2(b-q,w-a);leader.scale.z=Math.hypot(w-a,q-b);
      arc.position.set(0,(q+start)*.5,(w+z)*.5);
      arc.rotation.x=Math.atan2(q-start,z-w);arc.scale.z=Math.max(.00002,Math.hypot(q-start,w-z));
    }
    for(const k of signs){
      box(g,[k*.020,idlerY+.001885,.068-h/2],[.002,.012,.032],edge,'idler-tower');
      box(g,[k*.045,-b-.027,.009-h/2],[.018,.024,.018],metal,'motor-seat');
    }
    // Edge spreaders direct the band around the enclosure. No direct glass hook.
    for(const side of signs){
      box(g,[0,side*(b-Math.min(.0525,b*.4)),h/2+.003],[.092,Math.min(.105,b*.8),.006],edge,'edge-guard');
      box(g,[0,side*(b+.003),h/2-.032],[.092,.006,.064],edge,'guard-cheek');
      // A fixed radiused contact saddle is directly supported by the case
      // protector. Its 17.885 mm radius leaves half the 0.23 mm belt gauge.
      const radius=.017885;
      const cap=new T.Shape();
      cap.moveTo(0,0);cap.lineTo(0,radius);
      cap.absarc(0,0,radius,half,side>0?0:Math.PI,side>0);cap.closePath();
      const guide=new T.Mesh(new T.ExtrudeGeometry(cap,{depth:.039,bevelEnabled:false,curveSegments:20}),edge);
      guide.name='contact-saddle';guide.castShadow=guide.receiveShadow=true;
      guide.position.set(-.0195,side*b,h/2+.007);
      // local x -> y, y -> z, z -> x
      guide.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(
        new T.Vector3(0,1,0),new T.Vector3(0,0,1),new T.Vector3(1,0,0)));
      g.add(guide);
      box(g,[0,side*(b-.012),h/2+.0065],[.039,.05977,.001],metal,'saddle-seat');
      box(g,[0,side*(b+.010),h/2-.011],[.039,.008,.034],edge,'shoe-rib');
      // Narrow passive protective runners are already present at pickup.
      box(g,[0,side*(b+.002),0],[.044,.004,h-.04],black,'saddle-liner');
    }
    for(const sx of signs){
      const rail=path.knots.map(s=>{
        const [y,z]=path.at(s);return new T.Vector3(sx*.025,y,z+(s===path.length?.009:0));
      });
      tube(g,rail,.0038,metal,'pilot-rail');
      box(g,[sx*.025,-b-.020,.056-h/2],[.008,.008,.028],edge,'guide-foot');
      // Two webs with a hole through the rail foot for the pin stroke.
      box(g,[sx*.025,b+.025,.0365-h/2],[.008,.020,.073],edge,'lock-foot');
      box(g,[sx*.025,b+.025,.0865-h/2],[.008,.020,.003],edge,'lock-neck');
      box(g,[sx*.025,b+.018,.079-h/2],[.008,.006,.012],edge,'lock-web');
    }
    const latch=sub(g,'buckle-'+i,[0,end+.010,z]);
    for(const sx of signs){
      for(const sz of signs)box(latch,[sx*.016,0,sz*.006],[.007,.014,.004],metal,'latch-ear');
      for(const sy of signs)box(latch,[sx*.016,sy*.0055,0],[.007,.003,.008],metal,'pin-guide');
      box(latch,[sx*.016,0,-.0105],[.007,.014,.005],edge,'latch-bracket');
    }
    box(latch,[0,0,-.016],[.040,.020,.006],edge,'stop');
    box(latch,[0,0,-.046],[.039,.022,.054],enamel,'pin-block');
    box(latch,[0,0,-.076],[.040,.022,.006],edge,'receiver-base');
    box(latch,[-.082,0,0],[.040,.022,.023],edge,'pin-motor');
    box(latch,[-.082,0,-.04525],[.033,.022,.0675],metal,'pin-support');
    const bolt=disk(latch,[-.036,0,0],.0035,.036,'x',orange,'cross-pin');
    const cap=disk(latch,[-.0595,0,0],.0046,.003,'x',orange,'pin-end');
    const ram=disk(latch,[-.061,0,0],.0034,1,'x',metal,'pin-drive');
    const grip=sub(g,'pilot-'+i);
    for(const side of signs){
      box(grip,[0,side*.00575,0],[.022,.0025,.010],orange,'tongue-side');
      box(grip,[0,0,side*.008],[.022,.014,.006],orange,'tongue-end');
    }
    box(grip,[0,.0085,0],[.022,.00277,.005],orange,'band-anchor');
    const belt=webbing(g,path,mat),haul=pullLoop(g,grip,path,d,{box,disk,metal,edge,black,enamel,orange});
    const moving=new Set(['edge-guard','guard-cheek','contact-saddle','saddle-seat','shoe-rib','saddle-liner']);
    const shoulders=g.children.filter(m=>moving.has(m.name)).map(m=>[m,m.position.z]);
    return (state,shift)=>{
      for(const [m,z0] of shoulders)m.position.z=z0+shift;
      const {s,pin,payout,sag}=state;
      const [y,zz,alpha]=path.at(s,s,sag);
      grip.position.set(0,y-.010*Math.cos(alpha),zz+.010*Math.sin(alpha));grip.rotation.x=-alpha;
      bolt.position.x=pin-.036;cap.position.x=pin-.0595;
      ram.position.x=pin*.5-.058;ram.scale.y=.008+pin;
      const radius=Math.sqrt(.008**2+.00023*(path.length+.19-payout)/(.91*Math.PI));
      tape.scale.x=tape.scale.z=radius;
      const full=Math.sqrt(.008**2+.00023*(path.length+.19)/(.91*Math.PI));
      rewind(radius);
      reel.rotation.x=2*Math.PI*(full-radius)*.91/.00023;
      haul(state.pulley);belt(s,sag,shift);
      g.userData.readout=state;
    };
  });
  if(d.id===47){
    // Spreader ends rest on the case rails, away from the OLED face.
    for(const sx of signs)for(const sy of signs){
      box(protector,[sx*(d.along/2+.006),sy*(d.across/2-.014),0],
        [.012,.026,d.h],edge,'case-upright');
    }
    for(const sy of signs)box(protector,[0,sy*(d.across/2-.017),d.h/2+.003],
      [d.along+.024,.028,.006],edge,'case-bridge');
  }
  return p=>{
    // Webbing station translation is measured relative to the braked tray.
    // Locked transport uses the incline pose of the already secured package.
    const shift=p.special==='webbing'?-p.straps[0].deflection:0;
    frame.position.z=-shift;
    protector.position.z=shift;
    belts.forEach((set,i)=>set(p.straps[i],shift));
  };
}


// Carrier has four open-sided steel pockets. The blades move through the
// clear cavity, not through a plate or a visual proxy for a solid pallet.
export function receiverTray(kit,parent,d){
  const {box,edge,metal,orange}=tools(kit),w=d.y/2;
  box(parent,[0,0,-.012],[d.x,d.y-.126,.024],metal,'portable-tray');
  for(const side of signs){
    const y=side*(w-.0315);
    for(const sx of signs){
      const x=sx*.190;
      for(const end of signs){
        box(parent,[x,y,-.012+end*.010],[.081,.063,.004],edge,'receiver-plate');
        box(parent,[x+end*.0355,y,-.012],[.009,.063,.016],metal,'receiver-cheek');
      }
      const len=d.x/2-.2305;
      box(parent,[sx*(.2305+len/2),y,-.012],[len,.063,.024],metal,'tray-wing');
      box(parent,[sx*(d.x/2-.085),side*(w+.001),-.012],[.122,.002,.016],orange,'reflector');
    }
    box(parent,[0,y,-.012],[.299,.063,.024],edge,'tray-wing');
  }
}

export function carrierModule(view,kit,plan){
  const {metal,edge,black,enamel,orange,box,disk}=tools(kit);
  const unit=sub(view.scene,'R2-detachable-loader');
  const axles=[],forks=[];
  // Mesh and tooth pitches come from the same cassette drawing. The
  // measured slide stroke drives the 10 mm pitch-radius coupling.
  const finishes={steel:edge,metal,dark:black,accent:orange,gold:kit.paint('metal',0xdfb56d)};
  const keys=keyDrive.map(([part,code,pos,index])=>{
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos.map(v=>v*1e-5),3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return {part,code,geometry};
  });
  box(unit,[1.156,0,.253],[.08,.96,.102],edge,'carrier-tie');
  box(unit,[1.196,0,.253],[.002,.65,.018],orange,'tie-edge');
  for(const side of signs){
    box(unit,[.005,side*.504,.2825],[2.43,.048,.170],enamel,'side-rail');
    box(unit,[-1.215,side*.504,.2825],[.010,.048,.170],edge,'rail-seal');
    box(unit,[.005,side*.5285,.248],[2.43,.001,.023],edge,'rail-inlay');
    for(const sx of signs)box(unit,[-.685+sx*.108,side*.531,.37075],[.039,.100,.0065],metal,'battery-bolt');
    box(unit,[-.685,side*.558,.429],[.34,.135,.11],edge,'battery');
    box(unit,[-.685,side*.558,.486],[.328,.126,.004],metal,'battery-lid');
    box(unit,[-.685,side*.6265,.426],[.206,.002,.016],orange,'pack-marking');
    for(const sign of signs){
      const mount=sub(unit,'key-drive',[.19*sign,.494*side,.1585]);
      mount.scale.set(sign,side,1);
      const rail=sub(mount,'retractable-key'),pinion=sub(mount,'pinion');
      const bodies={fixed:mount,linear:rail,spin:pinion};
      for(const {part,code,geometry} of keys){
        const m=new T.Mesh(geometry,finishes[code]);
        m.castShadow=m.receiveShadow=true;
        m.name=part==='linear'?'blade':'cassette-'+part+'-'+code;
        bodies[part].add(m);
      }
      forks.push({rail,pinion});
    }
    box(unit,[0,side*.4935,.17775],[.024,.043,.0395],edge,'key-optic');
    disk(unit,[0,side*.4705,.1735],.0038,.003,'y',black,'key-window');
  }
  box(unit,[1.1315,0,.18225],[.037,.03,.0395],edge,'dock-head');
  disk(unit,[1.1115,0,.1735],.004,.003,'x',black,'dock-window');
  box(unit,[-.465,.491,.187],[.026,.026,.021],edge,'aft-gauge');
  disk(unit,[-.465,.486,.175],.004,.003,'z',black,'aft-window');
  box(unit,[1.182,0,.397],[.022,.03,.186],metal,'sensor-post');
  box(unit,[1.218,0,.408],[.05,.88,.022],metal,'sensor-arm');
  box(unit,[1.21,0,.48],[.034,.026,.024],edge,'bulkhead-gauge');
  disk(unit,[1.2285,0,.48],.004,.003,'x',black,'bulkhead-window');
  for(const y of [-.425,0,.425]){
    box(unit,[1.23,y,.385],[.022,.024,.024],edge,'deck-sensor');
    disk(unit,[1.23,y,.3715],.004,.003,'z',black,'deck-window');
  }
  for(const x of [-1.204,-.920]){
    box(unit,[x,.4685,.238],[.018,.023,.034],edge,'grade-gauge');
    disk(unit,[x,.460,.2195],.0026,.003,'z',black,'grade-window');
    box(unit,[x,.4565,.246],[.011,.001,.004],orange,'grade-mark');
  }
  for(const y of [-.422,0,.422]){
    box(unit,[1.2045,y,.225],[.017,.037,.037],edge,'profile-head');
    disk(unit,[1.215,y,.225],.011,.004,'x',black,'rake-lens');
  }
  // Spring-mounted edge feeler. It is deployed only on approach to
  // the parked cargo box and returns before the front axle transfer.
  const shuttle=sub(unit,'threshold-spring');
  const feeler=sub(shuttle,'threshold-feeler');
  for(const sign of signs){
    for(const k of signs)box(unit,[1.251,sign*.332+k*.035,.264],[.11,.014,.042],metal,'switch-rail');
    for(const k of signs)box(shuttle,[1.31+.016*k,sign*.332,.252],[.011,.052,.096],edge,'roller-switch');
    box(feeler,[1.31,sign*.332,.272],[.020,.018,.264],metal,'feeler-stem');
  }
  box(feeler,[1.31,0,.126],[.024,1.254,.028],orange,'sill-feeler');
  for(const y of signs)box(feeler,[1.3222,.532*y,.126],[.001,.115,.021],black,'pad-mark');
  for(const [i,x] of [.37,-1.12,1.16,-.395].entries()){
    const tall=i<2,r=tall?.075:.05;
    for(const side of signs){
      const y=.565*side;
      const slide=sub(unit,(tall?'mast-':'deck-bogie-')+i+'-'+side,[x,y,0]);
      const z=tall?r:.125;
      const wheel=sub(slide,'powered-wheel',[0,0,z]);
      disk(wheel,[0,0,0],r,.052,'y',black,'tyre');
      for(const sy of signs){
        disk(wheel,[0,sy*.026,0],r*.73,.003,'y',metal,'wheel-rim');
        disk(wheel,[0,sy*.028,0],r*.52,.002,'y',edge,'drive-hub');
        box(wheel,[0,sy*.03,r*.39],[.011,.002,.48*r],orange,'wheel-tick');
        box(slide,[0,sy*.036,z+r*.54],[r*.56,.009,1.38*r],edge,'axle-yoke');
        disk(slide,[0,sy*.04,z],.012,.012,'y',metal,'hub-cap');
      }
      const start=z+r+.012,top=tall?RACK:.478;
      box(slide,[0,0,z+r+.008],[.065,.082,.012],edge,'axle-head');
      box(slide,[0,0,(top+start)/2],[tall?.058:.047,.052,top-start],metal,'through-post');
      box(slide,[0,0,top-.006],[.064,.060,.012],black,'post-end');
      if(tall){
        const rackZ=(start+top)/2;
        box(slide,[.023,side*.0266,rackZ],[.01,.002,top-start-.03],edge,'rack');
        box(slide,[0,side*.0267,top-.075],[.043,.001,.054],orange,'travel-band');
        // Two sliding cheeks, with a clear through-bore for the fixed-length rack.
        for(const sx of signs)box(unit,[x+sx*.047,y,.245],[.032,.085,.135],edge,'guide-column');
        for(const sy of signs)box(unit,[x,y+sy*.034,.245],[.062,.012,.135],enamel,'slide-cap');
        disk(unit,[x,y+side*.055,.241],.047,.027,'y',edge,'rack-brake');
        disk(unit,[x,y+side*.071,.241],.031,.005,'y',metal,'drive-end');
        disk(unit,[x,y+side*.075,.241],.013,.006,'y',orange,'lock-indicator');
      }else{
        // Shorter sliding roller yoke travels only after the edge is passed.
        for(const k of signs){
          box(unit,[x+k*.040,y,.312],[.027,.081,.164],edge,'roller-guide');
          box(unit,[x,y+k*.034,.312],[.054,.011,.164],enamel,'roller-cover');
        }
        box(unit,[x,y+side*.045,.323],[.064,.012,.028],orange,'roller-drive');
      }
      axles.push({slide,wheel,i});
    }
  }
  return p=>{
    const state=p.module;
    shuttle.position.x=-state.compliance;feeler.position.z=-state.drop;
    unit.visible=p.z<3&&p.special!=='ladder'&&p.special!=='break';
    if(!unit.visible)return;
    unit.position.set(plan.x,REAR-state.x+p.truckY,state.z);
    unit.rotation.set(0,state.pitch,-half,'ZYX');
    for(const {slide,wheel,i} of axles){
      slide.position.z=-state.legs[i];
      wheel.rotation.y=state.wheels[i];
    }
    for(const {rail,pinion} of forks){
      rail.position.y=-state.jaw;
      pinion.rotation.x=state.jaw/.010;
    }
    unit.userData.contact={ground:state.ground,deck:state.deck};
  };
}
