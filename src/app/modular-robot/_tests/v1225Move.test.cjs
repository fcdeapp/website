/* eslint-disable @typescript-eslint/no-require-imports -- local, offline node:test */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {unzipSync}=require('node:zlib');
const web=join(__dirname,'../../../../public/modular-robot');
const read=name=>readFileSync(join(web,'journey',name));
const js=file=>import(join(web,file+'.js'));
const sha=file=>createHash('sha256').update(file).digest('hex');
const bytes=file=>new Uint8Array(unzipSync(file)).buffer;
const packed=name=>bytes(read(name+'.bin'));
const data=JSON.parse(read('v1225/items.json'));
const refs=require('../_data/sites-display.json');
const sources={...require('../_scripts/sources_sites060.json'),...require('../_scripts/sources_sites070.json'),...require('../_scripts/sources_sites1230.json')};
const names=Object.keys(refs.sites).sort();
const near=(a,b,eps=1e-5,msg='')=>assert.ok(Math.abs(a-b)<eps,msg+' '+a+' vs '+b);

test('Each 0.6/0.7 overview and entrance uses its own pinned source, drawable mesh and camera',async()=>{
  const {exteriorFile,exteriorData,exteriorScene,exteriorPose,exteriorMesh}=await js('site-v060');
  const {closeViews}=await js('site-v060');
  for(const [key,row] of Object.entries(refs.sites))assert.equal(row.version,key==='bangbae_grand_xi'?'0.7.14':'0.7.11');
  assert.equal(refs.surveyed,false);
  assert.equal(names.length,9);
  for(const group of [closeViews,sources,data.lifts])assert.deepEqual(Object.keys(group).sort(),names);
  const seen=new Set();
  const signal=new AbortController().signal;
  for(const site of names){
    const source=sources[site],root=refs.sites[site];
    assert.equal(root.sourceSha256,source.modelSHA256);
    assert.match(source.archiveSHA256,/^[a-f0-9]{64}$/);
    for(const street of [true,false]){
      const file=exteriorFile(site,street);
      const raw=read(file);
      const r=street?root.street:root;
      assert.equal(file,'sites'+root.version.replaceAll('.','')+'/'+r.asset+'.bin');
      assert.equal(r.bytes,raw.length);
      assert.equal(r.assetSha256,sha(raw));
      assert.ok(!seen.has(r.assetSha256));
      seen.add(r.assetSha256);
      const prepared=await exteriorData(async(path,s,binary)=>{
        assert.equal(path,file);assert.equal(s,signal);assert.equal(binary,true);return raw;
      },site,signal,street);
      const scene=exteriorScene(prepared,{site,street});
      const {geometry:g,userData:m}=scene.model;
      assert.equal(m.sha256,source.modelSHA256);
      assert.equal(m.version,root.version);
      assert.equal(m.triangles,r.triangles);
      assert.ok(r.triangles>1000&&r.triangles<=root.sourceTriangles);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      assert.equal(p.count,g.attributes.color.count);
      assert.equal(g.attributes.normal.count,p.count);
      assert.ok(g.attributes.normal.array.every(Number.isFinite));
      assert.ok(g.attributes.normal.array.some(x=>Math.abs(x)>.4));
      if(street)for(const [k,v] of Object.entries(closeViews[site]))assert.deepEqual(r[k],v);
      assert.equal(g.index.count,3*r.triangles);
      assert.ok(g.index.array.every(i=>i<p.count));
      assert.ok(!g.boundingBox.isEmpty());
      for(const side of [0,1])for(const ratio of [.63,1.75]){
        const a=exteriorPose(scene,0,side,ratio);
        const b=exteriorPose(scene,1,side,ratio);
        assert.ok(a.eye.distanceTo(b.eye)>.01);
        assert.ok(a.eye.clone().sub(a.center).cross(b.eye.clone().sub(b.center)).z>0);
        if(side)assert.ok(a.d>b.d||a.d===b.d);
        else assert.ok(a.d<=b.d);
      }
      assert.throws(()=>exteriorMesh(prepared,site,!street),/Wrong site/);
      assert.throws(()=>exteriorMesh(prepared.slice(0,-8),site,street),/Incomplete/);
      g.dispose();scene.model.material.dispose();
    }
  }
  assert.equal(seen.size,18);
  assert.throws(()=>exteriorFile('../missing'));
  assert.match(read('sites060/credits.txt').toString(),/OpenStreetMap contributors/);
});

test('Ten unique, centred catalogue GLBs retain scale, mass and axis-specific tilt',async()=>{
  const {Box3,Group}=await js('three.module.min');
  const {packageSize,footprint,SKIN}=await js('transfer-v1225');
  const {productGeometry}=await js('catalog-v123');
  assert.deepEqual(data.products.map(p=>p.id),[34,42,38,57,96,63,89,47,10,76]);
  assert.equal(data.autonomousClaim,false);
  assert.equal(Object.keys(data.trials).length,20);
  assert.ok(Object.values(data.trials).every(q=>q.partial||q.failure));
  const shapes=new Set();
  for(const p of data.products){
    const d=packageSize(p);
    assert.ok(p.kg>0&&p.kg<=200);
    assert.ok(['original_net','matched_sku'].includes(p.massSource));
    const ref=JSON.parse(read('v126/catalog.json')).products.find(x=>x.primary&&x.sku===p.sku&&x.id===p.id);
    assert.ok(ref&&!ref.mass_is_estimate&&ref.mass_kg===p.kg);
    const raw=read('v124/catalog/'+p.id+'.bin');
    shapes.add(sha(raw));
    const g=productGeometry(bytes(raw),p.origin);
    const h=new Box3().setFromObject(g);
    [h.min,h.max].forEach((v,i)=>v.toArray().forEach((x,j)=>near(x,(2*i-1)*p.mm[j]/2000,2e-6,p.code)));
    const tilt=new Group();
    g.rotation.z=d.turn?Math.PI/2:0;tilt.add(g);
    for(const phase of [0,.17,.5,.87,1]){
      const theta=(d.roll||d.pitch)?phase*Math.PI/2:0;
      tilt.rotation.set(d.roll?-theta:0,d.pitch?theta:0,0);
      const r=footprint(d,theta);
      tilt.position.z=r.h/2;
      const envelope=new Box3().setFromObject(tilt);
      assert.ok(envelope.min.z>=-1e-5&&envelope.max.z<=r.h+1e-5);
      assert.ok(envelope.max.x<=r.l/2+1e-5&&envelope.max.y<=r.w/2+1e-5);
      assert.ok(r.h+.212+Math.max(d.wrap,SKIN)<2.69);
      if(phase===1){
        assert.ok(r.l<d.x&&r.w<d.y);
        near(r.h,d.height);
      }
    }
    const img=read('v1225/'+p.id+'.webp');
    assert.equal(img.toString('ascii',8,12),'WEBP');
  }
  assert.equal(shapes.size,10);
  for(const kg of [undefined,0,NaN,201])assert.throws(()=>packageSize({...data.products[0],kg}));
});

// Compute bounds of one drawn prototype, not the shared truck buffer.
function localBox(T,g){
  if(g.userData.testBounds)return g.userData.testBounds;
  const {start,count}=g.drawRange,b=new T.Box3(),vec=new T.Vector3();
  const p=g.attributes.position;
  const end=Math.min(start+count,g.index?.count??p.count);
  for(let i=start;i<end;i++)b.expandByPoint(vec.fromBufferAttribute(p,g.index?.getX(i)??i));
  g.userData.testBounds=b;
  return b;
}

test('Truck headroom is recomputed from the rear-only poses and the dock clears the deployed Bongo lift',async()=>{
  const T=await js('three.module.min');
  const {buildTruck}=await js('truck-v122');
  const {fleet,rearMotion}=await js('move-v123');
  const {roof,truckIDs,REAR,BERTH,TRAY_HALF,SILL_DROP,STAGE_GAP,truckFits}=await js('transfer-v1225');
  for(const [j,id] of truckIDs.entries()){
    const spec=fleet[id],model=buildTruck(packed('v124/'+id));
    const move=rearMotion(model,spec.sill);
    let maxReach=0;
    const m=new T.Matrix4();
    for(let k=0;k<=20;k++){
      move(k/20);
      model.truck.updateMatrixWorld(true);
      let ceiling=Infinity,floor=-Infinity,inset=-Infinity;
      for(const obj of model.truck.children){
        const g=localBox(T,obj.geometry);
        for(let i=0;i<obj.count;i++){
          obj.getMatrixAt(i,m);
          const b=g.clone().applyMatrix4(m.premultiply(obj.matrixWorld));
          const a=b.min,c=b.max;
          maxReach=Math.max(maxReach,c.x-spec.sill);
          if(a.y>=.45||c.y<=-.45||c.x<spec.sill-2.61)continue;
          if(k===20){
            if(c.z<spec.deck+.15)floor=Math.max(floor,c.z-spec.deck);
            else ceiling=Math.min(ceiling,a.z-spec.deck);
          }
          if(a.x<spec.sill-1.52&&c.x>=spec.sill-1.52&&c.z<spec.deck+.06)inset=Math.max(inset,c.z-spec.deck);
        }
      }
      near(inset,-SILL_DROP,.0006,id);
      if(k===20){
        near(ceiling,roof[j],.0006,id);
        assert.ok(floor<.002 && floor<STAGE_GAP-.025);
      }
    }
    assert.equal(truckFits({required:1.1},j),j!==1);
    if(j===1)near(maxReach,1.885,.002,id);
    assert.ok(REAR+maxReach<BERTH-TRAY_HALF-.025,id+' reach '+maxReach);
  }
});

// Clip each rotated part's box to the space at and above the trolley underside.
// A world AABB alone reports a spurious collision along the full diagonal rail.
function beyondDeck(T,instance,b,pose,h){
  const corners=[];
  for(let i=0;i<8;i++)corners.push(new T.Vector3(
    (i&1?b.max:b.min).x,(i&2?b.max:b.min).y,(i&4?b.max:b.min).z
  ).applyMatrix4(instance).sub(pose));
  let x=-Infinity;
  for(let i=0;i<8;i++){
    const p=corners[i];
    if(p.z<h)continue;
    x=Math.max(x,p.x);
    for(const bit of [1,2,4]){
      const q=corners[i^bit];
      if(q.z<h)x=Math.max(x,p.x+(h-p.z)*(q.x-p.x)/(q.z-p.z));
    }
  }
  return x;
}

test('The flat bay supports both ladder chassis and their stabilisers clear of the displayed curbs',async t=>{
  const T=await js('three.module.min');
  const {ladderStation}=await js('move-v123');
  const {loadingApron}=await js('cargo-v1225');
  const simple={paint:name=>name,box(parent,pos,dims,material,name){
    const o=new T.Object3D();o.position.fromArray(pos);o.scale.fromArray(dims);o.name=name||'';parent.add(o);return o;
  }};
  const unit=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5));
  for(const id of ['06','07']){
    const station=ladderStation(packed('v125/ladder-'+id));
    const yard=loadingApron({scene:new T.Scene()},simple,station.loadX);
    yard.updateMatrixWorld(true);
    const bounds=o=>unit.clone().applyMatrix4(o.matrixWorld);
    const pad=bounds(yard.getObjectByName('service-pad'));
    const curbs=yard.children.filter(o=>o.name==='service-curb').map(bounds);
    assert.equal(curbs.length,2);
    near(pad.max.z,0);
    const oldCurb=new T.Box3(new T.Vector3(station.loadX-7.39,-34.14,0),new T.Vector3(station.loadX-5.29,15.66,.128));
    const m=new T.Matrix4(),v=new T.Vector3();
    let hits=0,affected=0,gap=Infinity,grounds=0,checked=0;
    for(let j=0;j<=10;j++){
      station.sample(j/10);
      station.group.updateMatrixWorld(true);
      station.group.traverse(mesh=>{
        if(!mesh.isInstancedMesh)return;
        const bounds=localBox(T,mesh.geometry);
        for(let k=0;k<mesh.count;k++){
          mesh.getMatrixAt(k,m);m.premultiply(mesh.matrixWorld);
          const hull=bounds.clone().applyMatrix4(m);
          if(hull.min.z>.128)continue;
          for(const curb of curbs){
            const clearance=Math.max(curb.min.x-hull.max.x,hull.min.x-curb.max.x);
            gap=Math.min(gap,clearance);
            assert.ok(clearance>.2,'raised curb under truck '+id);
          }
          const g=mesh.geometry,{start,count}=g.drawRange,pos=g.attributes.position;
          const end=Math.min(start+count,g.index?.count??pos.count);
          let touched=false;
          for(let i=start;i<end;i++){
            v.fromBufferAttribute(pos,g.index?.getX(i)??i).applyMatrix4(m);
            if(v.z>.128)continue;
            assert.ok(v.z>=pad.max.z-1e-5&&v.x>=pad.min.x&&v.x<=pad.max.x&&v.y>=pad.min.y&&v.y<=pad.max.y);
            checked++;
            if(v.z<1e-5)grounds++;
            if(v.z>1e-5&&oldCurb.containsPoint(v)){hits++;touched=true;}
          }
          if(touched&&j===5)affected++;
        }
      });
    }
    assert.ok(hits&&affected&&grounds&&checked);
    t.diagnostic(JSON.stringify({id,poses:11,checked,minimumHorizontalGapMM:Math.floor(gap*1000),originalPartsWithInteriorVertexAtHalfStroke:affected}));
  }
});

test('Each ladder overview frames the empty carriage and ground supports. The load stays indoors',async t=>{
  const T=await js('three.module.min');
  const {ladderStation,fleet}=await js('move-v123');
  const {planTransfer,truckIDs,TOP,BAY}=await js('transfer-v1225');
  const {transferShot}=await js('cargo-v1225');
  let views=0,points=0,minV=1,maxV=0,faces=0;
  for(const id of ['06','07']){
    const station=ladderStation(packed('v125/ladder-'+id));
    const feet=[];
    station.sample(.5);
    station.group.updateMatrixWorld(true);
    station.group.traverse(mesh=>{
      if(!mesh.isInstancedMesh)return;
      const bounds=localBox(T,mesh.geometry),m=new T.Matrix4();
      for(let k=0;k<mesh.count;k++){
        mesh.getMatrixAt(k,m);m.premultiply(mesh.matrixWorld);
        const hull=bounds.clone().applyMatrix4(m);
        if(hull.min.z<.006)feet.push(new T.Vector3(hull.min.x,hull.min.y,0),new T.Vector3(hull.max.x,hull.max.y,0));
      }
    });
    assert.ok(feet.length);
    for(const product of data.products){
      const plan=planTransfer({product,station,from:'eunma',to:'apgujeong',lifts:data.lifts,
        truckIndex:4,deck:fleet[truckIDs[4]].deck,roadMetres:4100});
      for(const c of plan.chapters.filter(ch=>ch.action.endsWith('_ladder'))){
        // A tilted mattress viewed end-on appeared to vanish against the glass.
        // The long side is parallel to the Y axis along the complete lift.
        for(let i=0;i<21;i++){
          const moving=plan.at(c.time+c.seconds*(.02+.96*i/20));
          const eye=transferShot(moving,plan);
          assert.equal(moving.special,'ladder');
          near(moving.z,TOP);near(moving.x,BAY);near(moving.y,1.50);
          assert.ok(moving.ladderFocus&&moving.ladderFocus.z>3);
          assert.ok(Math.abs(Math.cos(eye.az)*Math.cos(eye.el))>.47,'Load viewed edge on');
          assert.ok(Math.sin(eye.az)<-.7,'Boom must remain to the left');
          faces++;
        }
        const p=plan.at(c.time+c.seconds*.5),shot=transferShot(p,plan);
        const {distance,az,el,focus}=shot;
        for(const aspect of [370/335,760/440]){
          const camera=new T.PerspectiveCamera(38,aspect,.04,150);
          camera.up.set(0,0,1);
          camera.position.copy(focus).addScaledVector(
            new T.Vector3(Math.cos(az)*Math.cos(el),Math.sin(az)*Math.cos(el),Math.sin(el)),distance);
          camera.lookAt(focus);
          camera.updateMatrixWorld();
          const sample=[...feet];
          for(const dx of [-.5,.5])for(const dy of [-.7,.7]){
            sample.push(new T.Vector3(p.ladderFocus.x+dx,p.ladderFocus.y+dy,p.ladderFocus.z),
                        new T.Vector3(BAY+dx,p.y+dy,p.z+plan.dims.z));
          }
          for(const v of sample){
            const a=v.clone().project(camera),f=.5-.5*a.y;
            minV=Math.min(minV,f);maxV=Math.max(maxV,f);
            assert.ok(Math.abs(a.x)<.9&&a.z<1&&f>.14&&f<.855,id+' in '+c.action+' '+f);
            points++;
          }
          views++;
        }
      }
    }
  }
  assert.ok(views>=8&&points>views);
  t.diagnostic(JSON.stringify({views,points,faces,minV,maxV}));
});

test('Both moving ladder trays stay clear of native rails, handrails and wings at 51 carriage positions',async t=>{
  const T=await js('three.module.min'),{model}=await js('mechanics-v125');
  const {ladderStation}=await js('move-v123');
  const {TRAY_HALF}=await js('transfer-v1225');
  for(const id of ['06','07']){
    const data=packed('v125/ladder-'+id);
    const station=ladderStation(data),{doc}=model(data);
    let reach=-Infinity,top=-Infinity,rails=0,parts=0;
    const m=new T.Matrix4();
    for(let j=0;j<=50;j++){
      const q=station.sample(j/50),origin=new T.Vector3(q.x,q.y,q.z);
      const group=station.group;group.updateMatrixWorld(true);
      group.children[0].children.forEach((joint,i)=>{
        const name=doc.nodes[doc.nodes[0].children[i]].name;
        const rail=name.startsWith('rail');
        if(!rail&&!['apron','carry','wingL','wingR'].includes(name))return;
        for(const mesh of joint.children){
          const box=localBox(T,mesh.geometry);
          for(let k=0;k<mesh.count;k++){
            mesh.getMatrixAt(k,m);m.premultiply(mesh.matrixWorld);
            if(rail){
              reach=Math.max(reach,beyondDeck(T,m,box,origin,-.21));rails++;
            }else{
              const b=box.clone().applyMatrix4(m);
              top=Math.max(top,b.max.z-q.z);parts++;
              b.translate(origin.clone().negate());
              if(b.max.x> -1.392&&b.min.x<-.636&&b.max.y>-.452&&b.min.y<.452&&
                  (b.min.y<-.372||b.max.y>.372))assert.ok(b.max.z<=-.14+1e-5,name);
            }
          }
        }
      });
    }
    assert.ok(rails&&parts&&Number.isFinite(reach)&&Number.isFinite(top));
    assert.ok(-TRAY_HALF-reach>.025);
    assert.ok(-.068-top>.005);
    t.diagnostic(id+' minimum sampled rail bound '+((-TRAY_HALF-reach)*1000).toFixed(1)+' mm, deck gap '+((-.068-top)*1000).toFixed(1)+' mm');
  }
});

test('All 720 choices plus 72 bed cases use audited R2 cycles, explicit gaps and crew-secured stances',async t=>{
  const {planTransfer,packageSize,truckIDs,TOP,ROOM,BAY,DOOR,HEADER,MARGIN,CARRY,REST,BERTH,
    REAR,PARK,roof,STAGE_GAP,truckFits,bedSet}=await js('transfer-v1225');
  const {ladderStation,fleet}=await js('move-v123');
  const stations=['06','07'].map(id=>ladderStation(packed('v125/ladder-'+id)));
  let combinations=0,nominal=0,skipped=0,frames=0;
  const modes=new Map(),stages=new Set();
  for(const product of [...data.products,bedSet]){
    const d=packageSize(product);
    assert.ok(d.minimumTruck>=0);
    assert.ok(d.x<=2.81-2*MARGIN&&d.y<=DOOR-2*MARGIN&&d.z<=HEADER-MARGIN);
    assert.ok(Math.hypot(d.x,d.y)/2+MARGIN<2.05);
    for(const from of names)for(const to of names)if(to!==from){
      combinations++;
      const args={from,to,product,lifts:data.lifts,roadMetres:7992};
      for(const [truckIndex,id] of truckIDs.entries()){
        const deck=fleet[id].deck;
        const run=station=>planTransfer({...args,truckIndex,deck,station});
        if(!truckFits(d,truckIndex)){
          assert.throws(()=>run(stations[0]),/Truck headroom/);
          skipped++;continue;
        }
        const first=run(stations[0]);
        const key=first.ends.map(e=>e.method).join('/');
        const window=key.includes('window');
        if(window)assert.throws(()=>run(undefined),/station/);
        for(const station of (window?stations:[null])){
          const plan=run(station);
          nominal++;
          const {chapters:c,duration,at}=plan;
          assert.equal(plan.scope,'kinematic_reference');assert.equal(plan.autonomousClaim,false);
          assert.equal(plan.version,'1.2.25');
          near(plan.deck,deck+STAGE_GAP);assert.ok(d.z+plan.deck-deck+MARGIN<=roof[truckIndex]+1e-7);
          modes.set(key,(modes.get(key)||0)+1);
          const seq=c.map(s=>s.action);
          assert.equal(new Set(seq).size,seq.length);
          assert.equal(seq[0],'out_inspect');assert.equal(seq.at(-1),'in_finish');
          let j=-1;
          for(const required of ['out_door','out_hall','openTruck','deploy','out_dock',
            'couple','raiseRig','nose','load','advance','rearSupport','park','secure','closeTruck','depart','originStreet','originSite','road',
            'destinationSite','destinationStreet','arrive','reopenTruck','unload','legsBack','rollBack','legsFront',
            'retreat','setDown','uncouple','in_dock','retrieve','shutTruck','in_hall','in_door','in_finish']){
            const n=seq.indexOf(required);assert.ok(n>j,required);j=n;
          }
          for(const [idx,prefix] of ['out_','in_'].entries()){
            const e=plan.ends[idx],lift=e.method==='lift';
            assert.equal(lift,e.margin+1e-8>=MARGIN);
            for(const s of ['lift','request','board','leave'])assert.equal(seq.includes(prefix+s),lift);
            for(const s of ['window','ladder','gap'])assert.equal(seq.includes(prefix+s),!lift);
            assert(!seq.some(a=>/_(approach|strap|raise|unlock|tilt|support|place|unstrap|withdraw)$/.test(a)));
            assert.equal(plan.handoff,'manual_both_ends');
          }
          const start=at(0),finish=at(duration);
          near(start.x,BAY-4.8);near(finish.x,BAY+4.8);
          for(const p of [start,finish]){
            near(p.y,ROOM);near(p.z,TOP);near(p.yaw,0);near(p.rise,CARRY);near(p.cradle,0);
            near(p.strap,1);near(p.insert,1);near(p.tilt,d.pitch||d.roll?Math.PI/2:0);near(p.body.h,d.height);
          }
          for(const s of c){
            const {action,time,seconds}=s;
            stages.add(action);
            assert.ok(seconds>0);
            const now=at(time);
            assert.equal(now.action,action);
            const e=plan.ends[now.side];
            // Frame changes are declared cuts, never a driven vertical interpolation.
            if(action!=='destinationSite'&&at(time-1e-6).special!=='break'){
              const prev=at(time-1e-6);
              for(const k of ['x','y','z','tilt','yaw','rise','truckY','strap','insert','doors','cabin'])
                if(Math.abs(now[k]-prev[k])>.00002)assert.fail(action+'/'+k+' '+(now[k]-prev[k]));
            }
            let prevY=now.y;
            for(const f of [.04,.49,.96]){
              const p=at(time+seconds*f);frames++;
              if(![p.x,p.y,p.z,p.yaw,p.rise,p.tilt,p.cabin,p.module.z,p.module.x].every(Number.isFinite))assert.fail(action);
              near(p.rise,CARRY);near(p.tilt,start.tilt);near(p.body.h,d.height);
              assert.ok(p.insert===1&&p.strap===1&&p.cradle===0);
              assert(!p.straps&&!p.thread&&p.special!=='webbing');
              if(/_(turn|hall|door|level|turnDock|request|window|ladder|lift|board|leave)$/.test(action)){
                near(p.rise,CARRY);near(p.body.h,d.height);assert.ok(p.strap===1&&p.insert===1);
              }
              if(/_(board|leave)$/.test(action)){
                assert.equal(p.doors,1);
                near(p.cabin,p.z);near(p.x,BAY);near(p.yaw,-Math.PI/2);
              }
              if(action.endsWith('_lift')){
                near(p.cabin,p.z);near(p.y,-.12-e.lift.car[1]/2);near(p.doors,0);
              }
              if(action.endsWith('_ladder')){
                const q=station.sample(p.sled);
                near(p.ladderFocus.x,q.x-1.62);near(p.ladderFocus.z,q.z-.142);
                near(p.y,1.50);near(p.z,TOP);
              }
              if(['load','unload'].includes(action)){
                near(p.rear,1);assert.ok(p.attached);near(p.z,p.module.cz);near(p.y,REAR-p.module.cx);
                assert.ok(Math.abs(p.z-plan.deck)<.004);
                if(action==='unload')assert.ok(p.y>prevY);
                assert.ok(p.module.ground+p.module.deck>1400);
              }
              if(['depart','arrive'].includes(action)){
                near(p.rear,0);near(p.secure,1);near(p.y-p.truckY,REAR-p.module.cx);near(p.module.cx,PARK,.003);
                assert.ok(p.y<prevY);
              }
              prevY=p.y;
            }
          }
        }
      }
    }
  }
  assert.equal(combinations,792);
  assert.equal(modes.size,4);assert.ok(skipped>0);
  t.diagnostic(combinations+' directions with items, '+nominal+' compatible vehicle combinations, '+skipped+' truck mismatches, '+frames+' samples, '+stages.size+' chapters');
});

test('Groups cannot silently reuse a missing site, an invalid truck or a nonexistent route',async()=>{
  const {planTransfer}=await js('transfer-v1225');
  const args={product:data.products[2],lifts:data.lifts,from:'eunma',to:'towerpalace',truckIndex:0,deck:.835,roadMetres:1234};
  assert.ok(planTransfer(args).duration>0);
  for(const change of [{to:'eunma'},{to:'unknown'},{to:''},{from:''},{roadMetres:NaN},{roadMetres:0},{truckIndex:-1},{deck:undefined}])
    assert.throws(()=>planTransfer({...args,...change}));
});
