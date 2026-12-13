/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {inflateSync}=require("node:zlib");
const facts=require("../_data/v125.json");
const assets="../../../../public/modular-robot/";
const read=name=>readFileSync(resolve(__dirname,assets,"journey/v125",name));
const bytes=name=>{
  const raw=inflateSync(read(name+".bin"));
  return raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
};

test("1.2.5 reference wheel, tread width and axle assembly match the review",async()=>{
  const {assembly}=await import(assets+"mechanics-v125.js");
  const {Box3,Vector3}=await import(assets+"three.module.min.js");
  const wheel=assembly(bytes("wheel"));
  const size=new Box3().setFromObject(wheel).getSize(new Vector3());
  assert.equal(facts.article,"459784");
  assert.deepEqual(size.toArray().map(x=>Math.round(x*1000)),[100,100,40]);
  const axle=assembly(bytes("axle"));
  assert.equal(axle.children.length,24);
  assert.ok(axle.children.every(part=>Number.isFinite(part.userData.layer)));
});

test("ladder models interpolate the 25 Hz joints and end at the audited platform heights",async()=>{
  const {ladder}=await import(assets+"mechanics-v125.js");
  const {Scene}=await import(assets+"three.module.min.js");
  for(const [id,height] of [["06",24.6167],["07",44.6069]]){
    const scene=new Scene(),move=ladder(bytes("ladder-"+id),scene);
    let previous=move(0).clone();
    for(let frame=.5;frame<=625;frame+=.5){
      const point=move(frame);
      assert.ok(point.distanceTo(previous)<.3);
      previous.copy(point);
    }
    assert.ok(Math.abs(previous.z+.09-height)<.001);
    assert.ok(scene.children[0].children.length>=33);
  }
});

test("all six solver traces have 263 complete frames and retain the measured contact counts",()=>{
  assert.equal(facts.placements.length,48);
  assert.equal(facts.placements.filter(p=>p.reached).length,44);
  assert.equal(facts.reach.aligned,0);
  assert.equal(facts.descents.length,6);
  for(const test of facts.descents){
    const key=["ladder",test.vehicle,test.bed?"bed":"wardrobe",test.seconds===10.48?1:4].join("-");
    const {items,wheels,force}=JSON.parse(read(key+".json"));
    const samples=new Float32Array(bytes(key));
    assert.equal(samples.length,263*items.length*12);
    assert.ok(samples.every(Number.isFinite));
    assert.equal(wheels.length,263);
    assert.equal(force.length,263);
    assert.equal(Math.min(...wheels),test.wheels);
  }
});

test("truck checks, wear controls and corrected replay totals use the same release",()=>{
  const dry=JSON.parse(read("replay.json"));
  const compact=JSON.parse(read("compact/replay.json"));
  assert.equal(facts.version,dry.version);
  assert.equal(facts.version,compact.version);
  assert.equal(facts.loading.length,20);
  assert.ok(facts.loading.filter(row=>row.clear).every(row=>row.height===20));
  assert.equal(facts.loading.filter(row=>row.clear).length,4);
  assert.deepEqual(facts.conditions,{dry:3,wet:3,worn:0,compact:2});
  assert.equal(facts.corrected,3);
  assert.equal(Object.values(dry.cases).reduce((n,c)=>n+c.unsupportedMs,0),14);
  assert.equal(Math.max(...Object.values(dry.cases).map(c=>c.peakWheel)).toFixed(2),"893.52");
  assert.deepEqual(facts.bridge,{bridge:0,sill:0,flat:16});
});
