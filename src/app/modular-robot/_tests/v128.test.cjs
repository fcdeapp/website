/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {gunzipSync}=require("node:zlib");
const dir="../../../../public/modular-robot/";
const root=path.resolve(__dirname,dir,"journey/v128");
const read=file=>fs.readFileSync(path.join(root,file));
const json=file=>JSON.parse(read(file+".json"));
const trials=json("trials"),summary=require("../_data/v128.json");
const source=async()=>{
  const ts=require("typescript");
  const code=fs.readFileSync(path.join(__dirname,"../_data/live128.ts"),"utf8");
  const result=ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ESNext}});
  return import("data:text/javascript;base64,"+Buffer.from(result.outputText).toString("base64"));
};

test("1.2.8 published trial denominators preserve exclusions and contact failures",()=>{
  const group=batch=>trials.filter(t=>t.batch===batch);
  const passed=runs=>runs.filter(t=>t.passed).length;
  assert.equal(summary.version,"1.2.8");
  assert.equal(trials.length,339);
  assert.equal(new Set(trials.map(t=>t.uid)).size,339);
  assert.equal(trials.reduce((n,t)=>n+t.samples,0),197379);
  for(const [batch,r] of Object.entries(summary.entry)){
    const trials=group(batch);
    assert.equal(trials.filter(t=>t.kind!=="crate").length,r.total);
    assert.equal(passed(trials),r.passed);
    assert.equal(trials.filter(t=>t.blocked&&!t.passed&&t.kind==="crate").length,r.held);
  }
  for(const site of Object.keys(summary.sites)){
    assert.equal(group("fresh").filter(t=>t.kind==="open"&&t.site===site&&t.passed).length,1);
    assert.equal(passed(group("main").filter(t=>t.site===site)),summary.sites[site]);
  }
  assert.deepEqual(group("main").filter(t=>t.result==="PERSON_CONTACT").map(t=>[t.site,t.seed]),[["eunma",12801]]);
  assert.deepEqual([passed(group("dock")),group("dock").length],summary.dock);
  assert.equal(passed(group("exit")),summary.exit.passed);
});

test("all recorded tracks decode with their actual cargo, timings and supported materials",async()=>{
  const {record}=await import(dir+"study-v126.js");
  for(const row of trials){
    const file=gunzipSync(read("runs/"+row.uid+".bin"));
    const {h,timeline,poses,duration}=record(new Uint8Array(file).buffer);
    assert.equal(h.uid,row.uid);
    assert.equal(h.n,row.samples);
    assert.ok(Math.abs(duration-row.seconds)<.0002);
    assert.ok(poses.every(Number.isFinite));
    for(let i=0;i<h.n;i++){
      assert.ok(h.labels[timeline[i*9+1]]);
      if(i)assert.ok(timeline[i*9]>timeline[(i-1)*9]);
    }
    if(h.cargo)assert.equal(h.cargo.id,57);
    else if(row.batch==="dock")assert.equal(h.helper.vehicle,row.vehicle);
    else assert.ok(h.helper.strips.length&&h.helper.target.length===2);
    for(const mat of h.finishes)assert.ok(["enamel","hub","tyre","rubber","wall","lift","floor","roof","walker","crate","metal","drive","glass","door"].includes(mat),mat);
  }
});

test("five assemblies keep plug housings, insulated leads and board finishes separate",()=>{
  const hw="hardware/",w=json(hw+"wiring"),library=json(hw+"finishes"),audit=json(hw+"materials-audit");
  assert.deepEqual([w.boards.length,w.units,w.pins.length,w.links.length,w.audio.length],[9,21,848,489,17]);
  assert.equal(new Set(w.links.map(r=>r[0])).size,489);
  assert.ok(w.links.every(r=>r.length===7));
  for(const board of w.boards){
    assert.equal(read(hw+board+".png").subarray(1,4).toString(),"PNG");
    const svg=read(hw+board+".svg").toString();
    assert.match(svg,/<svg/);
    assert.doesNotMatch(svg,/script\b|foreignObject|file:\/\/|\/Users\//i);
  }
  for(const clip of w.audio)assert.equal(read(hw+clip.id+".wav").subarray(8,12).toString(),"WAVE");
  assert.equal(audit.scenes,31);
  assert.equal(audit.counts.wire,audit.counts.plug+1);
  assert.equal(audit.counts.plug,355);
  assert.notDeepEqual(library.wire,library.plug);
  for(const name of audit.views)assert.equal(read(hw+"view-"+name+".webp").subarray(8,12).toString(),"WEBP");
  for(let i=0;i<61;i++)assert.equal(read("studio/"+String(i).padStart(2,"0")+".webp").subarray(8,12).toString(),"WEBP");
  let connectors=0,parts=0;
  for(const unit of [...Object.keys(w.ports),"folded"]){
    const file=gunzipSync(read(hw+unit+".bin")),length=file.readUInt32LE();
    const data=JSON.parse(file.subarray(4,length+4)).parts;
    const roles=new Map();
    let total=4+length;
    for(const [part,role,count] of data){
      assert.ok(library[role],role);
      roles.set(part,role);
      total+=count*36;
    }
    assert.equal(total,file.length);
    if(unit==="folded")continue;
    parts+=data.length;
    for(const {board,header,diameter,radius} of w.ports[unit]){
      assert.ok(diameter>0&&radius>0);
      assert.equal(roles.get(board+"_"+header+"_plug"),"plug");
      assert.equal(roles.get(board+"_"+header+"_lead"),"wire");
      connectors++;
    }
  }
  assert.deepEqual([parts,connectors],[821,103]);
});

test("obstacles freeze route time while crossing and clearance timers continue",async()=>{
  const {step,initial,sense}=await source();
  const tick=(state,k,n,y=0)=>{
    while(n--)state=step(state,k,y,.05,18);
    return state;
  };
  const box=tick(initial(),"box",100);
  assert.equal(box.time,0);
  assert.equal(sense(box,"box",0).scene,"UNKNOWN_OBJECT");
  assert.equal(tick(box,"clear",10).time,0);
  assert.ok(tick(box,"clear",30).time>0);
  const person=tick(initial(),"person",100);
  assert.equal(person.time,0);
  assert.ok(tick(person,"person",40,1.2).time>0);
  const crossing=tick(initial(),"cross",30),waiting=tick(crossing,"cross",42);
  assert.equal(crossing.time,waiting.time);
  assert.equal(sense(waiting,"cross",0).scene,"PERSON");
  assert.equal(tick(waiting,"cross",480).time,18);
});

test("expired, mismatched or inappropriate AI advice is discarded",async()=>{
  const {advice}=await source();
  const a={seq:13,source:"openai_realtime",stage:"CARRY",scene:"PERSON",hint:"YIELD",elapsed_ms:800,ttl_ms:1700};
  assert.deepEqual(advice(a,13,"PERSON",930),{hint:"YIELD",ms:800,remaining:1570});
  assert.equal(advice(a,13,"PERSON",2500),undefined);
  for(const change of [{seq:12},{hint:"OBSERVE"},{source:"dummy"},{ttl_ms:0},{ttl_ms:1800},{stage:"EXPLORE"},{scene:"CLEAR"}]){
    assert.equal(advice({...a,...change},13,"PERSON",950),undefined);
  }
});
