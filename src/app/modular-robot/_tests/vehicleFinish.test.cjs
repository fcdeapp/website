/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {unzipSync}=require("node:zlib");
const assets="../../../../public/modular-robot/";
function packed(name) {
  const raw=unzipSync(readFileSync(resolve(__dirname,assets,"journey",name+".bin")));
  return raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
}
function batches(group) {
  const result=[];
  group.traverse(mesh=>{if(mesh.isInstancedMesh)result.push(mesh)});
  return result;
}
function verify(group,apply) {
  const parts=batches(group);
  const state=parts.map(m=>[m.count,m.instanceMatrix.array.slice(),m.instanceColor?.array.slice()]);
  apply(group);
  const posed=batches(group);
  const finishes=new Map();
  assert.equal(posed.length,parts.length);
  for(const [i,mesh] of posed.entries()) {
    assert.equal(mesh,parts[i]);
    assert.equal(mesh.count,state[i][0]);
    assert.deepEqual(mesh.instanceMatrix.array,state[i][1]);
    assert.deepEqual(mesh.instanceColor?.array,state[i][2]);
    const mat=mesh.material;
    assert.match(mat.name,/^vehicle-/);
    finishes.set(mat.name,mat);
  }
  const glass=finishes.get("vehicle-glass"),paint=finishes.get("vehicle-paint");
  assert.ok(glass.clearcoat>paint.clearcoat&&paint.clearcoat>0);
  assert.ok(glass.roughness<paint.roughness);
  assert.ok(finishes.get("vehicle-rubber").roughness>paint.roughness);
  assert.ok(finishes.get("vehicle-polished").metalness>.85);
  return finishes;
}

test("all five transport trucks retain their moving instances and per-part finishes",async()=>{
  const {fleet,rearMotion}=await import(assets+"move-v123.js");
  const {finishTruck}=await import(assets+"vehicle-finish.js");
  const {buildTruck}=await import(assets+"truck-v122.js");
  for(const [id,spec] of Object.entries(fleet)) {
    const model=buildTruck(packed("v124/"+id),null);
    const animate=rearMotion(model,spec.sill);
    const finishes=verify(model.truck,finishTruck);
    assert.ok(finishes.has("vehicle-timber"));
    const seats=model.truck.children.map(m=>m.material);
    for(const f of [.5,1,0]) {
      animate(f);
      model.truck.children.forEach((mesh,i)=>assert.equal(mesh.material,seats[i]));
    }
  }
});

test("both lifting vehicles retain the satin rail finish through descent",async()=>{
  const {ladderStation}=await import(assets+"move-v123.js");
  const {finishLadder}=await import(assets+"vehicle-finish.js");
  for(const id of ["06","07"]) {
    const station=ladderStation(packed("v125/ladder-"+id));
    const finishes=verify(station.group,finishLadder);
    assert.ok(finishes.get("vehicle-rail").metalness>.65);
    assert.ok(station.sample(0).z>station.sample(1).z);
  }
});
