/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const {test}=require('node:test');
const {gunzipSync}=require('node:zlib');

const assets=path.resolve(__dirname,'../../../../public/modular-robot');
const data=require('../_data/v1217.json');

test('compact cabin web replay keeps wheel support, real door motion and occupied-threshold hold aligned',async()=>{
  const {record,unpackStudy}=await import(path.join(assets,'study-v126.js'));
  const packed=readFileSync(path.join(assets,'journey/v1217/crossing.bin'));
  assert.equal(createHash('sha256').update(packed).digest('hex'),data.sha256);
  assert.equal(data.site.measured,false);
  const container=Uint8Array.from(gunzipSync(packed)).buffer;
  assert.equal(data.rows.length,7);
  for(const [index,row] of data.rows.entries()){
    const clip=record(unpackStudy(container,index));
    assert.equal(row.asset,`study1217/crossing/${index}`);
    assert.equal(clip.h.n,row.frames);
    assert.equal(row.passed,true);
    assert.equal(row.status,row.expected);
    assert.equal(clip.h.belts.length,2);
    assert.equal(clip.h.names.filter(name=>name.startsWith('carrier_wheel_')).length,4);
    assert.ok(!clip.h.names.includes('deck_top'));
    const channels=clip.h.transportChannels;
    const samples=Array.from({length:clip.h.n},(_,frame)=>Object.fromEntries(
      channels.map((channel,i)=>[channel,clip.transport[frame*channels.length+i]])));
    const first=phase=>row.checkpoints.find(entry=>entry.phase===phase)?.time;
    const between=(start,end)=>samples.filter((_,i)=>clip.timeline[i*9]>=start&&clip.timeline[i*9]<end);
    assert.ok(samples.every(frame=>frame.door_clear_m<=data.site.width_m+1e-5));
    if(row.kind==='task_success'){
      assert.ok(first('LOCK_STRAP_RIGHT')<first('FLOOR_LIFT'));
      assert.ok(first('CABIN_DOORS_CLOSED')<first('EXIT_LIFT'));
      assert.ok(first('EXIT_LIFT')<first('RELEASE_STRAPS_ON_SUPPORT'));
      const closed=between(first('CABIN_DOORS_CLOSED')+.05,first('CABIN_DOORS_CLOSED')+.90);
      assert.ok(closed.length>10);
      assert.ok(closed.every(f=>f.door_clear_m<.004&&f.cabin_front_margin_m>.025&&f.cabin_back_margin_m>.025&&f.wheel_support_N>0));
    }
    if(row.id==='f003_occupied_door_request'){
      const held=between(first('HOLD_OCCUPIED_THRESHOLD')+.35,first('RESUME_AFTER_THRESHOLD_HOLD')-.05);
      assert.ok(held.length>5);
      assert.ok(held.every(f=>f.threshold_occupied===1&&f.close_request===1&&f.permit===0&&f.door_clear_m>1.38));
    }
    if(row.id==='f003_compact_r05'){
      assert.ok(first('WAIT_OBSTACLE')<first('RESUME_AFTER_OBSTACLE'));
      assert.ok(samples.some(f=>f.obstacle_t_s>0&&f.permit===0));
    }
  }
});
