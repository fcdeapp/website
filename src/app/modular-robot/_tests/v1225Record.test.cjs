/* eslint-disable @typescript-eslint/no-require-imports -- public asset consistency checks */
const test=require("node:test");
const assert=require("node:assert/strict");
const {gunzipSync}=require("node:zlib");
const {readFileSync}=require("node:fs");
const {createHash}=require("node:crypto");
const path=require("node:path");
const web=path.resolve(__dirname,"../../../../public/modular-robot");
const read=name=>readFileSync(path.join(web,"journey/v1225",name));
const sha=name=>createHash("sha256").update(read(name)).digest("hex");
const data=JSON.parse(gunzipSync(read("observations.bin")));
const keys=JSON.parse(read("observations.json")),meta=JSON.parse(read("rig.json"));
const bytes=read("motion.bin");
const stream=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4);
const rig=import(path.join(web,"rig-v1225.js"));

test("A sensor record, physical states and the compact fallback use the same clock",()=>{
  assert.equal(meta.sensorSummary,sha("observations.json"));
  assert.equal(meta.sensorSeries,sha("observations.bin"));
  assert.equal(meta.fingerprint,sha("motion.bin"));
  for(const k of ["src","dst","set","stepMs","version","credited"]){
    assert.deepEqual(data[k],keys[k]);
    assert.deepEqual(meta[k],keys[k]);
  }
  assert.equal(meta.credited,0);
  assert.equal(meta.count,11008);
  assert.equal(data.period,1);
  assert.equal(data.count,meta.count-1);
  assert.equal(data.frames.length,data.count);
  assert.equal(meta.count*meta.stride,stream.length);
  for(const [i,f] of data.frames.entries())assert.equal(f.t,i);
  for(const frame of keys.frames)assert.deepEqual(data.frames[frame.t],frame);
  for(const [k,i] of Object.entries(keys.events))assert.equal(keys.frames[i].t,data.events[k]);
  assert.deepEqual(keys.starts.map(i=>keys.frames[i].t),data.starts);
  assert.equal(data.odometry.length,6);
  assert.ok(data.frames.some(f=>f.phase===0&&!f.truck&&f.speed>0));
  assert.ok(data.frames.filter(f=>f.phase===0&&f.truck).every(f=>f.speed===0));
  for(const {phase,peakAt,peakMM,missing,samples} of data.odometry){
    const segment=data.frames.filter(f=>f.phase===phase);
    assert.equal(segment.filter(f=>f.errorMM==null).length,missing);
    assert.equal(samples+missing,segment.length);
    assert.equal(Math.max(...segment.map(r=>r.errorMM??0)),peakMM);
    assert.equal(data.frames[peakAt].errorMM,peakMM);
  }
});

test("Rendered body frames agree with 52 sets of MuJoCo forward kinematics",async()=>{
  const {verifyRig,bindRig}=await rig;
  const check=verifyRig(meta,stream);
  assert.equal(check.n,3016);
  assert.ok(check.peakM<.00002&&check.peakRad<.002);
  const bad=stream.slice();
  bad[meta.body[meta.keys.carrier][3][0][1]]+=.004;
  assert.throws(()=>verifyRig(meta,bad),/mismatch/);
  const all=bindRig(meta,stream);
  assert.throws(()=>all.set(-1));
  assert.throws(()=>all.set(meta.count));
  for(let t=0;t<meta.count;t++){
    const b=all.set(t);
    for(const k of Object.values(meta.keys)){
      assert.ok(Number.isFinite(b[k].position.lengthSq()));
      assert.ok(Math.abs(b[k].rotation.length()-1)<1e-5);
    }
  }
  assert.equal(meta.actors.length,6);
  assert.equal(meta.actors.filter(a=>a.ped).length,3);
  assert.equal(meta.shapes.length,355);
  assert.ok(!JSON.stringify(meta).includes("apt0_"));
});

test("Rays use the observed return within the selected sector, including missing and repeated packets",async()=>{
  const {measuredRay,envelope}=await rig;
  let count=0,missing=0,stale=0;
  for(const f of data.frames){
    assert.equal(f.ray.length,f.truck?32:64);
    for(let i=0;i<f.cm.length;i++){
      const beam=measuredRay(meta,f,i);
      if(f.stale||!f.cm[i]){
        assert.equal(beam,null);
        if(f.stale)stale++;else missing++;
      }else{
        const [x,y,z,X,Y,Z]=beam;
        assert.ok(Math.abs(Math.hypot(X-x,Y-y,Z-z)-f.cm[i]/100)<1e-6);
        count++;
      }
    }
  }
  assert.ok(count>100000&&missing&&stale);
  for(const a of meta.actors){
    assert.deepEqual(envelope(a,0),a.boundsMM[0]);
    assert.deepEqual(envelope(a,meta.count-1),a.boundsMM.at(-1));
    for(const [x,y,z,X,Y,Z] of a.boundsMM)assert(x<X&&y<Y&&z<Z);
  }
});

test("Onboard maps are co-timed, local and absent on non-mapped phases",()=>{
  const source=require("../_data/localMap1225.json");
  const m=JSON.parse(gunzipSync(read("atlas.bin")));
  assert.equal(m.sensorSeries,meta.sensorSeries);
  assert.equal(source.series,m.sensorSeries);
  assert.equal(source.bytes,read("atlas.bin").length);
  assert.equal(source.sha,sha("atlas.bin"));
  assert.equal(source.count,data.count);
  assert.equal(m.count,data.count);
  assert.equal(m.frames.length,data.count);
  assert.equal(m.credited,0);
  assert.equal(source.credited,0);
  assert.equal(m.cellMM*m.side,4000);
  const indices=[];
  let total=0,n=0;
  const visits=new Map(),counter=new Map();
  const valid=new Set(Array.from({length:256},(_,i)=>i).filter(i=>[6,4,2,0].every(k=>((i>>k)&3)!==3)));
  for(const [i,tile] of m.frames.entries()){
    const f=data.frames[i];
    assert.equal(!!tile,f.errorMM!==null);
    if(!tile)continue;
    total++;
    assert.equal(f.truck,false);
    assert.equal(f.stale,false);
    const phase=f.phase;
    assert.ok([1,3,5,7,9,11].includes(phase));
    assert.equal(tile.request.length,2);
    assert.ok(Math.abs(Math.hypot(...tile.request)-f.speed)<.013);
    assert.equal(tile.at.length,2);
    assert.ok(tile.at.every(v=>Math.abs(v-2000)<=10));
    const packed=Buffer.from(tile.grid,"base64");
    assert.equal(packed.length,2500);
    for(const b of packed)if(!valid.has(b))assert.fail("Reserved cell type at "+i);
    for(const a of [tile.kept,tile.plan]){
      assert.equal(a.length%2,0);
      assert.ok(a.every(component=>Number.isInteger(component)&&component>=0&&component<4000));
    }
    if(tile.kept.length)n++;
    const c=counter.get(phase)||0;
    if(c!==tile.ref){
      assert.equal(tile.ref,c+1);
      indices.push(i);
      counter.set(phase,tile.ref);
    }
    visits.set(phase,1+(visits.get(phase)||0));
  }
  assert.deepEqual([...visits.values()],data.odometry.map(s=>s.samples));
  assert.deepEqual([...visits.values()],Object.values(source.byPhase));
  assert.deepEqual([...counter.values()],Object.values(source.bySearch));
  assert.deepEqual(indices,m.events);
  assert.equal(total,source.mapped);
  assert.equal(total,6776);
  assert.equal(indices.length,source.searches);
  assert.equal(indices.length,136);
  const t=data.events.contour;
  assert.ok(indices.includes(t));
  assert.equal(m.frames[t-1].kept.length,0);
  assert.equal(m.frames[t].kept.length,6);
  assert.ok(m.frames[t].request[0]<0);
  assert.equal(n,512);
  assert.notDeepEqual(m.frames[t].plan,m.frames[t-1].plan);
});

test("Desk replay is tied to its own verified actuator chain and 69-part load",async t=>{
  const published=require('../_data/desk1225.json'),source=require('../_data/localMapDesk1225.json');
  const file=name=>read("desk/"+name),sum=name=>sha("desk/"+name);
  const scan=JSON.parse(gunzipSync(file("observations.bin")));
  const sparse=JSON.parse(file("observations.json"));
  const world=JSON.parse(file("rig.json"));
  const buf=file("motion.bin");
  const xyz=new Float32Array(buf.buffer,buf.byteOffset,buf.length/4);
  assert.notEqual(meta.sensorSeries,world.sensorSeries);
  assert.equal(world.sensorSeries,sum("observations.bin"));
  assert.equal(world.sensorSummary,sum("observations.json"));
  assert.equal(world.fingerprint,sum("motion.bin"));
  assert.equal(world.shapes.filter(g=>g[1]==="desk").length,69);
  assert.equal(world.shapes.filter(g=>g[1]==="screen").length,0);
  assert.equal(world.actors.length,6);
  assert.equal(new Set(world.actors.map(a=>a.ped)).size,2);
  assert.equal(world.count,9508);
  assert.equal(world.stride*world.count,xyz.length);
  assert.equal(published.rows[0].frames+1,world.count);
  assert.ok(published.rows[0].ok&&published.rows[0].proof);
  const {verifyRig,bindRig}=await rig;
  const q=verifyRig(world,xyz),live=bindRig(world,xyz);
  assert.equal(q.n,world.body.length*world.reference.length);
  assert.ok(q.peakM<.00002&&q.peakRad<.002);
  assert.notEqual(world.xml,meta.xml);
  const corrupt=xyz.slice();
  corrupt[world.body[world.keys.carrier][3][0][1]]+=.009;
  assert.throws(()=>verifyRig(world,corrupt),/mismatch/);
  assert.equal(scan.count,9507);
  for(const obj of [world,scan,sparse]){
    assert.equal(obj.src,"apgujeong");
    assert.equal(obj.dst,"bangbae_grand_xi");
    assert.equal(obj.credited,0);
    assert.equal(obj.stepMs,100);
    assert.equal(obj.set,"joint_desk");
  }
  for(const f of sparse.frames)assert.deepEqual(f,scan.frames[f.t]);
  const eventNames=["order","stale","hold","open","contour","truck","arrive","complete"];
  for(const k of eventNames){
    assert.equal(scan.frames[scan.events[k]].kind,k);
    assert.equal(sparse.frames[sparse.events[k]].t,scan.events[k]);
  }
  assert.equal(scan.events.contour,4676);
  assert.equal(scan.starts.length,13);
  assert.equal(scan.odometry.length,6);
  assert.equal(scan.frames[11].truck,false);
  assert.equal(scan.frames[10].truck,true);
  assert.ok(scan.frames[11].speed>80);
  assert.ok(scan.frames[10].speed===0);
  const atlas=JSON.parse(gunzipSync(file("atlas.bin")));
  assert.equal(source.sha,sum("atlas.bin"));
  assert.equal(source.bytes,file("atlas.bin").byteLength);
  assert.equal(source.series,world.sensorSeries);
  assert.equal(atlas.sensorSeries,source.series);
  assert.equal(atlas.count,scan.frames.length);
  assert.equal(atlas.credited,0);
  assert.equal(atlas.frames.filter(Boolean).length,source.mapped);
  assert.equal(atlas.events.length,source.searches);
  assert.ok(atlas.frames[4676].kept.length);
  const visits=new Map(),searches=[];
  for(const [i,f] of scan.frames.entries()){
    assert.equal(i,f.t);
    live.set(i);
    assert.ok(f.speed>=0&&Number.isFinite(f.jack)&&Number.isFinite(f.angle));
    assert.equal(f.light.length,f.truck?32:64);
    assert.equal(f.cm.length,f.light.length);
    assert.equal(f.ray.length,f.light.length);
    const m=atlas.frames[i];
    assert.equal(!!m,f.errorMM!=null);
    if(!m)continue;
    assert.ok(!f.truck&&!f.stale);
    assert.equal(atlas.side,150);
    assert.equal(atlas.cellMM,40);
    assert.equal(Buffer.from(m.grid,"base64").length,5625);
    assert.ok(m.at.every(x=>Math.abs(x-3000)<=10));
    for(const p of [m.kept,m.plan])assert.ok(p.every(x=>Number.isInteger(x)&&x>=0&&x<6000));
    assert.ok(Math.abs(Math.hypot(...m.request)-f.speed)<.013);
    const count=visits.get(f.phase)??0;
    if(m.ref!==count){
      assert.equal(m.ref,count+1);
      visits.set(f.phase,m.ref);
      searches.push(i);
    }
  }
  assert.deepEqual(searches,atlas.events);
  assert.equal(visits.size,6);
  t.diagnostic(JSON.stringify({frames:scan.count,maps:source.mapped,searches:source.searches,...q}));
});

test("Desk directions, paired receipts, sensor guard and pilot counts remain distinct",()=>{
  const x=require("../_data/desk1225.json"),before=process.env.DEULSO_AUDIT_PREVIEW==="1";
  if(!before){
    assert.ok(!x.preview);
    assert.equal(x.solver.tested,2);
    assert.ok(x.solver.steps>0&&x.solver.gpu>=0&&x.solver.gpu<=2);
    assert.equal(x.solver.mass,32.86);
  }
  assert.equal(x.code,"F076");
  assert.equal(x.parts,69);
  assert.equal(x.net,24.36);
  assert.equal(x.fixture,"U2");
  assert.equal(x.total,x.preview?18:72);
  assert.equal(x.total,x.rows.length);
  assert.equal(x.sets*2,x.total);
  assert.equal(x.probes,28);
  assert.equal(x.before,2);
  assert.equal(x.restored,2);
  assert.equal(x.rows.filter(r=>r.firstStop).length,2);
  assert.equal(x.rows.filter(r=>r.ok).length,x.passed);
  assert.equal(x.rows.filter(r=>r.proof).length,x.pairs*2);
  assert.equal(x.rows.reduce((sum,r)=>sum+r.frames,0),x.commands);
  assert.equal(x.rows.reduce((sum,r)=>sum+r.contacts,0),x.contacts);
  const sites=Object.keys(require("../_data/routes060.json"));
  assert.equal(sites.length,9);
  const pairs=new Set(x.rows.map(r=>r.src+" "+r.dst));
  assert.equal(pairs.size,x.total);
  if(!x.preview)for(const a of sites)for(const b of sites)assert.equal(pairs.has(a+" "+b),a!==b);
  for(const r of x.rows){
    const peer=x.rows.find(v=>v.src===r.src&&v.dst===r.other);
    assert.ok(peer&&peer.other===r.dst&&r.proof===peer.proof&&peer!==r);
    assert.ok(!r.proof||r.ok&&peer.ok);
    assert.equal(r.ok,r.result==="pass");
    assert.equal(r.time,r.frames/10);
    assert.ok(Number.isFinite(r.startXY)&&r.startXY>0&&Number.isFinite(r.startZ));
    if(r.result==="initial_separation")assert.ok(!r.originOk&&!r.ok&&!r.proof);
    if(r.startXY<=750||!r.startClean)assert.equal(r.originOk,false);
    if(r.ok)assert.ok(r.contacts===0&&r.gap>=250&&r.error<=20&&r.slip<=25&&r.originOk&&r.finished);
  }
  for(const [phase,values] of [[x.pilot,x.rows.slice(0,18)],[x.extended,x.rows.slice(18)]]){
    assert.equal(phase.cases,values.length);
    assert.equal(phase.passed,values.filter(r=>r.ok).length);
    assert.equal(2*phase.pairs,values.filter(r=>r.proof).length);
    assert.equal(phase.commands,values.reduce((v,r)=>v+r.frames,0));
  }
  assert.equal(x.margin,17);
  assert.deepEqual(x.sweeps.map(q=>q.ms),[150,350,520]);
  assert.deepEqual(x.sweeps.map(q=>q.full),[7,0,0]);
  for(const q of x.sweeps){
    assert.equal(q.base+q.core,0);
    assert.equal(q.corner.filter(c=>c[2]).length,q.full);
    for(const [px,py,counted] of q.corner){
      assert.equal(!!counted,Math.abs(px)<520+x.margin&&Math.abs(py)<260+x.margin);
      assert.ok(px>=-575&&px<=-495&&py>=-310&&py<=-230);
    }
  }
  assert.ok(x.modes.empty>0&&x.modes.extended>0&&x.modes.different>0);
  assert.ok(x.modes.empty+x.modes.extended<=x.commands&&x.modes.different<=x.modes.empty);
  assert.doesNotMatch(JSON.stringify(x),/\/Users\/|\/private\/|https?:|\.zip|drive\.google|\.npz|qpos|qvel|latitude|longitude|address|<script/i);
});
