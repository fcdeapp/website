/* eslint-disable @typescript-eslint/no-require-imports */
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {gunzipSync}=require('node:zlib');
const path=require('node:path');
const assert=require('node:assert/strict');
const {test}=require('node:test');

const assets=path.resolve(__dirname,'../../../../public/modular-robot');
const data=require('../_data/v1215.json');

test('web replay retains recorded H1 insertion, transverse pin, and take-up as separate movements',async()=>{
  const {record,unpackStudy}=await import(path.join(assets,'study-v126.js'));
  const file=readFileSync(path.join(assets,'journey/v1215/fastening.bin'));
  assert.equal(createHash('sha256').update(file).digest('hex'),data.sha256);
  const container=Uint8Array.from(gunzipSync(file)).buffer;
  assert.deepEqual(data.rows.map(({id,status,passed})=>[id,status,passed]),[
    ['f003_pinned_fixture','DELIVERED_FIXTURE',true],
    ['f003_unseated_pin','LOCK_SLIP',true],
    ['f003_wrong_route','STRAP_PATH',true],
    ['f003_stalled_screw','STALLED_TAKEUP',true],
  ]);
  const clips=new Map();
  for(const [index,trial] of data.rows.entries()){
    const clip=record(unpackStudy(container,index));
    assert.equal(clip.h.contactStudy,'fastener');
    assert.equal(clip.h.n,trial.frames);
    assert.equal(clip.fastener.length,clip.h.n*6);
    assert.ok(clip.fastener.every(Number.isFinite));
    assert.ok(clip.h.names.includes('takeup_nut_left')&&clip.h.names.includes('takeup_motor_left'));
    assert.ok(clip.h.names.some(name=>name.startsWith('receiver_strap_left_')));
    assert.ok(clip.h.names.some(name=>name.startsWith('receiver_strap_right_')));
    for(const side of clip.h.belts)assert.notEqual(side[0][0],side.at(-1)[0]);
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
  const task=data.rows.find(row=>row.id==='f003_pinned_fixture');
  const clip=clips.get(task.id);
  assert.equal(task.status,'DELIVERED_FIXTURE');
  const phase=(name)=>task.events.find(event=>event.phase===name).time;
  for(const [side,name] of ['LEFT','RIGHT'].entries()){
    assert.ok(phase(`PRESS_STRAP_${name}`)<phase(`LOCK_STRAP_${name}`));
    const powered=phase(`TENSION_STRAP_${name}`);
    assert.ok(phase(`LOCK_STRAP_${name}`)<powered&&powered<phase('FLOOR_LIFT'));
    const stroke=Array.from({length:clip.h.n},(_,i)=>({t:clip.timeline[9*i],nut:clip.fastener[6*i+side],pin:clip.fastener[6*i+4+side]}));
    assert.ok(stroke.filter(r=>r.t<powered-.001).every(r=>Math.abs(r.nut)<.004));
    assert.ok(stroke.some(r=>r.nut>.015&&r.pin>.03));
  }
  const jam=clips.get('f003_unseated_pin');
  assert.ok(Array.from(jam.fastener).filter((_,i)=>i%6===1).every(stroke=>Math.abs(stroke)<.004));
  const seized=clips.get('f003_stalled_screw');
  assert.ok(Array.from(seized.fastener).filter((_,i)=>i%6===1).every(stroke=>Math.abs(stroke)<.004));
  const end=9*(clip.h.n-1);
  assert.ok(clip.timeline[end+7]<5&&clip.timeline[end+8]<5);
});
