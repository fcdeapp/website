/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {inflateSync}=require('node:zlib');
const assets='../../../../public/modular-robot/';
const meta=require(assets+'journey/v125/replay.json');
const packed=inflateSync(readFileSync(resolve(__dirname,assets,'journey/v125/studio-rig.bin')));
const bytes=packed.buffer.slice(packed.byteOffset,packed.byteOffset+packed.byteLength);
const near=(a,b,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,a+' ≠ '+b);

test('Blender assemblies preserve replay anchors, wheel handedness and shared finishes',async()=>{
  const T=await import(assets+'three.module.min.js');
  const {createRig}=await import(assets+'journey-v121.js');
  const {studioRig,groundWheels}=await import(assets+'studio-rig.js');
  const {surface}=await import(assets+'surfaces.js');
  const scene=new T.Scene(),box=new T.BoxGeometry();
  const bodies=createRig({scene,box},meta.parts,null,meta.names);
  const bed=bodies[15].children.slice();
  const matrices=bodies.map((body,i)=>{
    body.position.set(i,-i,i*.1);
    body.rotation.z=i/7;
    body.updateMatrix();
    return body.matrix.clone();
  });
  studioRig(bytes)(bodies,meta);
  assert.ok(bodies[15].children.every((m,i)=>m===bed[i]));
  const groups={pod:[],wheel:[],swivel:[],column:[]};
  const unique=new Set(),finishes=new Map();
  for(const [i,body] of bodies.entries()) {
    body.updateMatrix();
    assert.ok(body.matrix.equals(matrices[i]));
    for (const group of body.children) {
      if(!group.isGroup)continue;
      groups[group.name].push(group);
      for(const part of group.children) {
        const g=part.geometry;
        if(unique.has(g))continue;
        unique.add(g);
        assert.ok(part.material.isMeshStandardMaterial);
        finishes.set(part.name,part.material);
        const {normal,position}=g.attributes;
        assert.ok(position.array.every(Number.isFinite));
        assert.ok(g.index.array.every(n=>n<position.count));
        for(let k=0;k<normal.count;k++)near(Math.hypot(normal.getX(k),normal.getY(k),normal.getZ(k)),1,.001);
      }
    }
  }
  assert.equal(groups.pod.length,4);
  assert.equal(groups.wheel.length,8);
  assert.equal(groups.swivel.length,4);
  assert.equal(groups.column.length,2);
  assert.equal(unique.size,16);
  assert.equal(finishes.size,7);
  const shell=finishes.get('Satin aluminium'),hub=finishes.get('Machined hub'),rubber=finishes.get('Moulded tread');
  near(shell.color.r,.47); near(shell.metalness,.68); near(shell.roughness,.33);
  near(hub.metalness,.92); near(hub.roughness,.205);
  near(rubber.roughness,.56); near(rubber.metalness,.02);
  assert.ok(finishes.get('Sensor glass').isMeshPhysicalMaterial);
  const extent=group=>new T.Box3().setFromObject(group.clone(),true);
  const pod=extent(groups.pod[0]);
  for(const [j,r] of [.16,.092,.03].entries()){
    near(pod.max.getComponent(j),r,.0002);
    near(pod.min.getComponent(j),-r,.0002); // raised insignia
  }
  const plate=extent(groups.swivel[0]);
  near(plate.max.z,.071);near(plate.min.z,.03);
  for(const [i,wheel] of groups.wheel.entries()) {
    const {min,max}=extent(wheel);
    near(min.z,-.05,.000025);near(max.z,.05,.000025); // faceted tyre chord
    near(i%2?min.y:max.y,i%2?-.024:.024);
    assert.equal(wheel.parent.children.length,1);
  }
  const floor=new T.Mesh(box,surface('oak'));
  groundWheels(floor,bodies);
  const shader={...T.ShaderLib.standard,uniforms:{}};
  floor.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/scaleMeters/);
  assert.match(shader.fragmentShader,/nearFloor/);
  for(const [i,axle] of shader.uniforms.axles.value.entries())assert.equal(axle,groups.wheel[i].parent.position);
});

test('inspection follows the carrier, without spinning on steering or moving the replay',async()=>{
  const T=await import(assets+'three.module.min.js');
  const {moduleCamera}=await import(assets+'move-v123.js');
  const bodies=[null,new T.Group(),new T.Group()];
  const pod=bodies[2];
  pod.position.set(3.1,-2,12.05);
  const view={camera:new T.PerspectiveCamera(),clientWidth:1178,clientHeight:565,dataset:{zoom:'1'},
    sun:new T.DirectionalLight(),cut:new T.Plane(),foreground:new T.Plane(),renderFrame(target){
      assert.ok(target.equals(pod.position));
    }};
  moduleCamera(view,bodies);
  const eye=view.camera.position.clone();
  pod.rotation.z=Math.PI/2;
  moduleCamera(view,bodies);
  assert.ok(view.camera.position.equals(eye));
  assert.ok(view.cut.distanceToPoint(eye)<0);
  assert.ok(view.cut.distanceToPoint(pod.position)>.19);
  view.dataset.zoom='2';
  moduleCamera(view,bodies);
  assert.ok(view.camera.position.distanceTo(pod.position)<eye.distanceTo(pod.position));
  view.dataset.zoom='1';
  view.clientWidth=350;view.clientHeight=350;
  moduleCamera(view,bodies);
  assert.ok(view.camera.position.distanceTo(pod.position)>eye.distanceTo(pod.position));
  assert.deepEqual(pod.position.toArray(),[3.1,-2,12.05]);
});
