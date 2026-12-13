/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test,describe}=require("node:test");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {inflateSync,gunzipSync}=require("node:zlib");
// Run each archived release against its original expectations and the shared player.
for (const tag of ["v123","v124","v125"]) describe(tag,()=>{
const latest=tag==="v125",current=tag!=="v123";
const access=latest?"v124":tag;
const report=require("../_data/"+access+".json");
const assets="../../../../public/modular-robot/";
const file=name=>readFileSync(resolve(__dirname,assets,"journey",
  name.includes("-routes")||name.startsWith("seoul")||name.startsWith("catalog/")||/^0[1-5]_/.test(name)?access:tag,name));
const json=name=>JSON.parse(file(name+".json"));
const binary=bytes=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length);
const sites=report.sites.map(s=>s.site);
const meta=json("replay");

test("the current room, truck and cargo releases agree with the release report",()=>{
  assert.equal(report.version,current?"1.2.4":"1.2.3");
  assert.equal(meta.version,latest?"1.2.5":report.version);
  assert.deepEqual([report.apartment_dataset,report.truck_dataset,report.furniture_dataset],current?["0.5.0","0.6.0","0.17"]:["0.4.6","0.3.0","0.13"]);
  assert.equal(report.end_to_end_tested,false);
  if(!latest){
    assert.equal(meta.cases.jamsil.passed,current);
    assert.equal(meta.cases.jamsil.obstruction,current?null:"D41_02_stop_R_000");
    assert.equal(report.totals.physics_steps,current?761590:740920);
  }else{
    assert.equal(meta.steps,736440);
    assert.equal(meta.names.length,131);
    assert.deepEqual(Object.keys(meta.cases).filter(id=>meta.cases[id].passed),["apgujeong","bangbae_grand_xi","hannam"]);
    const compact=json("compact/replay");
    assert.equal(compact.steps,176500);
    assert.equal(compact.frames,3531);
    assert.ok(compact.cases.jamsil.passed&&compact.cases.onebailey.passed);
    for(const [name,c] of [...Object.entries(meta.cases),...Object.entries(compact.cases).map(([k,v])=>["compact/"+k,v])]){
      const force=new Float32Array(binary(file(name+"-wheels.bin")));
      assert.equal(force.length,c.frames*8);
      assert.ok(force.every(Number.isFinite));
    }
  }
  assert.equal(report.fleet[2].parts,current?2187:1591);
  const old=require(assets+"journey/v122/replay.json").parts;
  assert.notDeepEqual(meta.parts,old);
  const anchors=[3,7,9,17,25,33];
  Object.keys(require(assets+"electronics/v122/mounts.json")).forEach((i,k)=>{
    assert.deepEqual(meta.parts[latest?anchors[k]:i],old[i]);
  });
  let frames=0,passes=0;
  const tally={};
  for (const site of sites) {
    const c=meta.cases[site],room=json(site);
    const trace=new Float32Array(binary(file(site+".bin")));
    assert.equal(trace.length,108*c.frames);
    assert.ok(Math.abs(trace.at(-106)-90)<.001);
    if(c.obstruction) assert.ok(room.doors.concat(room.walls).some(([id])=>id===c.obstruction));
    if(c.passed) passes++;
    frames+=c.frames;
    const table=json(site+"-routes");
    const poses=new Float32Array(binary(file(site+"-routes.bin")));
    let offset=0;
    for(const trial of table.trials) {
      const kind=["inbound","native","detour","apron"].includes(trial.approach)?trial.approach:"local";
      const count=tally[kind]??=[0,0,0];
      count[0]++;
      if(trial.count===trial.samples) count[1]++;
      if(trial.status==="clear") {
        count[2]++;
        assert.equal(trial.count,trial.samples);
      }
      assert.equal(trial.offset,offset);
      offset+=trial.count;
    }
    assert.equal(poses.length,table.worldCount*20+offset*5);
    assert.ok(poses.every(Number.isFinite));
  }
  assert.deepEqual([frames,passes],latest?[14734,3]:current?[15236,5]:[14823,4]);
  assert.deepEqual(tally.local,[540,94,87]);
  assert.equal(tally.inbound[0],45);
  assert.equal(tally.inbound[2],current?29:30);
  assert.equal(tally.native[2],7);
  assert.equal(tally.native[0],10);
  assert.equal(tally.detour[2],4);
  if(current) {
    assert.deepEqual(tally.apron,[1,1,1]);
    assert.equal(Object.values(tally).reduce((n,group)=>n+group[0],0),600);
    const {bridge,sill,flat}=report.bridge.stats;
    assert.deepEqual([bridge.passes,sill.passes,flat.passes],[0,0,16]);
  }
});

test("all 72 ordered journeys have projected roads and match every body at both transfers",async()=>{
  const map=json("seoul");
  assert.equal(map.apartment,report.apartment_dataset);
  assert.deepEqual(Object.keys(map.points).sort(),sites.slice().sort());
  assert.equal(Object.keys(map.routes).length,72);
  const {roomRecord,transfer}=await import(assets+"move-v123.js");
  const {positionRig}=await import(assets+"journey-v121.js");
  const {Group}=await import(assets+"three.module.min.js");
  const bodies=Array.from({length:16},()=>new Group());
  const records=sites.map(id=>[0,1].map(i=>roomRecord(binary(file(id+".bin")),null,meta.cases[id],i)));
  const distance=([x,y],[u,v])=>Math.hypot(x-u,y-v);
  for(const [i,a] of sites.entries()) for(const [j,b] of sites.entries()) {
    const route=map.routes[a+"__"+b];
    if(i===j) {assert.equal(route,undefined);continue;}
    assert.ok(route.m>0&&route.points.length>2);
    assert.ok(distance(route.points[0],map.points[a])<20);
    assert.ok(distance(route.points.at(-1),map.points[b])<20);
    assert.equal(route.alternate,a==="eunma"||b==="eunma");
    const start=records[i][0],end=records[j][1];
    const allowed=report.sites[i].inbound[2]==="clear";
    const path=transfer(start.endpoint,end.endpoint,[allowed?10:0,12]);
    assert.equal(path.segments.some(s=>s.action==="departure"),allowed);
    for (const [room,t] of [[start,0],[end,path.duration]]) {
      room.sample(bodies,room.duration);
      const saved=bodies.map(o=>o.clone());
      positionRig(bodies,start,end,path.at(t),t/path.duration);
      for(let k=1;k<16;k++) {
        assert.ok(bodies[k].position.distanceTo(saved[k].position)<1e-6);
        assert.ok(bodies[k].quaternion.angleTo(saved[k].quaternion)<1e-6);
      }
    }
    for (const s of path.segments) {
      const left=path.at(s.time-.00001),right=path.at(s.time+.00001);
      for (const k in s.from) assert.ok(Math.abs(left[k]-right[k])<1e-7,k);
      const p=path.at(s.time+.5*s.seconds);
      if(p.action==="ladder") {assert.equal(p.roll,0);assert.ok(Math.abs(p.z-(12.44-11.4*p.sled))<1e-6);}
      if(p.action==="elevator") {assert.equal(p.cabin,p.z);assert.equal(p.doors,0);}
      if(["load","unload"].includes(p.action)) {assert.equal(p.rear,1);assert.equal(p.roll,90);}
      if(["departure","road","approach"].includes(p.action)) {
        assert.ok(Math.abs(p.y-p.truck-4.33)<1e-6);
        assert.equal(p.rear,0);
      }
    }
  }
});

if(!latest) test("vehicle deployment displays only instances present in each recorded configuration",async()=>{
  const {buildTruck}=await import(assets+"truck-v122.js");
  for (const vehicle of report.fleet) {
    const bytes=gunzipSync(file(vehicle.id+".bin"));
    const {modes}=JSON.parse(bytes.subarray(4,4+bytes.readUInt32LE(0)).toString());
    const {truck,setMode}=buildTruck(binary(bytes));
    for (const mode of [...vehicle.modes,"closed"]) {
      setMode(mode);
      const counts=truck.children.map(mesh=>mesh.count);
      assert.deepEqual(counts,modes[mode]);
      for (const mesh of truck.children) {
        assert.ok(mesh.count<=mesh.instanceMatrix.count);
        assert.ok(mesh.instanceMatrix.array.subarray(0,mesh.count*16).every(Number.isFinite));
      }
    }
  }
});

if(!latest) test("Mighty 03 rear motion reproduces the measured open and closed poses",async()=>{
  const {buildTruck}=await import(assets+"truck-v122.js");
  const {rearMotion}=await import(assets+"move-v123.js");
  const truck=buildTruck(binary(gunzipSync(file(report.fleet[2].id+".bin"))));
  const snapshot=()=>truck.truck.children.map(m=>m.instanceMatrix.array.slice(0,m.count*16));
  const closed=snapshot();
  truck.setMode("rear_only");
  const open=snapshot();
  const move=rearMotion(truck);
  move(.5);
  assert.notDeepEqual(snapshot(),closed);
  move(1);
  assert.deepEqual(snapshot().map(m=>m.length),open.map(m=>m.length));
  snapshot().forEach((rows,i)=>rows.forEach((v,k)=>assert.ok(Math.abs(v-open[i][k])<.00001)));
  move(0);
  assert.deepEqual(snapshot().map(m=>m.length),closed.map(m=>m.length));
  snapshot().forEach((rows,i)=>rows.forEach((v,k)=>assert.ok(Math.abs(v-closed[i][k])<.00001)));
});

if(!latest) test("100 original GLBs, 900 doorway trials and three profiles for each truck",()=>{
  const {items,targets,linked}=json("catalog/index");
  assert.equal(items.length,100);
  assert.equal(items.reduce((n,item)=>n+item.count,0),26147);
  for (const item of items) {
    const glb=inflateSync(file("catalog/"+item.id+".bin"));
    assert.equal(createHash("sha256").update(glb).digest("hex"),item.glb_sha256);
    const doc=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
    assert.equal(doc.nodes.filter(n=>n.mesh!=null).length,item.count);
    assert.ok(doc.nodes.filter(n=>n.mesh!=null).every(n=>n.translation&&!n.rotation&&!n.scale&&!n.matrix));
  }
  const tally={};
  for (const target of targets) {
    const {trials,boxes}=json("catalog/"+target.key);
    assert.ok(boxes.length);
    for(const {bottom_mm,reserve_mm,fits} of target.profiles) {
      const cases=trials.filter(r=>r.bottom_mm===bottom_mm&&r.reserve_mm===reserve_mm);
      assert.equal(new Set(cases.map(t=>t.id)).size,100);
      assert.equal(cases.filter(t=>t.clear).length,fits);
      const key=bottom_mm+"-"+reserve_mm;
      tally[key]=(tally[key]??0)+fits;
    }
  }
  assert.deepEqual(tally,{"120-10":552,"20-10":0,"20-0":436,"30-10":434});
  const candidates=items.filter(item=>item.payload==="within_200"&&/[1-4]/.test(item.matches));
  assert.ok(items.every(item=>/^[0-4]{45}$/.test(item.matches)));
  assert.equal(candidates.length,39);
  assert.equal(candidates.reduce((n,item)=>n+item.matches.replaceAll("0","").length,0),current?865:899);
  assert.equal(linked.products_for_review,39);
  assert.equal(linked.whole_transport_verified,false);
});

test("sampled transfer envelopes clear the example sill, cabin handrail and corridor",async()=>{
  const T=await import(assets+"three.module.min.js");
  const {roomRecord,transfer}=await import(assets+"move-v123.js");
  const {positionRig}=await import(assets+"journey-v121.js");
  const bodies=Array.from({length:16},()=>new T.Group());
  // Conservative boxes around the release's spheres, cylinders and boxes.
  const parts=meta.parts.map(([i,kind,,center,r,q])=>{
    const half=kind===6?r:[r[0],r[0],kind===5?r[1]:r[0]];
    const mesh=new T.Mesh(new T.BoxGeometry(...half.map(v=>2*v)));
    mesh.position.fromArray(center);
    mesh.quaternion.set(q[1],q[2],q[3],q[0]);
    bodies[i].add(mesh);
    return mesh;
  });
  const records=sites.map(id=>[0,1].map(i=>roomRecord(binary(file(id+".bin")),null,meta.cases[id],i)));
  const cx=-4.95,cy=-46+8.858239+3.62;
  const box=new T.Box3();
  let nearRail=Infinity;
  for(const [a] of records) for(const [,b] of records) {
    if(a.info===b.info) continue;
    const path=transfer(a.endpoint,b.endpoint);
    for (const s of path.segments) {
      if (!["window","board","elevator","exit","corridor"].includes(s.action)) continue;
      for (let i=0;i<=32;i++) {
        const t=s.time+s.seconds*i/32,p=path.at(t);
        positionRig(bodies,a,b,p,t/path.duration);
        for (const body of bodies) body.updateMatrixWorld(true);
        for(const mesh of parts) {
          const {min,max}=box.setFromObject(mesh);
          if (s.action==="window" && min.y<.1 && max.y>-.1) {
            assert.ok(min.z>12.359 && max.z<14.247 && min.x>.25 && max.x<4.25);
          }
          if (s.action==="corridor") assert.ok(min.y>cy-3.62-.685 && max.y<cy-3.62+.685);
          if (max.y<cy-1.28 || min.y>cy+1.2) continue;
          assert.ok(min.x>cx-1 && max.x<cx+1 && max.y<cy+1.1);
          if (min.z-p.z<1.04 && max.z-p.z>.96) nearRail=Math.min(nearRail,cy+1.0175-max.y);
          if (min.y<cy-1.25) assert.ok(min.x>cx-.65 && max.x<cx+.65);
          if (p.doors<1) assert.ok(min.y>cy-1.29);
        }
      }
    }
  }
  assert.ok(Number.isFinite(nearRail)&&nearRail>.02);
});

});
