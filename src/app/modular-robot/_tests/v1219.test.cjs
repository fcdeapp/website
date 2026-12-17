/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFileSync,readdirSync}=require('node:fs');
const path=require('node:path');
const {test}=require('node:test');
const {gunzipSync}=require('node:zlib');

const assets=path.resolve(__dirname,'../../../../public/modular-robot');
const root=path.join(assets,'journey/v1219');
const data=require('../_data/v1219.json');
const sites=require('../_data/sites059.json');
const rig=data.rig,moves=data.moves;
const conditions=rig.suites.flatMap(suite=>suite.conditions);
const find=(suite,id)=>conditions.find(x=>x.suite===suite&&x.id===id);
const DONE=['ROUND_TRIP_COMPLETE','OTHER_FLOOR_COMPLETE'];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

test('every frozen cradle run is counted, checked and has a replay per condition',()=>{
  assert.equal(data.version,'1.2.19');
  assert.equal(rig.runs,241);
  assert.equal(conditions.reduce((sum,x)=>sum+x.runs,0),rig.runs);
  assert.equal(rig.disagreements,0);
  for(const x of conditions) {
    assert.ok(x.replays.length>0,x.id);
    assert.ok(x.passed_30>=x.passed&&x.passed_30<=x.runs,x.id);
    assert.equal(Object.keys(x.reasons).length>0,x.passed<x.runs,x.id);
  }
  assert.deepEqual(readdirSync(path.join(root,'runs')).sort(),rig.replays.map(row=>row.key+'.bin').sort());
  for(const row of rig.replays) {
    assert.equal(row.asset,'study1219/'+row.key);
    assert.equal(sha(readFileSync(path.join(root,'runs',row.key+'.bin'))),row.sha256,row.key);
  }
});

test('cradle replays decode in the viewer and end with their verdict',async()=>{
  const {record}=await import(path.join(assets,'study-v126.js'));
  for(const row of rig.replays) {
    const clip=record(Uint8Array.from(gunzipSync(readFileSync(path.join(root,'runs',row.key+'.bin')))).buffer);
    assert.equal(clip.h.n,row.frames,row.key);
    const last=clip.timeline[9*(clip.h.n-1)];
    assert.ok(row.duration>=last&&row.duration-last<.01,row.key+' length');
    assert.equal(clip.h.labels[clip.timeline[9*(clip.h.n-1)+1]],row.status,row.key+' ends with its verdict');
    if(row.metrics.failure)assert.ok(!DONE.includes(row.status)&&Math.abs(row.metrics.failure.time-row.duration)<.02,row.key);
  }
});

test('the sill and level limits stated on the page are the frozen results',()=>{
  const score=(suite,id)=>{const x=find(suite,id);assert.ok(x,id);return [x.passed,x.runs];};
  for(const id of ['ramp_sill_25','ramp_sill_30','ramp_sill_40_door_225'])assert.deepEqual(score('sill',id),[10,10],id);
  for(const id of ['ramp_car_high_30','ramp_car_high_40_door_225','ramp_car_low_30','ramp_car_low_40'])assert.deepEqual(score('level',id),[10,10],id);
  for(const [suite,id] of [['sill','ramp_sill_35'],['sill','ramp_sill_40'],['level','ramp_car_high_40']]) {
    assert.deepEqual(score(suite,id),[0,10],id);
    const x=find(suite,id);
    assert.ok(x.door_min_mm<25&&x.door_min_mm>24,id+' stops just under the 25 mm door margin');
    assert.deepEqual(Object.values(x.reasons),[10],id);
  }
  assert.ok(find('sill','ramp_sill_40_door_225').door_min_mm>25);
});

test('the H1, latch and ablation sentences follow the data',()=>{
  for(const x of rig.suites.find(suite=>suite.id==='h1').conditions) {
    assert.deepEqual([x.passed,x.contact_runs],[x.runs,0],x.id);
    assert.ok(x.h1_moved_max_m>.2,x.id+' H1 stepped aside');
  }
  const off=find('ablation','side_500_no_keep_out');
  assert.ok(off.contact_runs<off.runs,'the ablation touched in only some runs');
  assert.equal(off.contact_runs,off.passed);
  assert.ok(off.contact_max_mm>0&&off.contact_max_mm<3);
  for(const id of ['step_032_no_cap','pull_40_no_latch','sill_30_no_ramp'])assert.equal(find('ablation',id).passed,find('ablation',id).runs,id);
  const latched=rig.suites.find(suite=>suite.id==='latch').conditions;
  for(const x of latched) {
    assert.equal(x.passed,x.runs,x.id);
    assert.ok(x.socket_max_mm<10,x.id);
    assert.ok(x.latch_beyond_max_mm!==null&&x.latch_beyond_max_mm<x.socket_max_mm,x.id);
  }
  assert.ok(find('ablation','pull_40_no_latch').socket_max_mm>10);
  const retested=[['h1','side_500'],['h1','turn_45'],['accel','step_032'],['sill','ramp_sill_25'],['sill','ramp_sill_30'],['sill','ramp_sill_35'],['level','ramp_car_high_30'],['level','ramp_car_low_30']];
  assert.ok(retested.every(([suite,id])=>find(suite,id)),'every v1.2.18 failure has its retest');
});

test('lift fit: rails fit most everywhere, the cradle only the Tower Palace model',()=>{
  assert.equal(data.lifts.sites.length,9);
  assert.equal(data.lifts.margin_m,.025);
  for(const row of data.lifts.sites) {
    assert.ok(row.byCarrier.mode_S>=row.byCarrier.mode_L&&row.byCarrier.mode_S>=row.byCarrier.mode_U,row.site);
    assert.equal(row.bed.cradle_1218,row.site==='towerpalace',row.site);
    assert.equal(row.model.grade,'D',row.site+' is a model, not a measurement');
  }
  const over=data.lifts.sites.filter(row=>row.registry.loads.some(load=>!load.model_area_within_bound)).map(row=>row.site).sort();
  assert.deepEqual(over,['apgujeong','bangbae_grand_xi','jamsil','olympic']);
  const bangbae=data.lifts.sites.find(row=>row.site==='bangbae_grand_xi');
  assert.ok(bangbae.productCars.length>0&&bangbae.productCars[0].car[1]<bangbae.model.car_depth_m);
  assert.equal(data.sheet.rows,readFileSync(path.join(root,'lift_measurement_sheet.csv'),'utf8').trim().split('\n').length-1);
});

test('continuous moves: the census covers every planned pair and the site table adds up',()=>{
  const census=moves.rows.filter(row=>row.suite==='census'),repeat=moves.rows.filter(row=>row.suite==='repeat');
  const sitesRun=Object.entries(moves.sites);
  assert.equal(sitesRun.length,9);
  assert.equal(sitesRun.reduce((sum,[,s])=>sum+s.pairs,0),moves.pairs);
  assert.equal(census.length,sitesRun.reduce((sum,[,s])=>sum+s.planned,0));
  assert.equal(repeat.length,census.length);
  for(const [site,s] of sitesRun) {
    assert.equal(s.planned+Object.values(s.notRun).reduce((a,b)=>a+b,0),s.pairs,site);
    const mine=census.filter(row=>row.site===site);
    assert.deepEqual(s.census,[mine.filter(row=>row.passed).length,mine.length],site);
  }
  assert.equal(moves.runs,moves.rows.length);
  assert.equal(moves.passed,moves.rows.filter(row=>row.passed).length);
  assert.deepEqual([moves.runs,moves.passed,moves.poses],[142,125,691479]);
  assert.deepEqual([moves.verification.controls,moves.verification.disagreements],[142,0]);
  const failed=moves.rows.filter(row=>!row.passed).map(row=>row.key).sort();
  assert.deepEqual(moves.failures.flatMap(group=>group.keys).sort(),failed);
  assert.deepEqual(moves.traces.filter(row=>!row.passed).map(row=>row.key).sort(),failed);
  assert.deepEqual(Object.fromEntries(moves.failures.map(x=>[x.phase+'/'+x.cause,x.keys.length])),{
    'route/tracking_stop':9,'arrive/tracking_stop':1,'clear/toes_not_released':3,
    'setdown/frames_and_placement':2,'arrive/building_contact':2,
  });
  assert.deepEqual(moves.verification.flaggedFailedRuns,['repeat__worn_noise__bangbae_grand_xi__F096__29001']);
  for(const row of moves.rows)assert.equal(row.passed,!row.failure&&row.failed.length===0,row.key);
  assert.deepEqual(readdirSync(path.join(root,'moves')).sort(),moves.traces.map(x=>x.key+'.json').sort());
  for(const x of moves.traces) {
    const raw=readFileSync(path.join(root,'moves',x.key+'.json'));
    assert.equal(sha(raw),x.sha256,x.key);
    const trace=JSON.parse(raw);
    assert.equal(trace.key,x.key);
    for(const k of ['x','y','car','tilt','slip','err','phase'])assert.equal(trace[k].length,trace.t.length,x.key+' '+k);
    assert.equal(trace.passed,x.passed);
    assert.ok(trace.route.length>1&&trace.exit.length>1,x.key);
    assert.ok(trace.t.every((t,i)=>i===0||t>trace.t[i-1]),x.key+' time order');
    if(x.passed)assert.ok(Math.min(...trace.car)<-29,x.key+' rides the 30 m car');
  }
});

test('move inputs, web overviews and current Drive releases stay distinct',()=>{
  const p=data.data.provenance;
  assert.equal(p.fieldValidation,false);
  assert.deepEqual(p.ingest,{records:31,matchedDriveIdsAndNames:31,matchedDriveByteLengths:31,matchedLocalSha256:31});
  assert.deepEqual([p.move.routeVersion,p.move.furnitureVersion,p.rig.furnitureVersion],['1.2.6','0.18','0.17']);
  const latest=Object.fromEntries(Object.entries(p.sites).map(([key,row])=>[key,row.driveLatest.version]));
  assert.deepEqual(latest,{
    eunma:'0.5.10',onebailey:'0.5.11',olympic:'0.5.10',towerpalace:'0.5.10',hannam:'0.5.10',
    apgujeong:'0.5.9',mokdong:'0.5.10',jamsil:'0.5.11',bangbae_grand_xi:'0.5.10',
  });
  for(const [key,row] of Object.entries(p.sites)) {
    assert.equal(row.moveInput.siteModelVersion,'0.5.5',key);
    assert.equal(row.web.overviewVersion,'0.5.7',key);
    assert.equal(sites.sites[key].version,row.web.releaseVersion,key);
  }
  assert.equal(p.sites.bangbae_grand_xi.moveInput.interiorVersion,'0.4.9');
  assert.equal(p.seoul.webOverviewVersion,'0.9.0');
  assert.equal(p.seoul.driveLatest.version,'0.9.0');
  assert.equal(p.seoul.usedForMoveOrRig,false);
});

test('site data 0.5.9 and the Seoul 0.9.0 summary',()=>{
  assert.equal(sites.version,'0.5.9');
  assert.equal(sites.bangbae,'0.5.10');
  assert.equal(sites.sameAs057,Object.values(sites.sites).filter(site=>site.sameAs057).length);
  assert.equal(sites.sameAs057,8);
  assert.equal(sites.sites.eunma.sameAs057,null);
  assert.equal(sites.sites.eunma.overviewFrom,'0.5.7');
  assert.equal(sha(readFileSync(path.join(assets,'journey/sites059/seoul-v090.bin'))),sites.seoul.assetSha256);
  const delta=sites.seoul.against;
  assert.ok(delta.sameTerrain&&delta.sameLand&&delta.sameCells);
  assert.ok(delta.roofChanged>0&&delta.roofChangedShare>0&&delta.roofChangedShare<.5);
  for(const site of Object.values(sites.sites)) {
    const directory=site.asset.startsWith('site-v057-')?'sites057':'sites059';
    assert.equal(sha(readFileSync(path.join(assets,'journey',directory,site.asset+'.bin'))),site.assetSha256,site.asset);
  }
  const viewer=readFileSync(path.join(assets,'study-v126.js'),'utf8');
  assert.ok(viewer.includes("key==='seoul-v090'"));
  assert.ok(viewer.includes('study(1218|1219)'));
  const files=data.data;
  assert.equal(files.published,files.publishedRows);
  assert.equal(files.zipTests,files.zips);
});
