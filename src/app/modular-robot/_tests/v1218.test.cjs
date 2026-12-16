/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFileSync,readdirSync}=require('node:fs');
const path=require('node:path');
const {test}=require('node:test');
const {gunzipSync}=require('node:zlib');

const assets=path.resolve(__dirname,'../../../../public/modular-robot');
const runs=path.join(assets,'journey/v1218/runs');
const data=require('../_data/v1218.json');
const DONE=['ROUND_TRIP_COMPLETE','OTHER_FLOOR_COMPLETE'];
const conditions=data.suites.flatMap(suite=>suite.conditions);

async function open(row) {
  const {record}=await import(path.join(assets,'study-v126.js'));
  const packed=readFileSync(path.join(runs,row.key+'.bin'));
  assert.equal(createHash('sha256').update(packed).digest('hex'),row.sha256);
  const clip=record(Uint8Array.from(gunzipSync(packed)).buffer),channels=clip.h.transportChannels;
  const frames=Array.from({length:clip.h.n},(_,i)=>({time:clip.timeline[9*i],phase:clip.h.labels[clip.timeline[9*i+1]],left:clip.timeline[9*i+7],right:clip.timeline[9*i+8],
    ...Object.fromEntries(channels.map((name,k)=>[name,clip.transport[i*channels.length+k]]))}));
  return {clip,frames,first:phase=>row.checkpoints.find(entry=>entry.phase===phase)?.time};
}

test('the v1.2.18 table covers every frozen run and each condition has a replay',()=>{
  const now=data.suites.filter(suite=>suite.id!=='first').flatMap(suite=>suite.conditions);
  assert.equal(now.reduce((sum,x)=>sum+x.runs,0),data.runs);
  assert.equal(data.disagreements,0);
  assert.equal(data.site.measured,false);
  assert.equal(data.surveyFound,false);
  const main=data.suites.find(suite=>suite.id==='main').conditions[0];
  assert.equal(main.runs,20);
  const before=data.suites.find(suite=>suite.id==='first').conditions.find(x=>x.id==='round_trip');
  assert.deepEqual([before.passed,before.runs],[17,20]);
  for(const x of conditions) {
    assert.ok(x.passed_30>=x.passed&&x.passed_30<=x.runs,x.id);
    assert.equal(Object.keys(x.reasons).length>0,x.passed<x.runs,x.id);
    for(const key of Object.keys(x.reasons))assert.ok(data.reasons[key]||key in {APPROACH_CLOSING_BLOCKED:1,CABIN_FIT_BLOCKED:1,PIN_PARTIAL:1,TAKEUP_POWER_LOSS:1,complete:1},key);
    if(x.suite!=='first')assert.ok(x.replays.length>0,x.id);
  }
  assert.deepEqual(readdirSync(runs).sort(),data.replays.map(row=>row.key+'.bin').sort());
  const depths=data.site.dimensions.filter(x=>x.item.startsWith('cabin_depth')).map(x=>x.value);
  assert.deepEqual(depths,[2.365,2.725]);
  assert.ok(data.replays.every(row=>Math.abs(row.metrics.depth_mm-2365)<1||row.id==='short_cabin'));
});

test('v1.2.18 replays start askew, line up, board, close, leave and release on one clock',async()=>{
  for(const row of data.replays.filter(x=>x.telemetry)) {
    const {clip,frames,first}=await open(row);
    assert.equal(clip.h.n,row.frames);
    assert.equal(clip.h.belts.length,2);
    assert.equal(clip.h.names.filter(name=>name.startsWith('carrier_wheel_')).length,4);
    assert.ok(row.duration>=frames.at(-1).time&&row.duration-frames.at(-1).time<.01,row.key+' length');
    assert.equal(frames.at(-1).phase,row.status,row.key+' ends with its verdict');
    const [x,y,yaw]=row.metrics.start;
    assert.ok(Math.hypot(frames[0].pose_x_m-x,frames[0].pose_y_m-y)<.006&&Math.abs(frames[0].pose_yaw_deg-yaw)<.3,row.key+' start pose');
    if(DONE.includes(row.status)) {
      const order=['LOCK_STRAP_RIGHT','FLOOR_LIFT','BOARD_LIFT','CABIN_DOORS_CLOSED','EXIT_LIFT','RAISE_TO_LOWER_BED','RELEASE_STRAPS_ON_SUPPORT'].map(first);
      assert.ok(order.every((time,i)=>time!==undefined&&(i===0||time>order[i-1])),row.key+' order');
      const shut=frames.filter(f=>f.time>first('CABIN_DOORS_CLOSED')+.1&&f.time<first('CABIN_DOORS_CLOSED')+.9);
      assert.ok(shut.length>4&&shut.every(f=>f.door_clear_m<=.0045&&f.cabin_front_margin_m>.024&&f.cabin_back_margin_m>.024),row.key+' closed');
      const last=frames.at(-1);
      assert.ok(last.bed_floor_N>400&&last.left<5&&last.right<5,row.key+' released');
      assert.ok(Math.abs(Math.max(...frames.filter(f=>f.time>=first('ALIGN_WITH_LIFT')-.2&&f.time<=first('RAISE_TO_LOWER_BED')+.1).map(f=>f.mattress_shift_mm))-row.metrics.shift_mm)<.35||!first('ALIGN_WITH_LIFT'),row.key+' shift');
    }
    if(row.suite==='floor'&&row.passed)assert.ok(Math.abs(frames.at(-1).car_z_m+3)<.01);
    for(const hold of row.metrics.holds.filter(h=>h.cleared_s!==undefined)) {
      const asked=frames.filter(f=>f.time>=hold.request_s&&f.time<=hold.cleared_s);
      assert.ok(asked.length>8&&asked.every(f=>f.threshold_occupied===1&&f.close_request===1&&f.door_clear_m>1.38),row.key+' doorway occupied');
      const still=frames.filter(f=>f.time>=hold.stopped_s+.2&&f.time<=hold.resume_s);
      assert.ok(still.every(f=>f.permit===0&&Math.abs(f.carrier_speed_mps)<.02),row.key+' stands still');
    }
    if(row.suite==='fastening')assert.ok(!first('FLOOR_LIFT')&&frames.at(-1).bed_floor_N>400,row.key+' never lifts');
    if(row.metrics.failure) {
      assert.ok(!DONE.includes(row.status));
      assert.ok(Math.abs(row.metrics.failure.time-row.duration)<.02,row.key+' ends at the failure');
    }
  }
});

test('the move scene uses the fastening record of a frozen normal run',()=>{
  const rig=JSON.parse(readFileSync(path.join(assets,'journey/v1218/rigging.json'),'utf8'));
  assert.equal(rig.source,data.replays.find(row=>row.suite==='main'&&row.passed).key);
  const names=rig.connect.phases.map(([name])=>name);
  const order=['PRESS_BAR','LOCK_BAR','PRESS_STRAP_LEFT','LOCK_STRAP_LEFT','PRESS_STRAP_RIGHT','LOCK_STRAP_RIGHT','TENSION_BOTH_STRAPS','H1_WAIT_LANDING'].map(name=>names.indexOf(name));
  assert.ok(order.every((at,i)=>at>=0&&(i===0||at>order[i-1])));
  const column=name=>rig.columns.indexOf(name),value=(line,name)=>line[column(name)]*rig.unit[column(name)];
  const end=rig.connect.rows.at(-1),last=rig.release.rows.at(-1);
  assert.ok(['T_left','T_right'].every(name=>value(end,name)>50&&value(last,name)<5));
  assert.ok(['pin_bar','pin_left','pin_right'].every(name=>value(end,name)>.031));
  assert.ok(['pin_left','pin_right'].every(name=>value(last,name)<.004));
  const pull=rig.connect.phases.find(([name])=>name==='TENSION_BOTH_STRAPS')[1];
  const before=rig.connect.rows[Math.round((pull-.1)*rig.rate)];
  assert.ok(value(before,'T_left')<5&&value(before,'T_right')<5,'neither strap is tight before both are locked');
});
