/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {gunzipSync}=require("node:zlib");
const dir="../../../../public/modular-robot/";
const base=path.resolve(__dirname,dir,"journey/v127");
const read=file=>fs.readFileSync(path.join(base,file));
const json=key=>JSON.parse(read(key+".json"));
const summary=require("../_data/v127.json");
const {cases,cold,vehicles,excluded}=json("cases");
const runs=json("measurements");
const extra=json("diagnostics");
const decisions=Object.values(cases).flatMap(site=>Object.values(site));
const ids=new Set(decisions.flatMap(row=>Object.values(row).map(d=>d.uid)).filter(Boolean));

test("1.2.7 keeps exclusions, non-dispatch and shared trajectories separate",()=>{
  assert.equal(summary.version,"1.2.7");
  assert.equal(decisions.length,837);
  assert.deepEqual(Object.keys(excluded),["14","22","23","24","25","26","95"]);
  assert.equal(excluded[95],"OVER_200");
  assert.equal(Object.keys(cases).length,9);
  const totals=summary.methods.map(({id,total,passed,attempts,robustPass},i)=>{
    const rows=decisions.map(x=>x[id]),drives=rows.filter(d=>d.uid);
    assert.equal(total,rows.length);
    assert.equal(attempts,drives.length);
    assert.equal(passed,drives.filter(d=>runs[d.uid].passed).length);
    assert.equal(robustPass,drives.filter(d=>d.both&&runs[d.uid].passed).length);
    for(const [key,items] of Object.entries(cases)){
      const site=summary.sites[key];
      assert.equal(Object.keys(items).length,93);
      assert.ok(Object.keys(items).every(k=>!excluded[k]));
      assert.equal(site.passed[i],Object.values(items).filter(x=>runs[x[id].uid]?.passed).length);
      assert.ok([...site.cabin,...site.door].every(x=>x>0));
      assert.equal(site.vehicles.length,7);
    }
    return [attempts,passed];
  });
  assert.deepEqual(totals,[[413,369],[464,404],[437,383],[442,386],[442,383]]);
  assert.equal(decisions.flatMap(Object.values).length,4185);
  assert.equal(ids.size,1245);
  assert.equal([...ids].filter(k=>runs[k].passed).length,1086);
  assert.equal([...ids].filter(k=>runs[k].reasons.includes("initial")).length,70);
  assert.equal([...ids].reduce((n,k)=>n+runs[k].samples,0),467319);
  assert.equal(cases.eunma[41].B3.uid,cases.eunma[41].B5.uid);
  assert.equal(cases.eunma[41].B1.status,"REJECT_GAP");
  assert.ok(runs[cases.eunma[41].B2.uid].reasons.includes("pod_contact"));
  assert.deepEqual(summary.paired,[[11,60],[55,60],[58,60]]);
  assert.equal(Object.values(summary.controls).reduce((n,r)=>n+r[1],0),1738);
});

test("recorded samples, lift profiles and original product meshes stay aligned",async()=>{
  const {record}=await import(dir+"study-v126.js");
  const all={...runs,...Object.fromEntries(extra.map(x=>[x.uid,x]))};
  assert.equal(Object.keys(all).length,1314);
  assert.equal(fs.readdirSync(path.join(base,"runs")).filter(s=>s.endsWith(".bin")).length,1314);
  const refs=new Map();
  for(const [site,items] of Object.entries(cases))for(const [id,row] of Object.entries(items)){
    for(const d of Object.values(row))if(d.uid)refs.set(d.uid,[site,Number(id)]);
  }
  for(const x of cold)refs.set(x.uid,[x.site,x.id]);
  for(const x of extra)refs.set(x.uid,[x.site,x.group==="chair"?94:38]);
  for(const [key,r] of Object.entries(all)){
    const bytes=gunzipSync(read("runs/"+key+".bin"));
    const {h,timeline,poses,geom,duration}=record(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    assert.equal(key,h.uid);
    assert.equal(h.nb,28);
    assert.equal(h.n,r.samples);
    assert.deepEqual([h.site,h.cargo.id],refs.get(key));
    assert.ok(h.cargo.height>0&&h.item>0&&h.item<h.nb);
    assert.ok(geom.every(Number.isFinite)&&poses.every(Number.isFinite));
    for(let i=0;i<h.finishes.length;i++)assert.notEqual(geom[16*i+1],h.item);
    if(ids.has(key))assert.ok(h.finishes.includes("roof"));
    assert.ok(Math.abs(duration-r.seconds)<.0001);
    for(let i=1;i<h.n;i++){
      assert.ok(timeline[i*9]>timeline[(i-1)*9]);
      assert.ok(h.labels[timeline[i*9+1]]);
    }
    for(let j=3;j<poses.length;j+=7){
      const norm=poses[j]**2+poses[j+1]**2+poses[j+2]**2+poses[j+3]**2;
      if(Math.abs(norm-1)>.0001)assert.fail(key);
    }
    assert.equal(r.clear.length,5);
    if(r.passed)assert.ok(Math.min(...r.clear)>=15&&!r.reasons.length);
  }
});

test("supplemental layouts and local controls retain rejected cases",()=>{
  assert.equal(cold.length,23);
  assert.equal(cold.filter(x=>ids.has(x.uid)).length,4);
  assert.equal(cold.filter(x=>runs[x.uid].passed).length,14);
  assert.deepEqual(cold.filter(x=>x.id===34&&x.k<2).map(x=>runs[x.uid].slip.toFixed(2)),["35.71","0.85"]);
  const scenarios=extra.filter(x=>x.group==="scenarios");
  assert.equal(scenarios.length,19);
  assert.equal(scenarios.slice(0,16).filter(x=>x.passed).length,10);
  assert.ok(scenarios.slice(16).every(x=>x.passed));
  for(const key of ["chair","portal_r1"]){
    const rows=extra.filter(r=>r.group===key);
    assert.equal(rows.length,16);
    assert.equal(rows.filter(x=>x.passed).length,4);
  }
  assert.equal(extra.filter(x=>ids.has(x.uid)).length,1);
});

test("door sections and vehicle placements are independent static checks",()=>{
  const doors=json("doors");
  assert.equal(doors.length,82);
  assert.equal(doors.flatMap(x=>Object.values(x.items).flatMap(Object.values)).length,15252);
  for(const [name,n] of [["74_main_entry",52],["121_main_entry",49]]){
    const row=doors.find(d=>d.name===name&&d.mode==="90deg");
    assert.equal(Object.values(row.items).filter(x=>x.yaw==="CLEAR_SECTION").length,n);
  }
  const matrix=Object.values(vehicles);
  assert.equal(matrix.flat().length,651);
  assert.deepEqual(summary.fleet,Array.from({length:7},(_,i)=>[0,1].map(j=>matrix.filter(x=>x[i][j]).length)));
  assert.deepEqual([0,1].map(j=>matrix.flatMap(x=>x.slice(0,5)).filter(r=>r[j]).length),[0,389]);
  assert.equal(matrix.flatMap(x=>x.slice(5)).filter(r=>r[0]).length,102);
});

test("Seoul routes keep directed distances and unverified endpoint gaps",()=>{
  const {routes,points,version}=json("seoul");
  assert.equal(version,"1.2.7");
  assert.equal(routes.eunma__onebailey.m,7665.82);
  assert.equal(Object.values(routes).filter(r=>r.heightLimit!==null).length,34);
  assert.equal(Object.values(routes).flatMap(r=>r.heights).length,504);
  for(const a of Object.keys(points))for(const b of Object.keys(points)){
    if(a===b)continue;
    const route=routes[a+"__"+b];
    assert.ok(route.m>0&&route.points.length>1);
    assert.equal(route.gaps.length,2);
    assert.ok(route.heightCoverage>=0&&route.heightCoverage<100);
    assert.ok(route.heights.every(n=>n>0&&(route.heightLimit==null||n<route.heightLimit)));
    assert.ok(route.gaps.every(d=>Number.isFinite(d)&&d>=0));
  }
});
