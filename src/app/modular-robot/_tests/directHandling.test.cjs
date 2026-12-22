const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createHash}=require("node:crypto");
const {inflateSync}=require("node:zlib");
const root=path.resolve(__dirname,"../../../../public/modular-robot");
const dir=path.join(root,"journey/handling-r3");
const review=JSON.parse(fs.readFileSync(path.join(dir,"review.json"),"utf8"));
const {matrix,items,runs,trucks,trials,summary}=review;
function open(run){
  const raw=fs.readFileSync(path.join(dir,run.file));
  assert.equal(run.bytes,raw.length);
  assert.equal(createHash("sha256").update(raw).digest("hex"),run.digest);
  assert.equal(run.file,run.key+"-"+run.digest.slice(0,12)+".bin");
  const bytes=inflateSync(raw),n=bytes.readUInt32LE();
  assert.equal(n%4,0);
  const meta=JSON.parse(bytes.toString("utf8",4,n+4));
  const data=new Float32Array(bytes.buffer,bytes.byteOffset+n+4,(bytes.length-n-4)/4);
  assert.equal(meta.stride,meta.nq+19);
  assert.equal(data.length,meta.stride*run.frames);
  assert.equal(meta.row.key,run.key);
  assert.equal(meta.row.goal,run.goal);
  assert.equal(meta.row.release,"R3D");
  const frame=i=>data.subarray(i*meta.stride,(i+1)*meta.stride);
  return {meta,data,frame};
}
test("R3 release is closed over every original load, both goal extensions and the entire truck fit screen",()=>{
  assert.equal(review.revision,"R3D");
  assert.equal(review.state,"verified");
  assert.equal(items.length,11);assert.equal(trucks.length,5);
  assert.equal(matrix.length,items.length*trucks.length);
  assert.equal(new Set(matrix.map(m=>m.id+":"+m.slot)).size,55);
  assert.equal(new Set(runs.map(row=>row.key)).size,runs.length);
  for(const item of items){
    for(const goal of [.6,1,1.4]){
      const subset=trials.filter(row=>row.id===item.id&&row.goal===goal&&["floor","goals"].includes(row.group));
      assert.equal(subset.length,1);
      assert.equal(runs.filter(r=>r.id===item.id&&!r.truck&&r.goal===goal).length,+(subset[0].outcome==="OK"));
    }
    for(const truck of trucks){
      const fit=matrix.find(row=>row.id===item.id&&row.slot===truck.index);
      assert.ok(fit&&fit.result!=="PENDING");
      const r=runs.filter(row=>row.id===item.id&&row.truck===truck.index);
      assert.equal(r.length,+(fit.result==="OK"));
    }
  }
  assert.equal(runs.length,summary.truck+summary.floor+summary.goals);
  assert.equal(summary.truck,matrix.filter(m=>m.result==="OK").length);
  assert.equal(summary.total,matrix.length);
  assert.equal(summary.eligible,summary.truckN);
  assert.deepEqual(fs.readdirSync(dir).filter(f=>f.endsWith(".bin")).sort(),runs.map(r=>r.file).sort());
  assert.equal(trials.length,118);
  assert.equal(new Set(trials.map(t=>t.key)).size,trials.length);
  for(const [k,n] of Object.entries({floor:11,goals:22,truck:summary.eligible,vary:33,fault:22,fine:6,compliance:10})){
    const rows=trials.filter(t=>t.group===k);
    assert.equal(rows.length,n);
    assert.equal(summary[k+"N"],n);
    assert.equal(summary[k],rows.filter(t=>t.outcome==="OK").length);
    if(k==="fault")assert.equal(summary.stopped,n-summary.fault);
  }
  assert.equal(review.protocols.length,5);
  for(const h of review.protocols)assert.match(h,/^[a-f0-9]{64}$/);
});
test("every public cycle starts separate, transfers weight and finishes with the robot clear and load back on the floor",()=>{
  for(const run of runs){
    const {meta,data,frame}=open(run);
    assert.ok(run.ok&&run.stop==="OK"&&run.margin>=.72&&run.settled>=.5&&run.stow<=.001,run.key);
    assert.ok(run.height>=33&&run.error<=20&&run.tilt<=2&&run.foot>5&&run.pad>1&&run.leg>5&&run.drift<=10,run.key);
    assert.ok(trials.some(t=>t.key===run.key&&t.outcome==="OK"&&!t.contact&&!t.overlap));
    const payload=meta.bodies.find(v=>v[0]==="load"),base=meta.bodies.find(v=>v[0]==="frame");
    for(const free of [payload,base]){
      assert.equal(free[1],0);
      assert.equal(free[5][0][0],0);
    }
    assert.equal(!!meta.mate,run.id===3);
    assert.ok(meta.solids.every(v=>!/(?:strap|sling|guide_on_load|scissor|platform_lift|bridge_plate)/i.test(v[0])));
    assert.equal(meta.solids.filter(v=>/^tread/.test(v[0])).length,4);
    assert.equal(meta.solids.filter(v=>/^rubber_roller/.test(v[0])).length,4);
    assert.equal(meta.solids.filter(v=>/^rubber\d/.test(v[0])).length,4);
    const first=frame(0),last=frame(run.frames-1),z=meta.nq+2;
    const c=payload[5][0][1]+2,b=base[5][0][1]+2;
    assert.ok(first[c+1]-first[b+1]>1.7);
    assert.ok(Math.abs(first[c+2])<.001&&Math.abs(last[c+2])<.001);
    assert.ok(Math.abs(last[c+1]-first[c+1]+run.goal)<.0201);
    assert.ok(Math.abs(last[0]-run.duration)<.0001);
    for(const f of [first,last])assert.ok(f.slice(z,z+8).every(v=>Math.abs(v)<.05));
    assert.equal(meta.phases[last[1]],"done");
    assert.ok(data.every(Number.isFinite));
    const phases=meta.shots.map(x=>x.name);
    const required=["zero","expand","survey","seek","inspect","gap_test","insert","verify",
       ...(run.truck?["bay_check","elevate","front_down","front_up","rear_down","rear_up","aboard","rear_extend","front_extend","ground_again"]:[]),
       "carry","down","unload","extract","open","stow","retreat","narrow","clear"];
    let j=-1;
    for(const name of required){
      j=phases.indexOf(name,j+1);assert.ok(j>=0,run.key+" "+name);
    }
    assert.equal(meta.events.length,run.truck?4:0);
    let held=0,aboard=0;
    for(let i=1;i<run.frames;i++){
      const f=frame(i),prev=frame(i-1),name=meta.phases[f[1]];
      assert.ok(f[0]-prev[0]>.00001&&f[0]-prev[0]<.061,run.key+" sample spacing");
      if(name==="carry"&&f.slice(z,z+4).every(v=>v>5)&&f.slice(z+4,z+8).every(v=>v>1))held++;
      if(name==="aboard"&&f.slice(z+12,z+16).every(v=>v>40))aboard++;
    }
    assert.ok(held>12,run.key);
    if(run.truck){assert.ok(aboard>10&&run.board>40,run.key)}
    else assert.equal(aboard,0);
  }
});
test("uncertain release, jam and power-cut conditions are never promoted to a normal replay",()=>{
  for(const t of trials.filter(t=>t.group==="fault"||t.outcome!=="OK")){
    assert.ok(!runs.some(r=>r.key===t.key));
  }
  const cutoff=review.cutoff;
  assert.equal(cutoff.length,6);
  for(const x of cutoff){
    assert.deepEqual(x.spring.map(s=>s.slack),[0,.1,.35,.8,1.5]);
    assert.ok(x.off>0);
  }
  assert.ok(cutoff.some(x=>x.spring.some(a=>a.lost>0)));
  assert.ok(cutoff.some(x=>x.key==="truck_042_5_to_front"&&x.off>500));
  const src=fs.readFileSync(path.join(root,"handling-r3.js"),"utf8");
  assert.match(src,/crypto\.subtle\.digest/);
  assert.match(src,/meta\.row\.goal/);
  assert.doesNotMatch(src,/cargo-v1225|handling-r2|line_drive/);
});
test("the powered fallback and first invalid wall control remain outside the transport denominator",()=>{
  const main=review.cancel.filter(t=>t.primary);
  const blocked=review.cancel.filter(t=>!t.primary);
  assert.equal(main.length,8);assert.equal(blocked.length,2);
  for(const row of main){
    assert.ok(trials.some(t=>t.key===row.key&&t.group==="fault"&&t.outcome===row.original_fault));
    assert.ok(row.matchingCommands>0);
    assert.ok(!row.contacts&&!row.overlap);
    if(row.withdrawn)assert.ok(row.restored);
  }
  assert.ok(blocked.every(t=>t.outcome==="SUSPENDED"));
  assert.equal(review.walls.length,12);
  assert.equal(review.seat.length,10);
  assert.ok(review.walls.every(t=>!t.contacts));
  assert.ok(trials.some(t=>t.outcome==="INITIAL_CONTACT"&&t.contact>0));
  assert.ok(trials.filter(t=>t.overlap>0).every(t=>t.outcome==="INTERNAL_INTERFERENCE"&&t.group==="compliance"));
  assert.equal(trials.filter(t=>t.overlap>0).length,summary.selfClashes);
  assert.ok(review.seat.some(t=>t.outcome!=="OK"));
  for(const d of [review.seatDigest,review.wallDigest,review.cancelDigest])assert.match(d,/^[a-f0-9]{64}$/);
});

test("F047 paired floor scans preserve contact failures, missed returns and early stops separately",()=>{
  const d=JSON.parse(fs.readFileSync(path.join(__dirname,"../detail/floorStrip.json"),"utf8"));
  assert.equal(d.tests,"F047");
  assert.equal(d.threshold_mm,.18);
  assert.match(d.protocol,/^[0-9a-f]{64}$/);
  assert.equal(new Set(d.rows.map(x=>x.name)).size,13);
  const bumps=d.rows.filter(x=>x.rise>0);
  assert.deepEqual([bumps.length,bumps.filter(x=>x.hitA).length,bumps.filter(x=>x.hitB).length],[8,5,1]);
  assert.equal(d.rows.filter(x=>x.previous==="OK"&&x.extra==="OK").length,4);
  const lookup=k=>d.rows.find(x=>x.name===k);
  assert.equal(lookup("near_0200").previous,"OK");
  assert.equal(lookup("near_0200").extra,"UNEVEN_FLOOR");
  assert.equal(lookup("near_0400").previous,"UNEXPECTED_CONTACT");
  assert.equal(lookup("lost_strip").extra,"NO_FLOOR_STRIP");
  assert.equal(lookup("subgrid").width,.45);
  assert.ok(lookup("subgrid").hitA&&lookup("subgrid").hitB);
  for(const r of d.rows) {
    assert.equal(r.previous==="UNEXPECTED_CONTACT",r.hitA);
    assert.equal(r.extra==="UNEXPECTED_CONTACT",r.hitB);
  }
});
