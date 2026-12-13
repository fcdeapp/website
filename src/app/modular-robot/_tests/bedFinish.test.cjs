/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const assets='../../../../public/modular-robot/';
const meta=require(assets+'journey/v125/replay.json');

test('bed finishes preserve the recorded envelope and all rigid transforms',async()=>{
  const T=await import(assets+'three.module.min.js');
  const {createRig}=await import(assets+'journey-v121.js');
  const {dressBed}=await import(assets+'bed-finish.js');
  const box=new T.BoxGeometry(),scene=new T.Scene();
  const bed=createRig({scene,box},meta.parts,null,meta.names)[15];
  const before=bed.children.map(mesh=>{mesh.updateMatrix();return mesh.matrix.clone()});
  dressBed(bed,meta);
  assert.equal(bed.children.length,before.length);
  for(const [i,mesh] of bed.children.entries()) {
    mesh.updateMatrix();
    assert.ok(mesh.matrix.equals(before[i]),mesh.name);
    mesh.geometry.computeBoundingBox();
    const {min,max}=mesh.geometry.boundingBox;
    for(const axis of ['x','y','z']){
      assert.ok(Math.abs(min[axis]+.5)<1e-6,mesh.name);
      assert.ok(Math.abs(max[axis]-.5)<1e-6,mesh.name);
    }
    for(const attr of Object.values(mesh.geometry.attributes))assert.ok(attr.array.every(Number.isFinite));
  }
  assert.equal(box.getAttribute('position').count,24);
  const mattress=bed.getObjectByName('mattress');
  assert.equal(mattress.material.name,'quilted-linen');
  assert.ok(mattress.geometry.getAttribute('position').count>24);
  assert.equal(bed.children.filter(m=>m.material.name==='transport-webbing').length,6);
  assert.equal(bed.children.filter(m=>m.material.name==='oak').length,34);
  const shader={...T.ShaderLib.standard};
  mattress.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/bedLocal=/);
  assert.match(shader.fragmentShader,/abs\(bedLocal\.z\)/);
  assert.match(shader.fragmentShader,/dFdx\(reliefBed\)/);
});
