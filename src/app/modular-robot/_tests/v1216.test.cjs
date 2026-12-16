/* eslint-disable @typescript-eslint/no-require-imports */
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {gunzipSync}=require('node:zlib');
const path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');

const assets=path.resolve(__dirname,'../../../../public/modular-robot');
const data=require('../_data/v1216.json');

test('crossing replay keeps source provenance, hardware, and transport samples in one clock',async()=>{
  const {record,unpackStudy}=await import(path.join(assets,'study-v126.js'));
  const file=readFileSync(path.join(assets,'journey/v1216/crossing.bin'));
  assert.equal(createHash('sha256').update(file).digest('hex'),data.sha256);
  assert.match(data.sourceSha256,/^[a-f0-9]{64}$/);
  assert.equal(data.site.measured,false);
  assert.ok(data.site.source);
  assert.equal(data.obstacle.placement_survey_verified,false);
  const packed=Uint8Array.from(gunzipSync(file)).buffer;
  const clips=new Map();
  for(const [index,trial] of data.rows.entries()){
    const clip=record(unpackStudy(packed,index));
    assert.equal(trial.asset,`study1216/crossing/${index}`);
    assert.equal(clip.h.n,trial.frames);
    assert.equal(clip.h.belts.length,trial.fastener?2:0);
    assert.deepEqual(clip.h.transportChannels,[
      'door_clear_m','h1_x_m','h1_z_m','h1_wheel_support_N','door_margin_m',
      'obstacle_gap_m','carrier_speed_mps','permit','obstacle_t_s',
    ]);
    assert.equal(clip.fastener.length,clip.h.n*6);
    assert.equal(clip.transport.length,clip.h.n*clip.h.transportChannels.length);
    assert.ok(clip.transport.every(Number.isFinite));
    const aperture=clip.h.transportChannels.indexOf('door_clear_m');
    for(let i=aperture;i<clip.transport.length;i+=clip.h.transportChannels.length){
      assert.ok(clip.transport[i]<=data.site.width_m+1e-5,'clear opening stays within the jambs');
    }
    if(trial.passed)assert.equal(trial.status,trial.expected);
    const checkpoints=[];
    for(let i=0;i<clip.h.n;i++){
      const frame=i*9;
      if(i===0||clip.timeline[frame+1]!==clip.timeline[frame-8]){
        checkpoints.push({time:clip.timeline[frame],phase:clip.h.labels[clip.timeline[frame+1]]});
      }
    }
    assert.deepEqual(trial.checkpoints,checkpoints);
    clips.set(trial.id,clip);
  }
  const nominal=clips.get('f003_portal_nominal');
  const h1=clips.get('h1_portal_out_and_back');
  const obstacle=clips.get('f003_crossing_r05');
  assert.ok(nominal?.h.names.includes('takeup_nut_left'));
  assert.ok(h1?.h.names.includes('h1_base'));
  const signal=(clip,channel,index)=>clip.transport[index*clip.h.transportChannels.length+clip.h.transportChannels.indexOf(channel)];
  assert.ok(Array.from({length:h1.h.n},(_,i)=>signal(h1,'h1_wheel_support_N',i)).some(value=>value>0));
  assert.ok(Array.from({length:obstacle.h.n},(_,i)=>signal(obstacle,'obstacle_t_s',i)).some(value=>value>0));
  const obstacleGeom=obstacle.h.names.indexOf('obstacle_r05');
  assert.ok(obstacleGeom>=0);
  const obstacleBody=obstacle.geom[16*obstacleGeom+1];
  const y=Array.from({length:obstacle.h.n},(_,i)=>obstacle.poses[obstacle.frame(i,obstacleBody)+1]);
  assert.ok(Math.max(...y)-Math.min(...y)>.5,'recorded obstacle pose moves across the lane');
  assert.ok(Array.from({length:nominal.h.n},(_,i)=>signal(nominal,'obstacle_t_s',i)).every(value=>value===-1));
});
