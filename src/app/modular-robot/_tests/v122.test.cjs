/* eslint-disable @typescript-eslint/no-require-imports -- Node's CommonJS test runner. */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {gunzipSync}=require("node:zlib");
const data=require("../_data/v122.json");
const {sites,fleet,totals}=data;
const assets="../../../../public/modular-robot/";
const path=name=>resolve(__dirname,assets,"journey/v122",name);
const json=name=>JSON.parse(readFileSync(path(name+".json")));
const values=name=>{
  const b=readFileSync(path(name+".bin"));
  return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4);
};

test("v1.2.2 replays all nine 0.4.4 rooms with their correct start offsets and stops",async()=>{
  const meta=json("replay");
  assert.equal(meta.version,"1.2.2");
  assert.equal(data.apartment_dataset,"0.4.4");
  assert.equal(data.truck_dataset,"0.2.0");
  assert.equal(data.end_to_end_tested,false);
  assert.deepEqual(meta.parts,require(assets+"journey/v121/replay.json").parts);
  assert.equal(meta.frames,15261);
  assert.equal(Object.values(meta.cases).filter(r=>r.passed).length,5);
  assert.deepEqual(meta.cases.bangbae_grand_xi.shift,[-120,-120]);
  assert.deepEqual(meta.cases.olympic.shift,[-120,0]);
  assert.deepEqual(meta.cases.mokdong.shift,[-240,0]);
  assert.equal(meta.cases.mokdong.frames,898);
  assert.equal(meta.cases.mokdong.obstruction,"M2000639");
  assert.equal(meta.cases.onebailey.unsupportedMs,1);
  const {recording}=await import(assets+"journey-v121.js");
  const {Group}=await import(assets+"three.module.min.js");
  const bodies=Array.from({length:16},()=>new Group());
  let count=0;
  for (const row of sites) {
    const id=row.site, c=meta.cases[id], room=json(id), frames=values(id);
    assert.ok(room.doors.length && room.walls.length);
    assert.equal(c.passed,row.indoor==="BEDROOM_EXIT");
    assert.equal(c.obstruction,row.block);
    if (!c.passed) assert.ok(room.walls.concat(room.doors).some(([name])=>name===row.block));
    assert.equal(frames.length,c.frames*108);
    assert.ok(frames.every(Number.isFinite));
    for(let j=0;j<frames.length;j+=108) {
      if (j) assert.ok(frames[j]>frames[j-108]);
      assert.ok(meta.stages[frames[j+1]]);
      for (let q=j+6;q<j+108;q+=7) assert.ok(Math.abs(Math.hypot(...frames.subarray(q,q+4))-1)<1e-5);
      count++;
    }
    const r=recording(frames,room,c,[0,0,0]);
    r.sample(bodies,0);
    assert.deepEqual(bodies[1].position.toArray(),Array.from(frames.slice(3,6)));
    assert.ok(r.sample(bodies,r.duration).roll>89);
  }
  assert.equal(count,meta.frames);
});

test("all 585 tracks stop at the permitted pose, including blocked starts and deployment limits",async()=>{
  const {makeTrack}=await import(assets+"truck-v122.js");
  let inbound=0,local=0,samples=0,blockedStarts=0,deploy=0,passed=0;
  const margins=[];
  for(const row of sites) {
    const id=row.site+"-routes", routes=json(id), bytes=values(id);
    assert.ok(bytes.every(Number.isFinite));
    const world=new Set();
    for (let i=0;i<20*routes.worldCount;i+=20) {
      world.add(bytes[i]);
      assert.ok([0,1,2].includes(bytes[i+1]));
    }
    assert.equal(routes.trials.length,65);
    assert.deepEqual(routes.trials.filter(t=>t.approach==="inbound").map(t=>t.status),row.inbound);
    let offset=0,docked=0,reached=0;
    for (const t of routes.trials) {
      const truck=fleet.find(f=>f.id===t.truck);
      assert.ok(truck);
      assert.equal(t.offset,offset);
      assert.equal(t.count===t.samples,["clear","dock"].includes(t.status));
      if (t.obstacle) assert.ok(world.has(t.highlight));
      if (t.status==="reserve") margins.push([row.site,t.truck.slice(0,2)]);
      if (t.approach==="inbound") {
        inbound++;
        samples+=t.samples;
        if (t.status==="clear") passed++;
      } else {
        local++;
        if (t.status==="clear") docked++;
        if (t.count===t.samples) reached++;
        if (t.status==="dock") deploy++;
      }
      const start=routes.worldCount*20+5*offset;
      const poses=bytes.subarray(start,start+5*t.count);
      const track=makeTrack(poses,truck,routes.gate);
      assert.ok(track.gateFraction>=0 && track.gateFraction<=1);
      if (!t.count) {
        assert.equal(track.sample(0),null);
        assert.equal(track.sample(1),null);
        assert.equal(t.focus.length,3);
        blockedStarts++;
      } else {
        assert.deepEqual(track.sample(0),poses.subarray(0,5));
        assert.deepEqual(track.sample(1.01),poses.subarray(-5));
        for (let i=1;i<t.count;i++) {
          const f=track.distances[i]/track.distances.at(-1);
          const p=track.sample(f);
          const j=i*5;
          assert.ok(Math.hypot(p[0]-poses[j],p[1]-poses[j+1],p[2]-poses[j+2])<.0001);
          assert.ok(Math.abs((p[3]-poses[j+3]+540)%360-180)<.001);
          assert.ok(Math.abs(p[4]-poses[j+4])<.001);
          assert.ok(track.distances[i]-track.distances[i-1]<.25);
        }
      }
      offset+=t.count;
    }
    assert.equal(bytes.length,routes.worldCount*20+offset*5);
    assert.equal(docked,row.local_dock);
    assert.equal(reached,row.local_clear);
  }
  assert.deepEqual([inbound,passed,samples,local,deploy,blockedStarts],[45,27,49630,540,2,403]);
  assert.deepEqual(margins,[["hannam","04"],["olympic","04"]]);
  assert.equal(sites.find(row=>row.site==="onebailey").crosses_portal,false);
  assert.equal(sites.find(row=>row.site==="bangbae_grand_xi").inbound_trucks.length,0);
  assert.equal(sites.reduce((n,r)=>n+r.local_dock,0),107);
  assert.equal(sites.reduce((n,r)=>n+r.local_clear,0),109);
  assert.equal(totals.trees,72);
  assert.equal(totals.landscape,936);
  const wrap=makeTrack(new Float32Array([0,0,0,359,1,1,0,0,1,3]),{axle:0,length:4},[0,0]);
  assert.deepEqual(wrap.sample(.5),[.5,0,0,360,2]);
});

test("five original truck meshes support each supplied configuration with shared geometry",async()=>{
  const {buildTruck}=await import(assets+"truck-v122.js");
  assert.equal(fleet.length,5);
  for (const spec of fleet) {
    const raw=gunzipSync(readFileSync(path(spec.id+".bin")));
    const header=JSON.parse(raw.toString("utf8",4,4+raw.readUInt32LE(0)));
    assert.deepEqual(Object.keys(header.modes),spec.modes);
    assert.equal(spec.modes.includes("ground"),spec.id.startsWith("02"));
    const {truck,setMode}=buildTruck(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),null);
    assert.equal(truck.children.length,header.counts.length);
    const index=truck.children[0].geometry.index;
    assert.ok(index.array.every(i=>i<header.vertices));
    for(const mode of spec.modes) {
      assert.deepEqual(header.modes[mode],header.modes.closed);
      setMode(mode);
      for(const mesh of truck.children) {
        assert.equal(mesh.geometry.index,index);
        assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
      }
    }
  }
});

test("cargo clearance is a separate condition from ingress and bedroom success",()=>{
  assert.equal(data.loading.length,20);
  assert.equal(data.loading.filter(r=>!r.height&&!r.clear).length,10);
  for (const cargo of ["bed_upright","wardrobe_200kg"]) {
    const winners=data.loading.filter(r=>r.cargo===cargo&&r.clear);
    assert.ok(winners.every(r=>r.height===20&&r.gap===8));
    assert.deepEqual(winners.map(r=>r.truck),data.cargo_at_20mm[cargo]);
  }
  for(const s of sites) {
    assert.deepEqual(s.bed_screen,s.indoor==="BEDROOM_EXIT" ?
      s.inbound_trucks.filter(t=>data.cargo_at_20mm.bed_upright.includes(t)):[]);
    assert.deepEqual(s.wardrobe_truck_screen,s.inbound_trucks.filter(t=>data.cargo_at_20mm.wardrobe_200kg.includes(t)));
  }
});
