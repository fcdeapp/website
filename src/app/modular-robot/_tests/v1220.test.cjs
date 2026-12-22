/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {test}=require('node:test');
const {gunzipSync,unzipSync}=require('node:zlib');

const pub=path.resolve(__dirname,'../../../../public/modular-robot');
const assets='../../../../public/modular-robot/';
const journey=path.join(pub,'journey');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=name=>JSON.parse(readFileSync(path.join(journey,name),'utf8'));
const lifts=json('v1220/lifts.json');
const states=json('v1220/state-finishes.json');
const v1219=require('../_data/v1219.json');
const seoul=require('../_data/seoul1220.json');
const releases=require('../_data/sites1220.json');

function finishTable() {
  const table={};
  for(const pack of ['base','fr','la','tv','cab','table','chair','final']) {
    const buffer=readFileSync(path.join(journey,'v124/catalog/finish-'+pack+'.bin'));
    const n=buffer.readUInt32LE(0);
    Object.assign(table,JSON.parse(buffer.subarray(4,4+n).toString('utf8')));
  }
  return table;
}

function header(file) {
  const raw=gunzipSync(readFileSync(file));
  const n=raw.readUInt32LE(0);
  return JSON.parse(raw.subarray(4,4+n).toString('utf8'));
}

test('each destination draws its own lift, and only the Tower Palace model car takes the cradle',()=>{
  assert.equal(Object.keys(lifts.sites).length,9);
  const rig=v1219.lifts.bedRigs.cradle_1218;
  assert.deepEqual([lifts.cradle.length,lifts.cradle.width,lifts.cradle.height],[rig.length,rig.width,rig.height]);
  for(const [site,lift] of Object.entries(lifts.sites)) {
    const row=v1219.lifts.sites.find(r=>r.site===site);
    assert.ok(row,site);
    assert.deepEqual(lift.car,[row.model.car_width_m,row.model.car_depth_m,row.model.car_height_m],site);
    assert.deepEqual(lift.door,[row.model.door_width_m,row.model.door_height_m],site);
    assert.equal(lift.cradleFits,row.bed.cradle_1218,site);
    assert.equal(lift.cradleFits,site==='towerpalace',site);
    assert.equal(lift.grade,'D',site+' is a model measurement, not a survey');
    // A car the cradle fits must be deeper than the cradle with the 25 mm margins.
    if(lift.cradleFits)assert.ok(lift.car[1]>=lifts.cradle.length+2*lifts.margin_m,site);
    else assert.ok(lift.car[1]<lifts.cradle.length+2*lifts.margin_m||lift.door[1]<lifts.cradle.height+lifts.margin_m,site);
  }
});

test('the move timeline boards only where the cradle fits, and hands off elsewhere',async()=>{
  const {ladderStation,transfer,fleet,liftGeometry}=await import(assets+'move-v123.js');
  const station=ladderStation(new Uint8Array(unzipSync(readFileSync(path.join(journey,'v125/ladder-07.bin')))).buffer);
  const pose={x:3,y:4,z:12,yaw:0,axis:1.005,roll:90};
  const spec=fleet['03_mighty_24_high'];
  assert.deepEqual(liftGeometry(),{w:2,d:2.22,h:2.28,dw:1.3,dh:2.15,fits:true,profiled:false},'no profile keeps the earlier car');
  const atEnd=(route,action,which=0)=>{
    const segments=route.segments.filter(s=>s.action===action);
    const s=segments[which];
    return route.at(s.time+s.seconds-1e-6);
  };
  for(const site of Object.keys(lifts.sites)) {
    const lift=lifts.sites[site],route=transfer(pose,{...pose,z:3.2},[10,12],spec,station,site,lift);
    const actions=route.segments.map(s=>s.action);
    for(const a of ['board','doors','elevator','exit'])assert.ok(actions.includes(a),site+' '+a);
    const boarded=atEnd(route,'board',1),ride=atEnd(route,'elevator'),out=atEnd(route,'exit',0);
    const doorLine=-46+8.858239+3.62-1.32;   // landingDoorY of move-v123.js
    if(lift.cradleFits) {
      assert.ok(boarded.y>doorLine&&boarded.showLoad>1-1e-3,site+' rides in the car');
    }else{
      assert.ok(boarded.y<doorLine-1.4,site+' stops a load length short of the doors');
      assert.ok(boarded.showLoad<1e-3,site+' leaves the scene for the handoff');
      assert.ok(ride.showLoad<1e-3,site+' is not drawn in the car');
      assert.ok(out.showLoad>1-1e-3,site+' returns at the upper landing');
      assert.ok(out.y<doorLine,site+' returns outside the car');
    }
    assert.ok(Math.abs(ride.cabin-3.2)<1e-6,site+' car rises one storey');
  }
});

test('H1 follows a continuous, speed-limited boarding and exit track at every destination',async()=>{
  const {transfer,placeArrival}=await import(assets+'move-v123.js');
  const start={x:3,y:4,z:12,yaw:0,axis:1.005,roll:90};
  const doorY=-46+8.858239+3.62-1.32;
  const delta=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  for(const [site,lift] of Object.entries(lifts.sites)){
    const record=json('v1220/routes/'+site+'.json'),placed=placeArrival(record);
    const [x,y]=placed.path.at(-1);
    const route=transfer(start,{...start,x,y,z:3.2},[9,9],undefined,undefined,site,lift,placed.path,{upper:[]});
    const stages=route.segments;
    const ride=stages.find(s=>s.action==='elevator'),leave=stages.find(s=>s.action==='exit');
    assert.equal(ride.from.cabin,0,site);
    assert.equal(ride.to.cabin,3.2,site);
    assert.ok(ride.guide.y>doorY,site);
    assert.ok(Math.abs(ride.guide.x+4.95)<1e-9,site);
    assert.equal(ride.guide.z,ride.from.cabin,site);
    assert.equal(ride.nextGuide.z,ride.to.cabin,site);
    assert.equal(ride.guide.yaw,ride.nextGuide.yaw,site);
    assert.equal(leave.guide.z,3.2,site);
    for(const s of stages.filter(s=>s.guide)){
      const a=route.at(s.time-1e-5).helper,b=route.at(s.time+1e-5).helper;
      if(a?.visible&&b?.visible){
        assert.ok(delta(a,b)<.00005,site+' '+s.action+' position');
        assert.ok(Math.abs(Math.sin((a.yaw-b.yaw)/2))<.00005,site+' '+s.action+' heading');
      }
      const t=s.time+s.seconds/2,dt=Math.min(.001,s.seconds/4);
      const p=route.at(t-dt).helper,q=route.at(t+dt).helper;
      if(!p.visible||!q.visible){
        assert.ok(['levelGap','entryGap'].includes(s.action),site+' unexpected handoff');
        continue;
      }
      assert.ok(delta(p,q)/(2*dt)<1.001,site+' '+s.action+' speed');
      const angularSpeed=Math.abs(Math.atan2(Math.sin(q.yaw-p.yaw),Math.cos(q.yaw-p.yaw)))/(2*dt);
      assert.ok(angularSpeed<1.651,site+' '+s.action+' angular speed');
    }
  }
});

test('arrival routes place each site and rotated bedroom together and label their source',async()=>{
  const {placeArrival,roomRecord}=await import(assets+'move-v123.js');
  const {planBedroomEntry}=await import(assets+'bedroom-entry.js');
  const {Group}=await import(assets+'three.module.min.js');
  const meta=json('v125/replay.json'),paths=new Set();
  let grid=0;
  for(const site of Object.keys(lifts.sites)){
    const route=json('v1220/routes/'+site+'.json'),placed=placeArrival(route);
    assert.equal(route.site,site);
    assert.ok(route.rows.length>0);
    if(route.source.kind==='grid'){
      grid++;
      assert.ok(route.source.clearance_m<route.source.cradle_half_width_m,site);
    }else{
      assert.equal(route.source.kind,'stored',site);
      assert.ok(Number.isInteger(route.source.item),site);
    }
    paths.add(JSON.stringify(placed.path));
    const input=readFileSync(path.join(journey,'v125',site+'.bin'));
    const frames=input.buffer.slice(input.byteOffset,input.byteOffset+input.byteLength);
    const record=roomRecord(frames,null,meta.cases[site],1,placed);
    const [x,y]=placed.path.at(-1);
    assert.ok(Math.hypot(record.endpoint.x-x,record.endpoint.y-y)<.06,site);
    const bodies=()=>Array.from({length:16},()=>new Group());
    const a=bodies(),b=bodies();
    record.sample(a,record.duration);
    planBedroomEntry(record,frames).sample(b,0);
    for(let i=1;i<16;i++){
      assert.ok(a[i].position.distanceTo(b[i].position)<1e-6,site+' position '+i);
      assert.ok(a[i].quaternion.angleTo(b[i].quaternion)<1e-6,site+' rotation '+i);
    }
  }
  assert.equal(paths.size,9);
  assert.equal(grid,2);
});

test('a blocked modeled corridor stops or hands off the load before entering that stretch',async()=>{
  const {transfer}=await import(assets+'move-v123.js');
  const start={x:3,y:4,z:12,yaw:0,axis:1.005,roll:90};
  const [x,y]=[-4.95,-35.741761];
  const route=transfer(start,{...start,x:x+8,y,z:3.2},[9,9],undefined,undefined,'eunma',lifts.sites.eunma,
    [[x,y],[x+8,y]],{upper:[],canCarry:p=>p.x<x+2||p.x>x+4});
  assert.equal(route.corridorBlocked,true);
  assert.ok(route.segments.some(s=>s.action==='corridorStop'));
  assert.ok(route.segments.some(s=>s.action==='corridor'&&s.from.x>x+4&&s.to.x===x+8),'continues on a later clear portion');
  for(const s of route.segments.filter(s=>s.from.arrivalFloor)){
    for(let i=0;i<128;i++){
      const p=route.at(s.time+s.seconds*i/128);
      if(p.showLoad>0)assert.ok(p.x<x+2||p.x>x+4,'the load remains outside the blocked stretch while visible');
    }
  }
});

test('the kerb scene keeps H1 clear of the platform, ramp and truck and names its groups apart',()=>{
  const source=readFileSync(path.join(pub,'move-v123.js'),'utf8');
  assert.equal(source.match(/name='move-equipment'/g).length,1,'one equipment group');
  assert.equal(source.match(/name='move-room'/g).length,1,'rooms are not called equipment');
  assert.match(source,/const H1_RADIUS=\.41,H1_STAND_CLEAR=\.15;/);
  assert.match(source,/destStandOff=Math\.abs\(initWalkUx\)\*1\.4\+Math\.abs\(initWalkUy\)\*1\.42\+H1_RADIUS\+H1_STAND_CLEAR/);
  assert.doesNotMatch(source,/Math\.hypot\(initWdx,initWdy\)\|\|1/,'the zero-length fallback is gone');
  assert.match(source,/unloadSolids\(p\)/);
  assert.match(source,/reason:'truck'/);
  assert.match(readFileSync(path.join(pub,'journey-viewer.js'),'utf8'),/move-v123\.js\?v=1225&fix=arrival/);
});

test('alternate product states take the finish names of their item',()=>{
  const catalog=json('v126/catalog.json'),table=finishTable();
  assert.equal(states.counts.states,catalog.products.length);
  assert.equal(states.counts.matched+states.counts.unmatched,states.counts.colours);
  assert.ok(states.counts.unmatched<=4);
  for(const p of catalog.products) {
    const s=states.states[p.key];
    assert.ok(s,p.key);
    assert.equal(s.item,p.id);
    assert.equal(sha(readFileSync(path.join(journey,'v126/'+p.key+'.bin'))),s.sha256,p.key);
    for(const [r,g,b,name] of s.finishes) {
      if(name===null)continue;
      assert.ok(table[name],p.key+' '+name);
      assert.deepEqual(table[name].rgb,[r,g,b],p.key+' '+name);
    }
  }
  const names=new Set(states.states.F043_washer_open.finishes.map(r=>r[3]));
  for(const name of ['la_glass','la_spaceblack','la_stainless','la_rubber'])assert.ok(names.has(name),name);
});

test('glazing transmits, displays stay opaque and dark lacquer reflects',async()=>{
  const {productFinish}=await import(assets+'catalog-finish.js');
  const table=finishTable();
  const make=name=>productFinish({name,pbrMetallicRoughness:{roughnessFactor:table[name].roughness,baseColorFactor:[0,0,0,1]}},{...table[name],map:null});
  const glass=make('la_glass'),display=make('la_display'),black=make('la_spaceblack'),white=make('la_white'),steel=make('la_steel');
  assert.equal(glass.userData.finish,'glazing');
  assert.ok(glass.transmission>.8&&glass.thickness>0&&glass.attenuationDistance>0);
  assert.equal(display.userData.finish,'opaque-glass');
  assert.equal(display.transmission,0);
  assert.equal(black.userData.finish,'dark-lacquer');
  assert.ok(black.envMapIntensity>white.envMapIntensity&&black.clearcoat>.9);
  assert.equal(white.userData.finish,'coated');
  assert.ok(white.envMapIntensity<1);
  assert.equal(steel.userData.finish,'metal');
});

test('the Seoul 0.15.0 summary lowers the five corrected roofs and nothing else',()=>{
  const file=path.join(journey,'sites1220/seoul-v0150.bin');
  assert.equal(sha(readFileSync(file)),seoul.assetSha256);
  assert.deepEqual(header(file),{w:900,h:720,step:42});
  assert.deepEqual(seoul.deltas.map(d=>d.version),['0.10.0','0.11.0','0.12.0','0.13.0','0.14.0','0.15.0']);
  assert.deepEqual(seoul.deltas.filter(d=>d.changes_overview).map(d=>d.version),['0.13.0','0.14.0']);
  assert.ok(seoul.deltas.every(d=>d.zip_test&&(d.published_sha256===null||d.published_sha256===d.sha256)));
  assert.equal(seoul.buildings.length,5);
  assert.deepEqual(seoul.buildings.map(b=>b.roofVertices).sort((a,b)=>a-b),[4,4,6,12,12]);
  for(const b of seoul.buildings)assert.ok(b.topYNew<b.topYOld&&b.registeredHeightM<b.priorHeightM,b.name);
  assert.equal(seoul.against.sameTerrainLandCells,true);
  assert.ok(seoul.against.roofChanged>0&&seoul.against.roofChanged<50);
  assert.ok(seoul.against.roofChangeMaxM<0,'roofs only come down');
  const viewer=readFileSync(path.join(pub,'study-v126.js'),'utf8');
  assert.ok(viewer.includes("key==='seoul-v0150'"));
});

test('Bangbae shows the photo-based east gate and states what the north gate rests on',()=>{
  const meta=header(path.join(journey,'sites1220/gate-bangbae_grand_xi-east.bin'));
  assert.equal(meta.site,'bangbae_grand_xi-east');
  assert.equal(meta.version,'0.5.12');
  assert.equal(meta.surveyed,false);
  assert.deepEqual(meta.lanes,[]);
  assert.equal(meta.evidence.position_status,'PUBLIC_PLAN_REGISTERED_ESTIMATE');
  assert.equal(meta.evidence.gps_measured,false);
  assert.equal(meta.evidence.route_verified,false);
  assert.equal(meta.evidence.photo_published,'2025-03-18');
  assert.equal(meta.evidence.dimensions_measured,false);
  const kinds=meta.draws.map(d=>d[0]);
  for(const k of ['glass','metal','road','stone','paint'])assert.ok(kinds.includes(k),k);
  assert.match(readFileSync(path.join(pub,'entrance-v126.js'),'utf8'),/\['0\.5\.6','0\.5\.12'\]/);
  const names=readFileSync(path.resolve(__dirname,'../_data/siteNames.ts'),'utf8');
  assert.match(names,/bangbae_grand_xi:\["북측 차량 출입구 · 위치 GIS 추정 · 기둥·차단기·초소 가정 형상"/);
  assert.equal(releases.sites.bangbae_grand_xi.latest,'0.5.17');
  assert.equal(releases.sites.bangbae_grand_xi.checked.published_sha256_match,true);
  assert.equal(Object.keys(releases.sites).length,9);
});
