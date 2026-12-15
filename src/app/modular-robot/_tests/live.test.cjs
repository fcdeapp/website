/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {gunzipSync}=require("node:zlib");
const ts=require("typescript");
const live=require("../_data/live.json");
const dir="../../../../public/modular-robot/";
const read=name=>readFileSync(resolve(__dirname,dir,"journey",name));
const source=async name=>{
  const file=readFileSync(resolve(__dirname,"../_data/"+name+".ts"),"utf8");
  const result=ts.transpileModule(file,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
  return import("data:text/javascript;base64,"+Buffer.from(result.outputText).toString("base64"));
};

test("telemetry matches the original clock and RMS for every 1.2.9 run and 1.2.8 live route",async()=>{
  const {monitor}=await source("telemetry");
  const {unpackStudy}=await import(dir+"study-v126.js");
  const index=JSON.parse(read("v129/index.json"));
  const all=Object.values(index).flat();
  const old=JSON.parse(read("v128/trials.json"));
  let last,pack,seen=0;
  for(const [site,row] of Object.entries(live.current)){
    const run=all.find(r=>r.asset===row.asset);
    assert.deepEqual([run.site,run.method,run.distance,run.offset,run.yaw,run.passed],[site,"revised",1.8,0,0,true]);
    const previous=old.find(r=>r.uid===live.previous[site].asset);
    assert.deepEqual([previous.site,previous.batch,previous.kind],[site,"fresh","open"]);
    all.push({...live.previous[site],rms:previous.error});
  }
  for(const r of all){
    const [,file,slot]=r.asset.includes("/")?r.asset.split("/"):["",r.asset,"0"];
    if(file!==last){
      pack=new Uint8Array(gunzipSync(read("telemetry/"+file+".bin"))).buffer;
      last=file;
    }
    const data=new Float32Array(unpackStudy(pack,+slot));
    const m=monitor(data);
    assert.ok(Math.abs(r.seconds-m.duration)<.002);
    const end=m.sample(r.seconds);
    assert.ok(Math.abs(end.time-m.duration)<.002);
    // The 1.2.9 index rounds to hundredths of a millimetre, 1.2.8 to thousandths.
    if(r.rms!=null)assert.ok(Math.abs(end.rms-r.rms)<(r.asset.includes("/")?.0051:.0006),r.asset);
    if(r.samples===1)assert.equal(m.n,1);
    if(r.asset==="study129/scout-001/4"){
      assert.ok(r.contact);
      assert.ok(Math.abs(end.rms-788.272)<.001);
      assert.ok(Number.isFinite(end.loc));
    }
    seen++;
  }
  assert.equal(seen,2788);
});

test("missing sensor values remain unknown and no future errors affect a paused reading",async()=>{
  const {monitor}=await source("telemetry");
  const series=monitor(Float32Array.from([.01,3,NaN,0,.02,4,7,.2,.03,19,6,.1]));
  const first=series.sample(0);
  assert.ok(Number.isNaN(first.loc));
  assert.equal(first.path,3);
  assert.equal(series.sample(.025).peak,4);
  assert.equal(series.sample(.025).rms,Math.sqrt(12.5));
  assert.ok(Number.isNaN(monitor(Float32Array.from([0,NaN,0,0])).sample(0).rms));
});

test("a pedestrian then a box interrupt the same trial and both hold the original sample clock",async()=>{
  const {initial,step,sense,placeObstacle}=await source("live128");
  let state=initial();
  for(let i=0;i<1200;i++){
    const next=step(state,"sequence",0,.025,19.1);
    const {scene,actor}=sense(next,"sequence",0);
    if(scene!=="CLEAR"){
      assert.equal(next.time,state.time);
      assert.equal(actor,scene==="PERSON"?"cross":"box");
    }
    state=next;
    if(state.time===19.1)break;
  }
  assert.deepEqual(state.events.map(e=>e.code),["PERSON","HOLD","RESUME","UNKNOWN_OBJECT","HOLD","RESUME","END"]);
  assert.equal(state.time,19.1);
  const parked=placeObstacle(initial(),"box",0);
  const clear=placeObstacle(parked,"clear",0);
  assert.equal(step(clear,"clear",0,.1,19).time,0);
  assert.equal(parked.events.length,1);
  assert.equal(live.requests.length,4);
  assert.equal(live.requests.filter(r=>r.expected===r.hint).length,3);
  assert.equal(live.requests.find(r=>r.scene==="PERSON").hint,"WAIT");
});
