/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {resolve}=require('node:path');
const root=resolve(__dirname,'../../../../public/modular-robot/field');
const read=f=>readFileSync(resolve(root,f));
const get=f=>JSON.parse(read(f));
const source=f=>import('../../../../public/modular-robot/field/'+f+'.js');
const sha=f=>createHash('sha256').update(read(f)).digest('hex');
const idx=get('sites/index.json'),extra=get('sites/catalog.json'),sites=Object.keys(idx.sites);
const tv=idx.cargo.find(c=>c.id==='50');
const room={boxes:[]},pose=[0,0,0];
const site=k=>get('sites/'+k+'.json');
const trial=get('validation/obstacles.json').config;
const config=overrides=>({...trial,load:tv,repeat:false,...overrides});
const simulate=async options=>{
  const [{engine},{Mission}]=await Promise.all([source('physics'),source('mission')]);
  return new Mission(await engine(),site(trial.from),site(trial.to),config(options));
};
test('verified source geometry, registered and proxy approaches, complete site-pair table',()=>{
  assert.equal(sites.length,9);
  assert.equal(sites.filter(k=>idx.sites[k].lift.registered).length,7);
  assert.equal(sha('sites/catalog.json'),idx.catalog_sha);
  assert.equal(idx.cargo.length,13);assert.equal(extra.length,90);
  for(const k of sites){
    const q=site(k);
    assert.equal(sha('sites/'+k+'.json'),idx.sites[k].sha);
    assert.equal(q.key,k);assert.equal(q.ground.representative,!q.car.registered);
    assert.ok(q.home.boxes.length>1000&&q.ground.boxes.length);
    assert.ok(!('route' in q)&&!('frames' in q));
  }
  for(const q of [...idx.cargo,...extra]){
    assert.equal(q.pads.length,2);assert.ok(q.total>q.kg);
    assert.ok(q.frame.every((d,i)=>d>=q.size[i]-.0001));
  }
  const {rows,inputs}=get('validation/matrix.json');
  for(const file of Object.keys(inputs))assert.equal(sha(file),inputs[file],file);
  assert.equal(rows.length,72);
  for(const from of sites)for(const to of sites)if(from!==to){
    const r=rows.find(row=>row.from===from&&row.to===to);
    assert.ok(r);assert.equal(r.seed,1772+12*sites.indexOf(from)+sites.indexOf(to));
    if(r.status==='done')assert.ok(r.placement_mm<=60&&r.stable_s>=.5&&!r.contacts);
  }
});
test('dual-height ranges, camera occlusion, synthetic person and both dropout channels',async()=>{
  const [{Rig},{Navigator},{pickItem}]=await Promise.all([source('sensors'),source('navigator'),source('geom')]);
  const lidar=new Rig(room,tv,35);
  const person=pickItem('fromHome','person',3,0),barrier={...pickItem('fromHome','barrier',1.5,0),length:.2,width:2,height:2};
  const snap=(items,o={})=>lidar.capture(pose,items,[],0,{error:0,...o});
  const front=snap([person,barrier]),behind=snap([person]);
  assert.equal(front.frames.length,4);assert.equal(front.lasers.length,4);
  for(const scan of front.lasers)assert.equal(scan.length,288);
  assert.equal(front.frames[0].depth[2928],880);assert.equal(behind.frames[0].depth[2928],2250);
  const nav=new Navigator(tv,pose);nav.setTarget([4,0,0]);nav.sense(front);
  assert.equal(nav.map.stats.people,0);
  nav.sense(behind);assert.ok(nav.map.stats.people>0);
  const low=snap([{...barrier,height:.18}]);
  assert.ok(low.lasers[0].subarray(0,144).some(Boolean));
  assert.ok(!low.lasers[0].subarray(144).some(Boolean));
  for(const o of [{lidarOff:true},{cameraOff:true}]){
    nav.sense(snap([],o));assert.equal(nav.ready,false);assert.deepEqual(nav.drive(),[0,0,0]);
  }
  assert.ok(snap([],{jack:0}).upper<snap([],{jack:.0195}).upper);
});
test('sensor-only planner reacts to a new obstacle without a new waypoint',async()=>{
  const [{Rig},{Navigator},{pickItem}]=await Promise.all([source('sensors'),source('navigator'),source('geom')]);
  const scanner=new Rig(room,tv,22),nav=new Navigator(tv,pose),goal=[4,0,0];
  nav.setTarget(goal);nav.sense(scanner.capture(pose,[],[],0));assert.ok(nav.drive()[0]>0);
  const added=[pickItem('fromHome','carton',1.55,0)];
  nav.sense(scanner.capture(pose,added,[],.1));assert.deepEqual(nav.drive(),[0,0,0]);assert.equal(nav.reason,'brake');
  nav.sense(scanner.capture(pose,added,[],.2));nav.drive();
  assert.ok(nav.path.some(q=>Math.abs(q[1])>.45));assert.deepEqual(nav.goal,goal);
});
test('loaded contact model keeps state on rebuild and independently detects a real impact',async()=>{
  const {Plant,engine}=await source('physics');
  const mj=await engine();
  let plant=new Plant(mj,room,tv,pose,[],true);
  try{
    assert.equal(plant.initialization.length,81);
    assert.equal(plant.initialization[0][0],0);assert.ok(plant.initialization[0].slice(1).includes(0));
    for(let i=0;i<130;i++)plant.tick([.45,0,.17],0,1);
    assert.ok(plant.slip>0&&plant.pads.every(n=>n>2)&&plant.wheels.every(n=>n>2));
    const before=plant.capture();plant=plant.replace([]);const after=plant.capture();
    assert.deepEqual(after.q,before.q);assert.deepEqual(after.v,before.v);
    assert.equal(plant.impact,false);
  }finally{plant.dispose()}
  const contact=new Plant(mj,{boxes:[[1.9,0,.2,.6,0,1.9,0,'wall']]},tv,pose,[],true);
  try{
    for(let i=0;i<1000&&!contact.impact;i++)contact.tick([.6,0,0],0,1);
    assert.ok(contact.impact);assert.ok(contact.pose[0]>1.17&&contact.pose[0]<1.22);
  }finally{contact.dispose()}
});
test('invalid world edits cannot teleport cargo or place an obstacle inside it',async()=>{
  const {pickItem}=await source('geom');const m=await simulate({});
  try{
    const o=pickItem('fromHome','carton',...trial.start);
    assert.equal(m.edit({op:'add',item:o}),'occupied');
    assert.equal(m.edit({op:'add',item:{...o,zone:'__proto__'}}),'invalidItem');
    assert.equal(m.commands.length,0);assert.equal(m.items.length,0);
  }finally{m.dispose()}
});
test('app checkpoint, sensor disconnect, simulated loss of communication and stop',async()=>{
  const m=await simulate({linked:true});
  try{
    for(let i=0;i<60&&!m.checkpoint;i++)m.step();
    assert.equal(m.checkpoint,'start');const t=m.time;m.step();assert.equal(m.time,t);
    m.control('ack');m.control('lost');m.step();assert.equal(m.reason,'connection');assert.deepEqual(m.command,pose);
    m.control('connected');m.edit({op:'fault',cameraOff:true});m.step();assert.equal(m.reason,'missing');
    m.edit({op:'fault'});m.step();assert.ok(Math.hypot(...m.command)>0);
    m.control('stop');for(let i=0;i<30&&!m.result;i++)m.step();
    assert.equal(m.result,'stopped');assert.equal(m.stats.collisions,0);
  }finally{m.dispose()}
});
test('phone accepts only recent simulation tickets and rejects privileged operations',async()=>{
  const {mobile,Session,lineItem}=await source('link');
  assert.equal(lineItem(tv).kind,'tv');
  assert.throws(()=>mobile('https://example.invalid/'),/invalid_ticket/);
  const token='A'.repeat(43),fragment='|12345678-aaaa-bbbb-cccc-123456789012|'+token;
  assert.throws(()=>mobile('DEULSO-SIM-1|'+(Date.now()-125000)+fragment),/invalid_ticket/);
  const phone=mobile('DEULSO-SIM-1|'+Date.now()+fragment);
  assert.deepEqual(Object.keys(phone).sort(),['close','control','read']);assert.throws(()=>phone.control('advance'));
  assert.ok(!JSON.stringify(phone).includes(token));phone.close();await assert.rejects(phone.read(),/closed/);
  const before=globalThis.fetch;
  try{
    let calls=0;
    globalThis.fetch=async()=>{calls++;return {ok:true,status:200,json:async()=>({enabled:true,mode:'hardware_test'})}};
    const app=new Session();await assert.rejects(app.create(tv,1400),/invalid_response/);
    assert.equal(calls,1);assert.throws(()=>app.ticket(),/not_paired/);app.close();
  }finally{globalThis.fetch=before}
});
test('25 live phases with sensor outage, pickup, lane and destination interventions',async()=>{
  const m=await simulate({repeat:true});
  try{
    for(let i=0;i<5000&&!m.result;i++)m.step();
    assert.equal(m.events.filter(q=>q.type==='phase').length,25);
    assert.equal(m.events.filter(q=>q.type==='skipped').length,0);
    assert.equal(m.commands.length,8);assert.ok(m.events.some(q=>q.reason==='missing'));
    assert.ok(m.events.some(q=>q.zone==='fromGround'&&q.type==='replan'));
    assert.ok(m.events.some(q=>q.zone==='road'&&q.reason==='blocked'));
    assert.ok(m.events.some(q=>q.zone==='toHome'&&q.reason==='blocked'));
    assert.ok(m.events.some(q=>q.action==='rescan'));
    assert.equal(m.result,'done');assert.ok(m.stats.stableTime>=.5&&m.stats.placement<=.06);
    assert.equal(m.stats.collisions,0);assert.ok(m.stats.minPad>=2&&m.stats.minLoad>=2);
    assert.ok(m.stats.maxSlip<.01);assert.equal(m.track.length,Math.round(m.time*10));
  }finally{m.dispose()}
});
test('replaying a recorded removal or clear leaves a new operator obstacle alone',async()=>{
  const m=await simulate({});
  const {pickItem}=await source('geom');
  try{
    const add=x=>({op:'add',item:pickItem('road','carton',x,0)});
    assert.equal(m.edit(add(5)),null);
    assert.equal(m.applyRecorded(add(10)),null);
    assert.equal(m.applyRecorded({op:'remove',id:1}),null);
    assert.deepEqual(m.items.map(o=>o.x),[5]);
    assert.equal(m.applyRecorded(add(5)),'occupied');
    assert.equal(m.applyRecorded({op:'remove',id:2}),'invalidItem');
    assert.equal(m.applyRecorded(add(9)),null);
    assert.equal(m.applyRecorded({op:'clear',zone:'road'}),null);
    assert.deepEqual(m.items.map(o=>o.x),[5]);
    assert.equal(m.commands.at(-1).op,'remove');
    assert.equal(m.edit({op:'move',id:1,item:pickItem('fromGround','carton',7,.5)}),'invalidItem');
    assert.equal(m.items[0].zone,'road');
  }finally{m.dispose()}
});
test('a transverse synthetic pedestrian triggers braking and replanning on the pickup approach',async()=>{
  const m=await simulate({...get('validation/crossing.json').config,load:tv});
  try{
    let person=false,slow=false,movedAgain=false;
    for(let i=0;i<1600&&!m.result&&m.stage!=='dispatch';i++){
      m.step();
      if(m.time>=92&&m.time<=112&&m.stage==='staging'){
        if(m.nav.map.stats?.people>0)person=true;
        if(m.reason==='yield'&&person)slow=true;
        if(slow&&m.plant.pose[0]<9&&m.plant.velocity[0]<-.35)movedAgain=true;
      }
    }
    assert.ok(person&&slow&&movedAgain);
    assert.ok(m.events.some(q=>q.stage==='staging'&&q.time>=92&&q.type==='replan'));
    assert.equal(m.stage,'dispatch');assert.equal(m.stats.collisions,0);
  }finally{m.dispose()}
});
test('published lift decisions and alternate runs cover the actual selected cargo',async()=>{
  const {fitsLift}=await source('geom');
  const loads=get('validation/loads.json'),heavy=get('validation/heavy.json'),matrix=get('validation/matrix.json');
  const catalog=[...idx.cargo,...extra];
  for(const [name,report] of [['loads',loads],['heavy',heavy]]){
    for(const file of Object.keys(report.inputs))assert.equal(sha(file),report.inputs[file],file);
    assert.equal(read('validation/'+name+'.csv').toString(),[Object.keys(report.rows[0]),
      ...report.rows.map(q=>Object.values(q))].map(v=>v.join(',')).join('\n')+'\n');
    const counts={};
    for(const r of report.rows){
      const cargo=catalog.find(v=>v.id===r.load);
      const fits=key=>fitsLift(cargo,idx.sites[key].lift);
      assert.equal(r.seed,1772+12*sites.indexOf(r.from)+sites.indexOf(r.to));
      assert.equal(r.contacts,0);counts[r.status]=(counts[r.status]||0)+1;
      if(r.status==='fit')assert.equal(fits(r.phase==='boardDown'?r.from:r.to),false);
      if(r.status==='done')assert.ok(fits(r.from)&&fits(r.to)&&r.placement_mm<=60&&r.stable_s>=.5);
    }
    assert.deepEqual(counts,report.outcomes);
  }
  assert.equal(loads.rows.length,103);
  assert.ok(loads.rows.every(r=>r.seed===1773&&r.from==='apgujeong'&&r.to==='bangbae_grand_xi'));
  assert.deepEqual(loads.rows.map(r=>r.load).sort(),catalog.map(c=>c.id).sort());
  assert.deepEqual(loads.rows.find(r=>r.load==='50'),matrix.rows.find(r=>r.seed===1773));
  const stopped=loads.rows.find(r=>r.load==='57');
  assert.equal(stopped.status,'fit');assert.equal(stopped.phase,'boardDown');
  assert.equal(heavy.rows.length,12);
  const pairs=new Set(heavy.rows.map(r=>r.from+'-'+r.to));assert.equal(pairs.size,6);
  for(const pair of pairs)assert.deepEqual(heavy.rows.filter(r=>r.from+'-'+r.to===pair).map(r=>r.load).sort(),['38','57']);
  assert.equal(heavy.rows.filter(r=>r.seed===1791&&r.status==='done').length,2);
});
