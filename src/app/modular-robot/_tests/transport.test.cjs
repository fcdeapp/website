/* eslint-disable @typescript-eslint/no-require-imports -- Node's CommonJS test runner. */
const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const assets = "../../../../public/modular-robot/";
const read = name => fs.readFileSync(path.resolve(__dirname,assets,"journey/v121",name));
const meta = JSON.parse(read("replay.json"));
const frames = site => {
  const data = read(site+".bin");
  return new Float32Array(data.buffer,data.byteOffset,data.byteLength/4);
};

async function setup() {
  const {recording,positionRig} = await import(assets+"journey-v121.js");
  const {transferPath,bangbae,hannam} = await import(assets+"route-v121.js");
  const {Group} = await import(assets+"three.module.min.js");
  const bodies = Array.from({length:16},()=>new Group());
  const load = (id,offset) => recording(frames(id),null,meta.cases[id],offset);
  const start = load("bangbae_grand_xi",bangbae), end = load("hannam",hannam);
  const route = transferPath(start.endpoint,end.endpoint);
  const transfer = t => positionRig(bodies,start,end,route.at(t),t/route.duration);
  return {bodies,route,transfer,start,end};
}

test("all v1.2.1 trial frames preserve time, stage and fifteen rigid poses",()=>{
  assert.equal(meta.version,"1.2.1");
  assert.equal(meta.parts.length,123);
  assert.equal(Object.keys(meta.cases).length,9);
  assert.equal(Object.values(meta.cases).filter(c=>c.passed).length,5);
  assert.deepEqual(meta.bench,{passed:52,count:85});
  let count = 0;
  for (const [id,trial] of Object.entries(meta.cases)) {
    const data = frames(id);
    assert.equal(data.length,trial.frames*108);
    assert.ok(data.every(Number.isFinite));
    assert.equal(Boolean(trial.obstruction),!trial.passed);
    for (let i=0;i<data.length;i+=108) {
      if (i) assert.ok(data[i]>data[i-108]);
      assert.ok(meta.stages[data[i+1]]);
      for (let j=i+6;j<i+108;j+=7) {
        assert.ok(Math.abs(Math.hypot(...data.subarray(j,j+4))-1)<1e-6);
      }
      count++;
    }
  }
  assert.equal(count,14775);
  assert.equal(meta.frames,count);
});

test("the connecting route matches every recorded body at both handoffs",async()=>{
  const {bodies,route,transfer,start,end} = await setup();
  for (const [record,t] of [[start,0],[end,route.duration]]) {
    record.sample(bodies,record.duration);
    const saved = bodies.map(b=>b.clone());
    transfer(t);
    for (let i=1;i<bodies.length;i++) {
      assert.ok(saved[i].position.distanceTo(bodies[i].position)<1e-6);
      assert.ok(saved[i].quaternion.angleTo(bodies[i].quaternion)<1e-6);
    }
  }
  end.sample(bodies,0);
  assert.ok(bodies[15].position.z<3.44);
});

test("poses, camera and equipment stay continuous at every chapter and during seeks",async()=>{
  const {bodies,route,transfer} = await setup();
  const near = (a,b) => assert.ok(Math.abs(a-b)<1e-7,a+" != "+b);
  for (const {start,seconds} of route.segments) {
    const left=route.at(start-.00001), right=route.at(start+.00001);
    for (const key in left) if (key!=="action") near(left[key],right[key]);
    for (let i=0;i<=100;i++) {
      const t=start+seconds*i/100, p=route.at(t);
      if (p.action==="ladder") {
        near(p.roll,0);
        near(p.y,-1.68-5.82*p.ladder);
        near(p.z,12.6-11.78*p.ladder);
      }
      if (p.action==="road") {
        near(p.y,p.truck);
        near(p.z,.82);
      }
      if (p.action==="gate" && p.extension===1) near(p.z,p.gate);
      if (p.action==="elevator") {
        near(p.z,p.cabin);
        near(p.roll,90);
        near(p.doors,0);
        near(p.yaw,60);
      }
      if (p.action==="boarding" || p.action==="exit") near(p.doors,1);
      if (p.doors>0) assert.ok(p.cabin===0 || p.cabin===3.2);
    }
    const middle=start+seconds/2;
    transfer(middle);
    const before=bodies.map(b=>b.clone());
    transfer(route.duration);
    transfer(0);
    transfer(middle);
    bodies.forEach((b,i)=>{
      assert.ok(before[i].position.equals(b.position));
      assert.ok(before[i].quaternion.equals(b.quaternion));
    });
  }
});
