/* eslint-disable @typescript-eslint/no-require-imports -- Command-line verification of the static site. */
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");

const tv=require("../_data/v1225.json");
const root=path.resolve(__dirname,"../../../../public/modular-robot");
const read=key=>fs.readFileSync(path.join(root,"journey/v1225",key));

test("Release includes only the audited direction lists. Preserve stopped trips and count each desk direction once",()=>{
  if(tv.preview){assert.equal(process.env.DEULSO_AUDIT_PREVIEW,"1");return}
  const others=require('../_data/otherOrders1225.json');
  const desk=require("../_data/desk1225.json");
  assert.equal(desk.preview,false);
  const proof=JSON.parse(read("release.json"));
  assert.equal(proof.version,"1.2.25");
  assert.equal(proof.registeredRoads,0);
  assert.equal(proof.exteriors,"0.6.0"); // original route evidence
  const current=require("../_data/sites-display.json").sites;
  assert.deepEqual(proof.displayExteriors,Object.fromEntries(Object.entries(current).map(([k,v])=>[k,v.version])));
  assert.equal(proof.furnitureFinish,"F042 W17KTA 0.20.0");
  assert.deepEqual(proof.sites,tv.sites);
  const keys=Object.keys(proof.files);
  assert.equal(keys.filter(k=>k.startsWith("journey/sites060/")&&k.endsWith(".bin")).length,18);
  assert.equal(keys.filter(k=>k.startsWith("journey/sites070/")&&k.endsWith(".bin")).length,10);
  for(const [site,row] of Object.entries(current)){
    const prefix='journey/sites'+row.version.replaceAll('.','')+'/'+row.asset;
    for(const end of ['','_street','_work'])assert.ok(keys.includes(prefix+end+'.bin'),site+end);
  }
  // Facade, street and the place the truck works at, for each of the nine sites.
  for(const part of ["","_street","_work"])for(const site of tv.sites)assert.ok(keys.includes(`journey/sites071/site-v071-${site}${part}.bin`),site+part);
  assert.equal(keys.filter(k=>k.startsWith("journey/sites071/")&&k.endsWith(".bin")).length,27);
  assert.equal(keys.filter(k=>k.endsWith("/motion.bin")||k.endsWith("/atlas.bin")||k.endsWith("/observations.bin")).length,6);
  for(const asset of ['surfaces.js','journey/v123/seoul.svg','journey/v124/seoul-north.svg','journey/v124/seoul-south.svg']){
    assert.ok(keys.includes(asset),asset);
  }
  for(const [k,{sha256,bytes}] of Object.entries(proof.files)){
    assert.match(k,/^[A-Za-z0-9._/-]+$/);
    assert.ok(!k.startsWith("/")&&!k.includes(".."));
    const local=fs.readFileSync(path.join(root,k));
    assert.equal(local.byteLength,bytes);
    assert.equal(crypto.createHash("sha256").update(local).digest("hex"),sha256,k);
  }
  const csv=read("orders.csv").toString("utf8").replace(/^\uFEFF/,"").trim().split(/\r?\n/);
  const header=csv.shift().split(",");
  assert.equal(csv.length,72*9);
  const rows=csv.map(raw=>{
    const v=raw.split(",");
    assert.equal(v.length,header.length);
    assert.ok(!v.some(field=>/^\s*[=@+]/.test(field)));
    return Object.fromEntries(header.map((k,i)=>[k,v[i]]));
  });
  const groups=[...tv.batches.map(b=>b.id),"survey_table","survey_dish","desk_72"];
  assert.deepEqual([...new Set(rows.map(r=>r.batch))],groups);
  for(const [i,name] of groups.entries()){
    const batch=rows.filter(r=>r.batch===name);
    assert.equal(batch.length,72);
    const seen=new Set();
    for(const x of batch){
      const a=x.source,b=x.destination;
      seen.add(a+"/"+b);
      assert.ok(tv.sites.includes(a)&&tv.sites.includes(b)&&a!==b);
      const pair=tv.routes.find(q=>q.origin===a&&q.destination===b);
      const ref=i<6?pair.results[i]:(i===8?desk:others[i-6]).rows.find(q=>q.src===a&&q.dst===b);
      assert.equal(ref.other,x.paired_destination);
      assert.equal(Number(x.accepted),Number(ref.completed??ref.ok));
      assert.equal(Number(x.reached_release),Number(ref.finished));
      if(x.accepted==='1')assert.equal(x.reached_release,'1');
      assert.equal(Number(x.joint_camera_pair_passed),Number(ref.proof));
      assert.equal(x.outcome,ref.cause??ref.result);
      assert.equal(Number(x.frames),ref.frames);
      assert.equal(Number(x.simulation_s),ref.seconds??ref.time);
      assert.equal(Number(x.forbidden_contacts),ref.contacts);
      const distance=x.nearest_actor_mm_capped_at_650;
      if(ref.gap==null)assert.equal(distance,"");
      else{
        assert.match(distance,/^\d+(?:\.\d+)?$/);
        assert.equal(Number(distance),ref.gap);
      }
      if(x.accepted==="0")assert.equal(x.placement_mm_if_accepted,"");
      else assert.equal(Number(x.placement_mm_if_accepted),ref.mm??ref.error);
    }
    assert.equal(seen.size,72);
    assert.ok(batch.every(v=>v.item===(i<6?'F050':i===6?'F072':i===7?'F097':'F076')));
    const aggregate=i<6?proof.pairedTV[i]:i===8?proof.pairedDesk:proof.additional[i-6];
    assert.equal(batch.filter(r=>r.accepted==="1").length,aggregate.passed);
    assert.equal(batch.filter(r=>r.joint_camera_pair_passed==="1").length,2*(aggregate.proved??aggregate.pairs));
  }
  assert.equal(rows.filter(q=>q.item==="F076"&&q.subset==="pilot").length,18);
  assert.equal(rows.filter(q=>q.item==="F050"&&q.subset==="guarded").length,tv.totals.n);
  const notAccepted=rows.filter(r=>r.accepted==="0");
  assert.equal(notAccepted.filter(r=>r.reached_release==="0").length,11);
  const atRelease=notAccepted.filter(r=>r.reached_release==="1");
  assert.deepEqual(atRelease.map(r=>r.batch).sort(),["desk_72","desk_72","survey_unseen","survey_unseen"]);
  for(const raw of [csv.join("\n"),JSON.stringify(proof)])assert.doesNotMatch(raw,/\/Users\/|\.zip|@|qpos|qvel|\.npz|drive\.google/);
});

test("The single-bay CSV accounts for every slot without treating exclusions as failures",()=>{
  if(tv.preview){assert.equal(process.env.DEULSO_AUDIT_PREVIEW,"1");return}
  const proof=JSON.parse(read("release.json"));
  const expected=require("../_data/diagnostics1225.json").coverage;
  const csv=read("coverage.csv").toString("utf8").replace(/^\uFEFF/,"").trim().split(/\r?\n/);
  const keys=csv.shift().split(",");
  const samples=new Set(),status={};
  let seen=0,ran=0,passed=0;
  assert.equal(csv.length,7200);
  assert.equal(proof.coverage.file,"coverage.csv");
  for(const raw of csv){
    const cols=raw.split(",");
    assert.equal(keys.length,cols.length);
    assert.ok(!cols.some(q=>/^\s*[-+=@]/.test(q)));
    const q=Object.fromEntries(keys.map((k,i)=>[k,cols[i]]));
    assert.match(q.item,/^F(?:00[1-9]|0[1-9][0-9]|100)$/);
    assert.ok(tv.sites.includes(q.source)&&tv.sites.includes(q.destination)&&q.source!==q.destination);
    samples.add(q.item+"/"+q.source+"/"+q.destination);
    const trial=expected.products.find(o=>o.id===q.item);
    const values=trial?.routes[q.source+"-"+q.destination]||[];
    const ok=values.filter(x=>x.reason==="pass").length;
    assert.equal(q.outcomes,values.map(x=>x.reason).join("|"));
    assert.equal(+q.executions,values.length);
    assert.equal(+q.passed,ok);
    assert.equal(+q.failed,values.length-ok);
    assert.equal(q.fixture_group,"U0_U1");
    assert.equal(q.registered_street,"UNVERIFIED");
    assert.equal(q.field_test,"NOT_RUN");
    assert.equal(q.status,values.length?(ok===0?"FAILED":ok===values.length?"ALL_OBSERVED_PASS":"MIXED"):
      trial?"NOT_RUN":expected.missingIds.includes(q.item)?"NO_VALID_NET_MASS":"OUTSIDE_PACKAGING_ENVELOPE");
    if(q.item==="F076")assert.equal(q.status,"OUTSIDE_PACKAGING_ENVELOPE");
    if(values.length)seen++;
    ran+=values.length;passed+=ok;
    status[q.status]=(status[q.status]||0)+1;
  }
  assert.deepEqual([samples.size,seen,ran,passed],[expected.grid,expected.measured,expected.trials,expected.passed]);
  assert.deepEqual([seen,ran,passed],[proof.coverage.observed,proof.coverage.trials,proof.coverage.passed]);
  assert.equal(status.NO_VALID_NET_MASS,expected.withoutMass*72);
  assert.equal(status.OUTSIDE_PACKAGING_ENVELOPE,expected.outside*72);
  assert.equal(status.ALL_OBSERVED_PASS,expected.always);
});
