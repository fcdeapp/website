/* eslint-disable @typescript-eslint/no-require-imports -- node:test */
const assert=require("node:assert/strict");
const {test}=require("node:test");
const {join}=require("node:path");
const helper=import(join(__dirname,"../../../../public/modular-robot/scene-input-v1225.js"));
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

test("Exterior and load jobs preserve identity with at most three concurrent requests",async()=>{
  const {sceneFiles}=await helper;
  const {signal}=new AbortController();
  let alive=0,peak=0;
  const tries=Array(11).fill(0);
  const assets=await sceneFiles(tries.map((_,id)=>async()=>{
    alive++;peak=Math.max(peak,alive);tries[id]++;
    try{
      await pause(1+6*(id%3));
      if(id===2&&tries[id]===1)throw new TypeError("connection reset");
      if(id===7&&tries[id]===1)throw Object.assign(Error("busy"),{status:503});
      return "asset-"+id;
    }finally{alive--}
  }),signal);
  assert.deepEqual(assets,tries.map((_,i)=>"asset-"+i));
  assert.deepEqual(tries,[1,1,2,1,1,1,1,2,1,1,1]);
  assert.equal(alive,0);
  assert.equal(peak,3);
});
test("Aborting a selection cancels queued retries and no asset silently falls back",async()=>{
  const {sceneFiles}=await helper;
  const controller=new AbortController();
  let attempted=0;
  const attempt=async()=>{attempted++;throw TypeError("interrupted")};
  const first=sceneFiles([attempt,attempt],controller.signal,1);
  await pause(8);controller.abort();
  await assert.rejects(first,{name:"AbortError"});
  assert.equal(attempted,1);
  const next=new AbortController();
  const absent=async()=>{attempted++;throw Object.assign(Error("missing"),{status:404})};
  await assert.rejects(sceneFiles([absent,attempt],next.signal,1),/missing/);
  assert.equal(attempted,2);
  await assert.rejects(sceneFiles([attempt],next.signal),/interrupted/);
  assert.equal(attempted,5);
  await assert.rejects(sceneFiles([attempt],next.signal,0),/Invalid asset/);
});

test("The selector sheet has one visual for the bed and each of the ten distinct catalogue products",async()=>{
  const sharp=require("sharp"),path=join(__dirname,"../../../../public/modular-robot/journey/v1225");
  const ids=["bed",...require(join(path,"items.json")).products.map(r=>String(r.id))];
  const image=sharp(join(path,"selector.webp"));
  const meta=await image.metadata();
  assert.equal(meta.width,ids.length*208);
  assert.equal(meta.height,160);
  const distinct=new Set();
  for(const [n,id] of ids.entries()){
    const r=await image.clone().extract({left:n*208,top:0,width:208,height:160}).ensureAlpha().raw().toBuffer();
    const t=await sharp(join(path,id+".webp")).ensureAlpha().raw().toBuffer();
    assert.equal(t.length,r.length);
    let drawn=0,peak=0;
    for(let k=0;k<r.length;k+=4){
      assert.equal(r[k+3],t[k+3]);
      if(t[k+3]!==255)continue;
      drawn++;
      for(let j=0;j<3;j++)peak=Math.max(peak,Math.abs(r[k+j]-t[k+j]));
    }
    assert(drawn>250&&peak<=1,id+" geometry or colour");
    distinct.add(require("node:crypto").createHash("sha256").update(r).digest("hex"));
  }
  assert.equal(distinct.size,ids.length);
});

test("Nested bed reads use the same recovery and concurrency limit, including cancellation",async()=>{
  const {journeyReader}=await helper;
  const ctrl=new AbortController(),signal=ctrl.signal;
  let live=0,peak=0;
  const calls=[];
  const read=journeyReader(async(id,request,binary)=>{
    assert.equal(signal,request);
    live++;peak=Math.max(live,peak);
    const first=!calls.includes(id);
    calls.push(id);
    try{
      await pause(4);
      if(first&&id==="street")throw TypeError("connection reset");
      if(id==="absent")throw Object.assign(Error("missing"),{status:404});
      return [id,binary];
    }finally{live--}
  },signal);
  const names=["base","scene","street","wall","load","gate","stops","movement","colour"];
  const seq=await Promise.all(names.map(k=>read(k,signal,k==="street")));
  assert.deepEqual(seq,names.map(k=>[k,k==="street"]));
  assert.equal(peak,3);
  assert.equal(calls.filter(k=>k==="street").length,2);
  await assert.rejects(read("absent",signal),/missing/);
  assert.equal(calls.filter(k=>k==="absent").length,1);
  const after=names.map(k=>read("late-"+k,signal));
  ctrl.abort();
  const result=await Promise.allSettled(after);
  assert(result.every(r=>r.status==="rejected"&&r.reason.name==="AbortError"));
  assert.equal(calls.filter(k=>k.startsWith("late-")).length,3);
  assert.throws(()=>journeyReader(read,signal,5),/Invalid asset/);
});
test("Residential route notices cover the nine exact source models and languages",()=>{
  const warnings=require("../_data/routes060.json");
  const buildings=require("../_data/sites060.json");
  const files=require("../_scripts/sources_sites060.json");
  assert.deepEqual(Object.keys(warnings).sort(),Object.keys(buildings.sites).sort());
  assert.equal(Object.keys(warnings).length,9);
  assert.equal(new Set(Object.values(warnings).flat()).size,18);
  for(const [key,[ko,en]] of Object.entries(warnings)){
    assert.match(ko,/[가-힣]/);
    assert.match(en,/[a-z]{4}/);
    assert.equal(buildings.sites[key].sourceSha256,files[key].modelSHA256);
    assert.equal(buildings.surveyed,false);
  }
});
