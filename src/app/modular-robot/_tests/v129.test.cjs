/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {gunzipSync}=require("node:zlib");
const dir="../../../../public/modular-robot/";
const read=file=>readFileSync(resolve(__dirname,dir,"journey",file));
const index=JSON.parse(read("v129/index.json")),summary=require("../_data/v129.json");
const detail=require("../_data/detail.json");
const buffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);

test("the 1.2.9 comparisons keep the pilot, different start distances and scout subsets separate",()=>{
  assert.equal(summary.version,"1.2.9");
  assert.equal(summary.pilot,20);
  const score=rows=>[rows.filter(r=>r.passed).length,rows.length];
  for(const [topic,n] of Object.entries(summary.counts))assert.equal(index[topic].length,n);
  for(const [method,passed] of [["original",129],["revised",153]]) {
    const runs=index.sweep.filter(r=>r.method===method);
    const near=runs.filter(r=>r.distance===1.8);
    assert.deepEqual(score(near),[passed,1089]);
    assert.deepEqual(score(near),summary.controllers[method]);
    assert.equal(near.filter(r=>r.samples===1&&r.seconds===.01).length,936);
    assert.equal(new Set(near.map(r=>[r.site,r.yaw,r.offset].join("/"))).size,1089);
    assert.deepEqual(score(runs.filter(r=>r.distance===3.5)),[0,45]);
  }
  for(const topic of ["transfer","scout"])for(const [method,result] of Object.entries(summary[topic])){
    assert.deepEqual(score(index[topic].filter(r=>r.method===method)),result);
  }
  const original=index.scout.filter(r=>r.method==="O0");
  assert.equal(original.filter(r=>r.contact).length,1);
  assert.deepEqual(score(original.filter(r=>r.kind==="mixed")),summary.pedestrian);
});

test("2,779 trial assets decode, including single-frame stops, in their original time base",async()=>{
  const {record,unpackStudy}=await import(dir+"study-v126.js");
  const assets=new Set(),uids=new Set();
  let packet,name,frames=0;
  for(const row of Object.values(index).flat()){
    const [,file,slot]=row.asset.split("/");
    if(file!==name){
      name=file;
      packet=buffer(gunzipSync(read("v129/"+name+".bin")));
    }
    const {h,timeline,poses,duration}=record(unpackStudy(packet,+slot));
    assets.add(row.asset);
    uids.add(h.uid);
    assert.equal(row.samples,h.n);
    assert.ok(Math.abs(duration-row.seconds)<.0002);
    assert.ok(poses.every(Number.isFinite));
    for(let i=0;i<h.n;i++){
      assert.ok(h.labels[timeline[i*9+1]]);
      if(i)assert.ok(timeline[i*9]>timeline[(i-1)*9]);
    }
    frames+=h.n;
  }
  assert.equal(assets.size,2779);
  assert.equal(uids.size,assets.size);
  assert.equal(frames,627430);
  assert.equal(frames,summary.frames);
  assert.throws(()=>unpackStudy(packet,16));
  assert.throws(()=>unpackStudy(packet.slice(0,81),0));
});

test("the detail calculator reconciles all five source budgets and leaves missing battery values unknown",async()=>{
  const ts=require("typescript");
  const code=readFileSync(resolve(__dirname,"../detail/math.ts"),"utf8");
  const result=ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}});
  const {estimate,energy}=await import("data:text/javascript;base64,"+Buffer.from(result.outputText).toString("base64"));
  assert.equal(new Set(detail.items.map(i=>i.id)).size,38);
  assert.equal(detail.plans.length,5);
  for(const plan of detail.plans) {
    const calc=estimate(detail.items,plan.id,{},false);
    assert.deepEqual(calc.groups,plan.groups);
    assert.equal(calc.net,plan.subtotal);
    assert.equal(calc.tax,plan.tax);
    assert.equal(calc.total,plan.total);
    assert.ok(calc.lines.every(l=>l.total===l.base));
    assert.equal(estimate(detail.items,plan.id,{},true).total,plan.stress);
  }
  assert.equal(estimate(detail.items,"A",{P01:"100000"},true).lines.find(l=>l.id==="P01").total,800000);
  assert.equal(Object.values(detail.boards).reduce((n,b)=>n+b.copies,0),21);
  assert.deepEqual(energy("100","20","40","20"),{run:240,refill:120});
  for(const r of ["","-1","100"])assert.equal(energy("100","20","30",r).run,null);
  assert.deepEqual(energy("","","","10"),{run:null,refill:null});
});

test("destination transfer preserves continuity, turns, closed entries and clearance at the actual model openings",async()=>{
  const {roomRecord,transfer,fleet}=await import(dir+"move-v123.js");
  const {landingPlan}=await import(dir+"lobby-v129.js");
  const {positionRig}=await import(dir+"journey-v121.js");
  const T=await import(dir+"three.module.min.js");
  const meta=JSON.parse(read("v125/replay.json"));
  const room=(id,i)=>roomRecord(buffer(read("v125/"+id+".bin")),null,meta.cases[id],i);
  const bodies=Array.from({length:16},()=>new T.Group());
  const box=new T.Box3();
  const parts=meta.parts.map(([i,kind,,center,r,q])=>{
    const half=kind===6?r:[r[0],r[0],kind===5?r[1]:r[0]];
    const part=new T.Mesh(new T.BoxGeometry(...half.map(v=>2*v)));
    part.position.fromArray(center);
    part.quaternion.set(q[1],q[2],q[3],q[0]);
    bodies[i].add(part);
    return part;
  });
  const cx=-4.95,cy=-46+8.858239+3.62;
  for(const id of Object.keys(meta.cases)){
    const a=room(id==="hannam"?"onebailey":"hannam",0),b=room(id,1);
    const {bay,across,door:[dx,dy],grade,heading}=landingPlan(id,cx,cy);
    for(const truck of Object.values(fleet)){
      const path=transfer(a.endpoint,b.endpoint,[8,8],truck,undefined,id);
      const chapter=key=>path.segments.find(s=>s.action===key);
      const wait=chapter("waitLift"),start=chapter("walkway");
      assert.deepEqual([start.from.x,start.from.y,start.from.z],[...bay,grade]);
      assert.equal(start.from.heading,heading);
      assert.ok(start.time<chapter("lobby").time&&chapter("lobby").time<wait.time&&wait.time<chapter("board").time);
      assert.equal(wait.to.doors,1);
      assert.equal(wait.to.x,cx);
      assert.equal(wait.to.yaw,90);
      if(id==="onebailey"){
        assert.equal(chapter("lobby").from.y,cy-2.8);
        assert.equal(chapter("lobby").from.yaw,0);
        assert.equal(chapter("lobby").to.yaw,90);
      }
      if(id==="eunma"||id==="apgujeong"){
        const gaps=path.segments.filter(s=>s.action===(id==="eunma"?"levelGap":"entryGap"));
        assert.equal(gaps[1].from.showLoad,0);
        assert.equal(gaps[1].to.showLoad,0);
      }
      for(const s of path.segments){
        const l=path.at(s.time-.00001),r=path.at(s.time+.00001);
        for(const key in s.from)assert.ok(Math.abs(l[key]-r[key])<1e-6,id+" "+s.action+" "+key);
        if(!truck.cargo||truck.cargo!==4.33||s.time<start.time||s.time>wait.time)continue;
        for(let k=0;k<=40;k++){
          const t=s.time+s.seconds*k/40,p=path.at(t);
          if(!p.showLoad)continue;
          positionRig(bodies,a,b,p,t/path.duration);
          for(const body of bodies)body.updateMatrixWorld(true);
          for(const part of parts){
            const {min,max}=box.setFromObject(part);
            const msg=id+" "+s.action+" "+k;
            if(max.y>cy-1.4&&min.x<cx+1.22&&max.x>cx-1.22) {
              assert.ok(p.doors===1&&min.x>=cx-.65&&max.x<=cx+.65,msg+" lift");
            }
            if(across?(min.x>dx+.16||max.x<dx-.16):(min.y>dy+.16||max.y<dy-.16))continue;
            const [half,height]=id==="onebailey"?[.74,2.22]:id==="eunma"?[.62,2.1]:id==="towerpalace"?[.7,2.15]:[1.06,2.36];
            // Only test the finite wall span. The outdoor proxy also crosses
            // this plane some 28 m away, before reaching the facade.
            if(!across&&(max.x<dx-2.25||min.x>dx+2.25))continue;
            assert.notEqual(id,"apgujeong",msg);
            if(id!=="eunma"&&id!=="onebailey")assert.equal(p.portal,1,msg);
            assert.ok(max.z<height,msg+" head");
            assert.ok(across?min.y>dy-half&&max.y<dy+half:min.x>dx-half&&max.x<dx+half,msg+" jamb");
          }
        }
      }
    }
  }
});
