/* eslint-disable @typescript-eslint/no-require-imports */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {gunzipSync}=require('node:zlib');
const path=require('node:path');

const assets=path.resolve(__dirname,'../../../../public/modular-robot');
const data=require('../_data/v1212a.json');

test('v1.2.12-a serves the checked motion and solids for each door and rigging trial',async()=>{
  const {record,unpackStudy}=await import(path.join(assets,'study-v126.js'));
  assert.equal(data.version,'1.2.12-a');
  assert.equal(data.rows.length,22);
  const checked=new Map();
  for(const [suite,sha] of Object.entries(data.packs)){
    const raw=readFileSync(path.join(assets,'journey','v1212a',`${suite}.bin`));
    assert.equal(createHash('sha256').update(raw).digest('hex'),sha);
    const pack=Uint8Array.from(gunzipSync(raw)).buffer;
    for(const row of data.rows.filter(r=>r.suite===suite)){
      assert.ok(row.passed);
      assert.equal(row.solver_warnings,0);
      const replay=record(unpackStudy(pack,Number(row.asset.split('/').at(-1))));
      assert.ok(replay.h.n>50);
      assert.ok(Math.abs(replay.duration-row.duration_s)<.001);
      assert.equal(replay.h.contactStudy,suite);
      assert.equal(replay.h.colors.length,replay.h.finishes.length);
      assert.ok(replay.poses.every(Number.isFinite));
      const {h,poses,frame,timeline}=replay;
      assert.ok(Array.from({length:h.n-1},(_,j)=>timeline[(j+1)*9]-timeline[j*9]).every(d=>d>0));
      checked.set(row.id,{row,h,poses,frame,timeline});
    }
  }
  for(const id of ['door_contact_probe','bed_contact_probe']){
    const {row,h}=checked.get(id);
    assert.ok(row.peak_contact_n>20);
    assert.ok(row.peak_depth_mm<2);
    assert.equal(row.cleared_plane,false);
    assert.ok(h.names.includes('leaf_left')&&h.names.includes('leaf_right'));
  }
  const {row,h,poses,frame,timeline}=checked.get('assembled_lift');
  assert.deepEqual(row.buckle_locked,[true,true]);
  assert.equal(h.belts.length,2);
  assert.ok(h.names.includes('key_handle')&&h.names.includes('latch_1'));
  assert.ok(poses[frame(h.n-1,h.item)+2]-poses[frame(0,h.item)+2]>.075);
  const firstLift=timeline.findIndex((value,j)=>j%9===1&&h.labels[value]==='lift');
  assert.ok(firstLift>0&&timeline[firstLift+6]>45&&timeline[firstLift+7]>45);
  assert.equal(checked.get('belt_lost_during_lift').row.lift_cut_delay_ms,10);
});

test('H1 playback holds at an obstruction, including after scrubbing past it',async()=>{
  const {helperTrack}=await import(path.join(assets,'helper-clearance.js'));
  const sample=time=>({pose:{x:time-.4,y:0,z:0,yaw:0,reach:0,slideZ:.6,gripOpen:.85,wheelAngle:0,scanAngle:0,visible:true}});
  const wall=pose=>Math.abs(pose.x)<.025?'door':null;
  const a=helperTrack(sample,wall),b=helperTrack(sample,wall);
  const advanced=a('landing',0,.8);
  assert.equal(advanced.reason,'door');
  assert.ok(advanced.pose.visible&&advanced.pose.x<-.025);
  b('landing',0,.12);
  b('landing',0,.4);
  assert.deepEqual(advanced,b('landing',0,.8));
  assert.ok(a('landing',0,.08).pose.x<-.225);
});

test('H1 tracking limits each visible motion step instead of teleporting to a new pose',async()=>{
  const {helperTrack}=await import(path.join(assets,'helper-clearance.js'));
  const sample=time=>({pose:{
    x:time*1.5,y:0,z:0,yaw:time*4,reach:0,slideZ:.6,gripOpen:.85,
    wheelAngle:0,scanAngle:0,visible:true,
  }});
  const track=helperTrack(sample,()=>null);
  let previous=track('continuous',0,0).pose;
  for(let i=1;i<=60;i++){
    const current=track('continuous',0,i*.016).pose;
    assert.ok(Math.hypot(current.x-previous.x,current.y-previous.y,current.z-previous.z)<=.017301);
    assert.ok(Math.abs(Math.atan2(
      Math.sin(current.yaw-previous.yaw),
      Math.cos(current.yaw-previous.yaw),
    ))<=.058001);
    previous=current;
  }
});

test('H1 two-link IK places the gripper jaw center at its world-space target',async()=>{
  const T=await import(path.join(assets,'three.module.min.js'));
  const {createHelperH1}=await import(path.join(assets,'helper-h1.js'));
  const helper=createHelperH1();
  const position=new T.Vector3(.43,-.28,.1);
  const yaw=.71;
  const target=new T.Vector3(.39,.1,.54)
    .applyAxisAngle(new T.Vector3(0,0,1),yaw)
    .add(position);
  helper.setPose({
    x:position.x,y:position.y,z:position.z,yaw,slideZ:.68,
    target:{x:target.x,y:target.y,z:target.z},targetBlend:1,visible:true,
  });
  helper.root.updateMatrixWorld(true);

  const left=helper.root.getObjectByName('h1_finger_L').getWorldPosition(new T.Vector3());
  const right=helper.root.getObjectByName('h1_finger_R').getWorldPosition(new T.Vector3());
  const jawCenter=left.add(right).multiplyScalar(.5);
  assert.ok(jawCenter.distanceTo(target)<1e-6);
});
