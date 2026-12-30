/* eslint-disable @typescript-eslint/no-require-imports -- Static release checks in Node. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const zlib=require('node:zlib');
const release=require('../_data/move1232a.json');
const study=require('../_data/review1232.json');
const hardware=require('../_data/hardware1231.json');
const pub=path.resolve(__dirname,'../../../../public/modular-robot');
const assets=path.join(pub,'journey/v1232a');
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const key=r=>r.src+'/'+r.dst;

test('the 72 routes retain delivery and stop objectives, including representative entrances',()=>{
  assert.equal(release.version,'1.2.32-a');
  assert.equal(release.complete,true);
  assert.equal(study.version,release.version);
  assert.equal(new Set(release.runs.map(key)).size,72);
  assert.equal(new Set(release.runs.map(r=>r.load)).size,7);
  assert.equal(release.runs.length,72);
  assert.deepEqual(release.tally,{delivered:50,stopped:22});
  const groups={};
  for(const r of release.runs){
    assert.notEqual(r.src,r.dst);
    assert.ok(r.matched,r.record);
    const result=study.preflight.status[key(r)][r.load];
    const bucket=[r.verdict,Boolean(r.place),result].join('/');
    groups[bucket]=(groups[bucket]||0)+1;
    assert.equal(r.verdict,r.expected==='stop'?'stopped':'delivered');
    if(r.expected==='stop'){
      assert.match(r.stage,/^(staging|apron_in)\//);
      assert.ok(r.place && (release.estates[r.src].stepped||release.estates[r.dst].stepped));
    }else{
      assert.equal(r.reason,'pass');
      assert.ok(r.gate.raise&&r.gate.lower&&r.placement_mm<=20);
    }
  }
  assert.deepEqual(groups,{'delivered/true/m':20,'delivered/false/s':22,'delivered/false/x':8,'stopped/true/x':22});
});

test('every published replay is one intact MuJoCo recording with the correct source and rig',async()=>{
  const {decode,verifyRig}=await import(path.join(pub,'record-v1230.js'));
  assert.deepEqual(fs.readdirSync(assets).filter(n=>!n.startsWith('.')).sort(),release.runs.map(r=>r.record+'.bin').sort());
  let maxMetres=0,maxRadians=0,count=0;
  for(const r of release.runs){
    const file=fs.readFileSync(path.join(assets,r.record+'.bin'));
    assert.equal(file.length,r.bytes);
    assert.equal(hash(file),r.digest);
    const raw=zlib.gunzipSync(file);
    const record=decode(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
    const {info}=record;
    assert.equal(info.version,release.version);
    assert.equal(info.source,release.source);
    assert.equal(info.name,r.record);
    assert.equal(info.src,r.src);
    assert.equal(info.dst,r.dst);
    assert.equal(info.kit,r.load);
    assert.equal(info.success,r.verdict==='delivered');
    assert.equal(info.halted,r.verdict==='stopped');
    assert.equal(info.seconds,r.seconds);
    assert.ok(Math.abs(info.frames*.1-info.seconds)<1e-5);
    assert.equal(info.metrics.slip_mm,r.slip_mm);
    assert.equal(info.metrics.bad_contacts,r.bad_contacts);
    assert.doesNotMatch(JSON.stringify(info),/\/Users\/|\/private\/|\/home\/|[\w.+-]+@[\w.-]+\.\w{2,}|https?:\/\//);
    const {n,metres,radians}=verifyRig(record);
    count+=n;maxMetres=Math.max(maxMetres,metres);maxRadians=Math.max(maxRadians,radians);
  }
  console.log('Replay checks', {count,maxMetres,maxRadians});
});

test('all 936 preflight combinations and final lift sizes are kept distinct from replay outcomes',()=>{
  const {limits,status,counts}=study.preflight;
  const rows=Object.values(status).flatMap(row=>Object.values(row));
  assert.equal(rows.length,936);
  assert.equal(rows.filter(x=>x==='x').length,counts.blocked);
  assert.equal(rows.filter(x=>x==='m').length,counts.measure_first);
  assert.equal(rows.filter(x=>x==='s').length,counts.survey_entrance);
  assert.deepEqual(counts,{blocked:724,measure_first:106,survey_entrance:106});
  for(const load of release.loads){
    const limit=limits[load.id];
    assert.equal(Math.round(limit.totalKg*10)/10,load.total);
    assert.equal(limit.liftDoorWidthMm,load.frame[1]+56);
    assert.equal(limit.liftDepthMm,load.frame[0]+115);
    for(const r of release.runs){
      const endpoints=[r.src,r.dst];
      const x=endpoints.some(i=>load.refused[i]?.length||release.estates[i].stepped);
      assert.equal(status[key(r)][load.id]==='x',x,key(r)+' '+load.id);
    }
  }
  let differences=0;
  for(const r of release.runs){
    const a=study.actual[key(r)];
    assert.ok(a.kg>0);
    [r.src,r.dst].forEach((site,k)=>{
      const expected=release.lifts[site];
      const [door,depth,width]=a.lifts[k];
      if(door!==expected.door||depth!==expected.depth||width!==expected.width)differences++;
    });
  }
  assert.equal(differences,0);
});

test('crossing pilots and driver rechecks have their own denominators, as do both physics engines',()=>{
  for(const g of Object.values(study.groups)){
    assert.equal(g.recorded,g.delivered+g.stopped+g.failed);
    assert.ok(g.matched<=g.recorded&&g.recorded<=g.planned);
  }
  assert.equal(Object.values(study.groups).reduce((x,g)=>x+g.planned,0),168);
  for(const {all,revised,clock,first,later} of study.crossings){
    const keys=s=>s.cases.map(c=>[c.id,c.direction,c.line,c.delay]).sort((a,b)=>a[0]-b[0]);
    assert.deepEqual(keys(all),keys(revised));
    assert.deepEqual(keys(all),keys(clock));
    assert.equal(revised.passed,60);
    assert.equal(clock.passed,60);
    assert.equal(new Set(all.cases.map(c=>c.id)).size,60);
    assert.deepEqual(first.cases.map(c=>c.id).sort(),later.cases.map(c=>c.id).sort());
    assert.equal(first.cases.length,7);
    for(const sample of [all,revised,clock,first,later]){
      assert.equal(sample.cases.filter(c=>c.ok).length,sample.passed);
      assert.equal(sample.cases.filter(c=>c.contact).length,sample.contact);
      assert.ok(sample.cases.every(c=>!c.ok||(!c.contact&&c.gap>=250)));
    }
  }
  for(const r of Object.values(study.controllers.rows)){
    assert.deepEqual(r.all,r.all.map((_,i)=>r.full[i]+r.partial[i]+r.stop[i]));
    assert.ok(r.all[0]<=r.all[1]&&r.all[1]<=r.all[2]);
    assert.equal(r.all[2],168);
  }
  assert.deepEqual(study.screening,{seen:2,required:4,compared:4,before:3,after:3,onHold:true});
  const rows=study.coupled.conditions;
  assert.equal(rows.length,8);
  assert.ok(rows.every(c=>c.received<=c.planned&&c.passed<=c.received&&c.contact<=c.received));
  const b=study.bench;
  const addColumn=i=>Object.values(b.groups).reduce((n,g)=>n+g[i],0);
  assert.deepEqual([0,1,2,3,4].map(addColumn),[b.mj_pass,b.mj,b.px_pass,b.px,b.different]);
  assert.equal(b.px,b.different+b.same);
  assert.equal(b.groups.eccentric[4],b.different);
  assert.equal(b.mj_clock_reset,1);
});

test('v1.2.31 displays a cost estimate, project renders and virtual checks only',()=>{
  const c=hardware.cost;
  assert.equal(hardware.version,'1.2.31');
  assert.equal(c.base-c.removed+c.added,10750931);
  assert.equal(c.wheels,864068);
  assert.equal(c.withHelperApprox,10750000);
  assert.equal(c.withoutHelperApprox,8350000);
  assert.equal(c.laser,448073);
  assert.deepEqual(Object.values(hardware.checks),[[32,32],[32,32],[18,18],[51,51]]);
  assert.ok(Object.values(hardware.boards).every(q=>Object.values(q).every(n=>n===0)));
  const root=path.join(pub,'hardware-v1231');
  const files=['robot','module','turned','centre','below','eyes'].map(k=>k+'.webp');
  assert.deepEqual(fs.readdirSync(root).filter(f=>!f.startsWith('.')).sort(),[...files,'studio'].sort());
  const frames=Array.from({length:37},(_,i)=>String(i).padStart(2,'0')+'.webp');
  assert.deepEqual(fs.readdirSync(path.join(root,'studio')).filter(f=>!f.startsWith('.')).sort(),frames);
  const hashes=new Set();
  for(const file of [...files,...frames.map(n=>'studio/'+n)]){
    const b=fs.readFileSync(path.join(root,file));
    assert.equal(b.toString('ascii',8,12),'WEBP');
    assert.ok(b.length>5000);
    hashes.add(hash(b));
  }
  assert.equal(hashes.size,files.length+frames.length);
});

test('the final app orders play independently of the final 72 routes',async()=>{
  const {decode,verifyRig}=await import(path.join(pub,'record-v1230.js'));
  const dir=path.join(pub,'journey/orders-v1232a');
  const orders=require('../_data/orders1232a.json');
  assert.equal(orders.source,release.source);
  assert.deepEqual(fs.readdirSync(dir).filter(n=>!n.startsWith('.')).sort(),['order-complete.bin','order-moving.bin']);
  for(const id of ['moving','complete']){
    const {run,events,requests,missed,kg,units}=orders[id];
    const delivered=id==='complete';
    const data=fs.readFileSync(path.join(dir,run.record+'.bin'));
    assert.equal(data.length,run.bytes);
    assert.equal(hash(data),run.digest);
    const raw=zlib.gunzipSync(data);
    const record=decode(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
    const {info}=record;
    assert.equal(info.version,release.version);
    assert.equal(info.source,orders.source);
    assert.equal(info.name,'order-'+id);
    assert.equal(info.kit,'SCAN-960x400x1020-54');
    assert.equal(info.kit,run.load);
    assert.equal(info.src,run.src);
    assert.equal(info.dst,run.dst);
    assert.equal(info.termination,delivered?'finish_signal':'stopped_from_app');
    assert.equal(info.halted,!delivered);
    assert.equal(info.success,delivered);
    assert.equal(info.seconds,run.seconds);
    assert.equal(info.seconds,delivered?1490.2:282.1);
    assert.equal(run.bad_contacts,0);
    assert.equal(run.wheel_loss_ms,0);
    assert.deepEqual([kg,units,events.pause,events.resume,requests,missed],[54,6,15.3,20.4,delivered?4995:952,0]);
    if(delivered)assert.equal(run.placement_mm,2.31);
    else assert.equal(events.stop,276.7);
    assert.doesNotMatch(JSON.stringify(info),/\/Users\/|\/private\/|\/home\/|[\w.+-]+@[\w.-]+\.\w{2,}|https?:\/\//);
    assert.ok(verifyRig(record).n>0);
  }
});

test('360 clearance traces follow the selected condition, sample grid, thresholds and contact flags',()=>{
  const dir=path.join(pub,'journey/v1232b');
  assert.deepEqual(fs.readdirSync(dir).filter(f=>!f.startsWith('.')).sort(),['crossings-0.json','crossings-1.json']);
  let total=0;
  for(const [index,scene] of study.crossings.entries()){
    const trace=JSON.parse(fs.readFileSync(path.join(dir,'crossings-'+index+'.json'),'utf8'));
    assert.deepEqual([trace.scene,trace.step_ms,trace.start,trace.curves.length],[index,100,-50,60]);
    for(const key of ['all','revised','clock']){
      for(const [i,trial] of scene[key].cases.entries()){
        assert.equal(trial.id,i);
        assert.equal(trial.delay,scene[key].cases[i%6].delay);
        for(const k of ['line','direction'])assert.equal(trial[k],scene[key].cases[i-i%6][k]);
        const c=trace.curves[i][key];
        assert.equal(c.gap.length,120);
        assert.match(c.flags,/^[0-7]{120}$/);
        assert.ok(c.gap.every(n=>Number.isInteger(n)&&n>=-1000&&n<=6500));
        assert.equal(/[2367]/.test(c.flags),trial.contact);
        assert.ok(Math.abs(Math.min(...c.gap)/10-trial.gap)<=.101);
        if(trial.ok)assert.doesNotMatch(c.flags,/[2-7]/);
        total++;
      }
    }
  }
  assert.equal(total,360);
});

test('the lift, steer and drive readouts match 37 distinct keyed Blender poses',()=>{
  const poses=hardware.poses;
  assert.equal(poses.length,37);
  assert.deepEqual([0,12,24,36].map(i=>poses[i]),[
    {frame:1,lift:0,angle:0,distance:0},
    {frame:160,lift:19.5,angle:0,distance:0},
    {frame:210,lift:19.5,angle:45,distance:0},
    {frame:250,lift:19.5,angle:45,distance:373.3}
  ]);
  for(let i=1;i<poses.length;i++){
    const now=poses[i],before=poses[i-1];
    assert.ok(now.frame>before.frame);
    const changed=['lift','angle','distance'].filter(key=>now[key]!==before[key]);
    assert.deepEqual(changed,[i<=12?'lift':i<=24?'angle':'distance']);
    assert.ok(now[changed[0]]>before[changed[0]]);
  }
});

test('all 3D entry points use the same edition-aware recording viewer',()=>{
  for(const file of ['_components/Journey.tsx','_components/Products.tsx','_components/sceneModule.ts','research/FullMove3DLab.tsx']){
    const code=fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
    assert.ok(code.includes('/modular-robot/journey-viewer.js?v=1230surface2'),file);
  }
  const manifest=require(path.join(pub,'journey/v1225/release.json'));
  const file=fs.readFileSync(path.join(pub,'journey-viewer.js'));
  assert.equal(manifest.files['journey-viewer.js'].sha256,hash(file));
  assert.equal(manifest.files['journey-viewer.js'].bytes,file.length);
  assert.ok(file.includes('move-v1230.js?v=1230surface2'));
});

test('paired controller trials count only matched conditions, independently of Linux reruns',()=>{
  const pair=study.controllers.paired;
  assert.ok(pair.done>0&&pair.done<=168);
  assert.equal(pair.b8.ok-pair.b2.ok,pair.improved-pair.regression);
  assert.ok(pair.regression>=1);
  for(const check of [pair.b2,pair.b8]){
    assert.ok(check.ok>=0&&check.ok<=pair.done);
    assert.ok(check.contact>=0&&check.contact<=pair.done-check.ok);
  }
});

test('braking offsets stay tied to eight original tracks and separate from driver and route totals',()=>{
  const b=study.braking;
  assert.deepEqual(b.seconds,[15,10,6,3,1,.2,0]);
  assert.deepEqual(b.groups.map(g=>[g.scene,g.profile]),[[0,50],[0,29],[9,50],[9,29]]);
  const tracks=b.groups.flatMap(g=>[g.b13,g.b15]);
  assert.equal(tracks.length,b.sources);
  assert.equal(b.sources,8);
  assert.ok(tracks.every(t=>t.length===b.seconds.length));
  const cells=tracks.flat();
  assert.equal(cells.length,b.total);
  assert.equal(b.total,56);
  for(const v of cells){
    assert.equal(v.capped,v.gap===650);
    assert.ok(Number.isFinite(v.gap)&&v.gap<=650);
    assert.ok(!v.ok||(!v.contact&&v.gap>=250));
    assert.ok(v.ok||v.contact||v.gap<250);
  }
  assert.deepEqual([cells.filter(v=>v.ok).length,cells.filter(v=>v.contact).length],[b.passed,b.contacts]);
  assert.deepEqual([b.passed,b.contacts],[49,4]);
  assert.deepEqual(b.groups[0].b15.slice(-3).map(v=>[v.gap,v.ok]),[[257.8,true],[218.1,false],[208,false]]);
  assert.equal(study.groups.whole.recorded,72);
  const paired=study.coupled.conditions;
  assert.equal(paired.reduce((n,c)=>n+c.planned,0),56);
  assert.equal(paired.reduce((n,c)=>n+c.received,0),56);
  assert.equal(paired.reduce((n,c)=>n+c.passed,0),51);
  assert.equal(paired.reduce((n,c)=>n+c.contact,0),2);
});

test('qualification uses one timeline per order and never fills in a missing stage or range observation',async()=>{
  const {chaptersOf}=await import(path.join(pub,'move-v1230.js'));
  const {decode}=await import(path.join(pub,'record-v1230.js'));
  assert.equal(release.source,'0426fe5d4ddc358eb58ecd3456cfeb780536cce5e83c63ba6d8c6ae485a42f1d');
  const endings={};
  let ranges=0;
  for(const r of release.runs){
    const raw=zlib.gunzipSync(fs.readFileSync(path.join(assets,r.record+'.bin')));
    const {info,sector,cloud}=decode(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
    assert.equal(info.count,info.frames+1);
    assert.equal(info.period,.1);
    assert.equal(r.rangeSamples,sector.samples);
    if(r.rangeSamples){
      ranges++;
      assert.equal(r.rangeSamples,Math.ceil(info.frames/info.scan));
    }else assert.equal(cloud.frame.length,0);
    const timeline=chaptersOf(info);
    const actions=timeline.map(c=>c.action);
    assert.equal(new Set(actions).size,actions.length);
    assert.ok(timeline.every(c=>c.seconds>0&&c.time>=0&&c.time<info.seconds));
    const end=actions.at(-1);
    endings[end]=(endings[end]||0)+1;
    if(r.verdict==='delivered'){
      assert.deepEqual(actions.slice(-13),['gate_down','leave_bed','lower','descend','to_entrance','lift_up','board_up','ride_up','leave_up','home_in','place','deposit','unseat']);
    }else{
      assert.ok(!actions.includes('deposit'));
      assert.equal(end,r.stage.startsWith('staging/')?'to_staging':'to_entrance');
    }
  }
  assert.deepEqual(endings,{unseat:50,to_entrance:10,to_staging:12});
  assert.equal(ranges,7);
});

test('additional screening is load-specific and only matched records enter the comparison',()=>{
  const e=require('../_data/progress1233.json');
  assert.deepEqual(Object.keys(e.eligible).sort(),release.runs.map(key).sort());
  assert.equal(Object.values(e.eligible).flat().length,62);
  const accepted=release.runs.filter(r=>e.eligible[key(r)].includes(r.load));
  assert.equal(accepted.length,9);
  assert.deepEqual(e.desk,{g7f:"drive_wheels",window:"pass",limit:"load_check_interrupted"});
  assert.equal(e.normal,accepted.length);
  assert.equal(e.face,accepted.length);
  assert.ok(Object.keys(e.paired).every(k=>accepted.some(r=>r.record===k)));
  assert.equal(Object.keys(e.paired).length,6);
});
