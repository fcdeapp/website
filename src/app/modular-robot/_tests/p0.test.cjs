/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {gunzipSync}=require("node:zlib");
const ts=require("typescript");
const {placements}=require("../_data/v125.json");
const dir="../../../../public/modular-robot/";
const root=resolve(__dirname,dir);
const file=name=>readFileSync(resolve(root,"journey",name));
const read=async (name,signal,binary)=>binary?new Uint8Array(file(name)).buffer:JSON.parse(file(name));
const index=JSON.parse(file("p0/index.json"));
async function actor(id){
  const {decodeP0}=await import(dir+"p0.js");
  const bin=gunzipSync(file("p0/"+index.clips[id].file+".bin"));
  return decodeP0(new Uint8Array(bin).buffer,id);
}

test("P0 retains all 99 source clips, 20 interaction traces and the 150 independent crossing checks",async()=>{
  assert.equal(Object.keys(index.clips).length,99);
  assert.equal(new Set(Object.values(index.clips).map(c=>c.file)).size,38);
  let signals=0;
  for(const [id,clip] of Object.entries(index.clips)){
    const a=await actor(id);
    assert.ok(Math.abs(a.duration-clip.duration_s)<.00001,id);
    const bounds=a.frame();
    assert.ok(!bounds.isEmpty()&&Number.isFinite(bounds.min.x+bounds.min.y+bounds.min.z+bounds.max.x+bounds.max.y+bounds.max.z),id);
    if(clip.events){
      const trace=await read("p0/"+id+".json");
      assert.equal(trace.length,3);
      assert.ok(trace.every(row=>row.length===961&&row.every(Number.isFinite)));
      assert.ok(Math.max(...trace[1])>0&&Math.max(...trace[2])>0);
      assert.ok(clip.events.some(([,event])=>event==="REQUEST_REGISTERED"));
      signals++;
    }
  }
  assert.equal(signals,20);
  assert.equal(index.crossings.length,150);
  assert.equal(index.crossings.filter(r=>r.first_lower_s!=null||r.first_load_s!=null).length,109);
  assert.equal(index.crossings.filter(r=>r.first_lower_s===null&&r.first_load_s!=null).length,4);
});

test("the live lift trial gates the replay with the rendered P0 links and an independent 600 ms release clock",async()=>{
  const T=await import(dir+"three.module.min.js");
  const {liftActors}=await import(dir+"p0.js");
  const source=readFileSync(resolve(__dirname,"../_data/live128.ts"),"utf8");
  const js=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
  const {initial,step,sense}=await import("data:text/javascript;base64,"+Buffer.from(js.outputText).toString("base64"));
  const rig={root:new T.Group(),focus:new T.Vector3(),height:1.76,pose(){}};
  const items=await Promise.all(["H01","H18","D02","W06","O01"].map(actor));
  const {observe,render}=liftActors(rig,items);
  for(const kind of ["cross","cart","dog","sequence"]){
    let state=initial(),holds=0;
    for(let i=0;i<620;i++){
      const next=step(state,kind,0,1/60,18,observe);
      const v=sense(next,kind,0,observe);
      render(next.time,v.actor,v.y,v.clock);
      const visible=items.filter(a=>a.root.visible);
      assert.deepEqual(visible.map(a=>a.id),v.gap?[v.gap.id]:[]);
      if(v.gap?.blocked){
        assert.equal(next.time,state.time);
        assert.equal(next.hold,.6);
        holds++;
      }
      state=next;
    }
    assert.ok(holds>10&&state.events.some(e=>e.code==="RESUME"),kind);
    if(kind==="sequence")assert.deepEqual(state.events.map(e=>e.code),["PERSON","HOLD","RESUME","UNKNOWN_OBJECT","HOLD","RESUME"]);
  }
  assert.ok(observe("person",0,0).blocked&&!observe("person",0,1.2).blocked);
  assert.ok(observe("box",3,0).blocked);
});

test("controlled moves use the real scene clock, flag missing transfers and reproduce every stop after seeking",async t=>{
  const {prepareMove}=await import(dir+"move-v123.js");
  const T=await import(dir+"three.module.min.js");
  t.mock.method(globalThis,"fetch",async url=>{
    assert.ok(url.startsWith("/modular-robot/"));
    return new Response(readFileSync(resolve(root,url.slice("/modular-robot/".length))));
  });
  const {routes}=await read("v127/seoul.json");
  const selected=process.env.DEULSO_ALL_ROUTES?Object.keys(routes):
    ["onebailey__hannam","hannam__bangbae_grand_xi","eunma__onebailey","towerpalace__apgujeong","mokdong__eunma"];
  const stats=[];
  for(const key of selected){
    const [from,to]=key.split("__"),route=routes[key];
    const ctrl=new AbortController();
    const gaps=placements.filter(p=>p.site===from&&p.vehicle==="07"&&p.reached&&p.gap!=null).map(p=>1000*p.gap);
    const alignment=gaps.length?Math.min(...gaps):-1;
    const mount=await prepareMove(read,ctrl.signal,from,to,"03_mighty_24_high","07",
      {metres:route.m,alignment,referenceCorridor:true,heightConflict:route.heightLimit!=null&&route.heights[2]>route.heightLimit});
    const scene=new T.Scene();
    const {draw,info}=mount({camera:new T.PerspectiveCamera(),scene,box:new T.BoxGeometry(),
      dataset:{},sun:new T.DirectionalLight(),clientWidth:1100,clientHeight:570,
      azimuth:0,elevation:.66,cut:new T.Plane(),skirting:new T.Plane(),aboveSkirting:new T.Plane(),
      foreground:new T.Plane(),buildRoom(){},renderFrame(){}});
    const d=info.drive;
    assert.equal(info.duration,d.duration);
    assert.equal(d.rows.length,11);
    assert.deepEqual(d.events.map(e=>e.id),["H01","D02"]);
    assert.ok(d.rows[1].issues.includes(alignment<0?"reach":"alignment"));
    assert.equal(d.rows.at(-1).issues.includes("placement"),info.entryBlocked);
    assert.ok(d.total.peak>=d.total.rms&&d.total.rms>0&&d.total.angle>0);
    assert.ok(Math.abs(d.sample(d.total.peakTime).error-d.total.peak)<1e-5);
    for(const e of d.events){
      assert.ok(e.lower>.35&&e.load>.35);
      assert.ok(Math.abs(e.resume-e.clear-.6)<1e-6);
      const stop=d.sample(e.hold+.1);
      assert.ok(stop.waiting&&!d.sample(e.resume+.1).waiting);
      assert.equal(stop.time,d.sample(e.resume-.1).time);
      draw(e.hold+.1);
      const body=scene.getObjectByName("SI_Zup_to_Yup");
      assert.equal(body.visible,e.id==="H01");
      draw(d.duration);
      draw(e.hold+.1);
      assert.deepEqual(stop,d.sample(e.hold+.1));
    }
    let prior=0;
    for(let time=0;time<d.duration;time+=.025){
      const sample=d.sample(time);
      assert.ok(Number.isFinite(sample.time)&&sample.time>=prior-1e-7,key);
      assert.ok(sample.error==null||Number.isFinite(sample.error));
      prior=sample.time;
    }
    stats.push({key,issues:d.rows.flatMap(r=>r.issues),rms:d.total.rms,peak:d.total.peak});
    ctrl.abort();
  }
  if(process.env.DEULSO_ALL_ROUTES){
    assert.equal(stats.length,72);
    assert.ok(stats.every(s=>s.issues.length));
    const range=k=>[Math.min(...stats.map(s=>s[k])),Math.max(...stats.map(s=>s[k]))];
    t.diagnostic(JSON.stringify({routes:stats.length,rms:range("rms"),peak:range("peak"),
      windowOnly:stats.filter(s=>s.issues.length===1).map(s=>s.key)}));
  }
});
