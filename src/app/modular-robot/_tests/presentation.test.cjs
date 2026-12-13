/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {unzipSync}=require("node:zlib");
const access=require("../_data/v124.json");
const facts=require("../_data/v125.json");
const assets="../../../../public/modular-robot/";
const read=name=>readFileSync(resolve(__dirname,assets,"journey",name));
const packed=name=>new Uint8Array(unzipSync(read(name+".bin"))).buffer;
const json=name=>JSON.parse(read("v125/"+name+".json"));

test("district surfaces retain elevation bounds and gate spans for all nine sites",async()=>{
  const {districtModel}=await import(assets+"district-v125.js");
  for(const {site} of access.sites) {
    const info=json(site+"-site");
    const {scene,width}=districtModel(packed("v125/"+site+"-district"),info);
    assert.ok(width>100);
    const ground=scene.children[0].geometry;
    assert.equal(ground.index.count,info.ground*3);
    const {min,max}=ground.boundingBox;
    assert.ok(Math.abs(min.z-info.elevation[0])<.001&&Math.abs(max.z-info.elevation[1])<.001);
    assert.ok(max.z-min.z>info.step);
    assert.equal(info.registration,"UNKNOWN");
    const [,,,w,d,h]=info.lintel;
    assert.ok(Math.max(w,d)>4&&h>.2&&h<.6);
    const parts=Object.values(info.parts);
    assert.ok(parts.includes("frame")&&parts.includes("road"));
    const room=json(site),surface=json(site+"-surfaces");
    const ids=new Set([...room.walls,...room.doors].map(r=>r[0]));
    for(const [id] of surface.floors) {
      assert.ok(!ids.has(id));
      ids.add(id);
    }
    assert.ok(surface.floors.length);
    for(const [id,shape] of Object.entries(surface.shapes)) {
      assert.ok(ids.has(id));
      assert.ok(shape===-1||surface.meshes[shape-1]);
    }
  }
});

test("Hannam door skins form one 820 mm leaf after applying local transforms",async()=>{
  const {roomPositions}=await import(assets+"surfaces.js");
  const {Box3}=await import(assets+"three.module.min.js");
  const {doors,walls}=json("hannam"),{shapes,meshes}=json("hannam-surfaces");
  const skin=doors.concat(walls).filter(r=>r[0].startsWith("D42_01_skin"));
  assert.equal(skin.length,118);
  const points=[];
  for(const row of skin)roomPositions(row,...meshes[shapes[row[0]]-1],points,points.length);
  const {min,max}=new Box3().setFromArray(points);
  assert.ok(Math.abs(max.y-min.y-.82)<.00001);
});

test("both GLBs drive a continuous transfer with each of the five trucks",async()=>{
  const {ladderStation,transfer,fleet}=await import(assets+"move-v123.js");
  const pose={x:3,y:4,z:12,yaw:0,axis:1.005,roll:90};
  for(const id of ["06","07"]) {
    const station=ladderStation(packed("v125/ladder-"+id));
    assert.equal(station.low,363);
    assert.ok(station.high>400&&station.high<500);
    assert.ok(Math.abs(station.sample(0).z-12.44)<1e-5);
    for(const truck of access.fleet) {
      const spec=fleet[truck.id];
      assert.ok(Math.abs(spec.deck-truck.deck-.02)<1e-6);
      assert.ok(Math.abs(spec.axle-truck.axle)<1e-6);
      assert.equal(spec.length,truck.length);
      const loading=facts.loading.find(r=>r.truck===truck.id&&r.height===20&&r.cargo==="bed_upright");
      const path=transfer(pose,{...pose,z:3.2},[10,12],spec,station);
      const actions=path.segments.map(s=>s.action);
      assert.equal(actions.includes("load"),loading.clear);
      assert.equal(actions.includes("separate"),!loading.clear);
      const road=actions.indexOf("road");
      assert.deepEqual(actions.slice(road-1,road+2),["originTerrain","road","destinationTerrain"]);
      for(const {time,action,seconds,from} of path.segments) {
        const left=path.at(time-1e-5),right=path.at(time+1e-5);
        for(const key of Object.keys(from))assert.ok(Math.abs(left[key]-right[key])<1e-5,action+" "+key);
        for(let j=1;j<=5;j++) {
          const p=path.at(time+seconds*j/6);
          if(action==="ladder") {
            const tray=station.sample(p.sled);
            assert.ok(Math.hypot(p.x-tray.x,p.y-tray.y,p.z-tray.z)<1e-6);
          }
          if(action==="approach") {
            assert.equal(p.showLoad,Number(loading.clear));
            assert.equal(p.z,spec.deck);
            if(loading.clear)assert.ok(Math.abs(p.y-p.truck-spec.cargo)<1e-6);
          }
        }
      }
    }
  }
});

test("all truck hinges and bridge instances match the two source poses after seeking",async()=>{
  const {buildTruck}=await import(assets+"truck-v122.js");
  const {rearMotion,fleet}=await import(assets+"move-v123.js");
  for(const {id} of access.fleet) {
    const model=buildTruck(packed("v124/"+id));
    const snapshot=()=>model.truck.children.map(m=>m.instanceMatrix.array.slice(0,m.count*16));
    const closed=snapshot();
    model.setMode("rear_only");
    const open=snapshot(),move=rearMotion(model,fleet[id].sill);
    move(.64);
    assert.ok(snapshot().every(m=>m.every(Number.isFinite)));
    move(1);
    assert.deepEqual(snapshot(),open);
    move(.3);
    move(0);
    assert.deepEqual(snapshot(),closed);
  }
});
