/* eslint-disable @typescript-eslint/no-require-imports -- offline node:test */
const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {createHash}=require("node:crypto");
const web=join(__dirname,"../../../../public/modular-robot");
const read=n=>readFileSync(join(web,n));
const load=n=>import(join(web,n+".js"));
const review=JSON.parse(read("journey/handling-r2/review.json"));
const items=JSON.parse(read("journey/v1225/items.json")).products;
const close=(x,y,tol)=>assert(Math.abs(x-y)<=tol,`${x} vs ${y} outside ${tol}`);
const entries=async()=>{
 const {bedSet,packageSize,truckFits}=await load("fit-r2");
 const {handling}=await load("handling-r2");
 const {recorded}=await load("records-r2");
 return {loads:[bedSet,...items],packageSize,truckFits,handling,recorded};
};
test("R2 keeps both guide drives, pin forces, compression, sag and the independent release",async()=>{
 const {loads,packageSize,handling,recorded}=await entries();
 const {strapPath}=await load("mechanism-r2");
 assert.equal(loads.length,11);
 assert.equal(Object.keys(recorded.feed).length,11);
 for(const p of loads){
  const {straps,feed,release}=handling(p.id,4);
  const a=recorded.feed[p.id],spec=review.lines[p.id],path=strapPath(packageSize(p));
  assert.equal(a.q[0][1]-a.p[0][1],1520);
  assert.equal(straps(.15)[1].state,"ready");
  assert(straps(.23)[0].s>straps(.23)[1].s);
  close(feed+release,spec.seconds,.001);
  for(const i of [0,1]){
   const at=t=>straps(t)[i],before=at(0),after=at(feed+release),x=at(feed);
   for(const q of [before,after]){
    assert(!q.locked&&q.s<.001&&q.reaction<.1);
    close(q.compression,0,.1);
   }
   assert(x.locked&&x.state==="hold"&&x.s>1&&x.tension<70);
   // 10 mm eye on a 7 mm pin. The holding face seats 1.5 mm before the feed endpoint.
   close(x.s,path.length-.0015,.00002);
   close(x.tension,spec.tension,.03);
   close(x.reaction,spec.pin,.03);
   assert(x.torque===0&&x.pulley>0);
   close(x.pulley*.011,x.s,.00009);
   assert(Math.abs(at(.25+.38*i).torque)>.01);
   close(x.compression,spec.padDelta,.05);
   close(x.reactionFloor,before.reactionFloor,.5);
   const seq=i?a.q:a.p;
   assert.deepEqual(seq.map(z=>z[0]),["feed","seat","pin","prove","tension","hold","ease","capture","unpin","wind","home"]);
   const middle=phase=>{const [,lo,hi]=seq.find(z=>z[0]===phase);return at((lo+hi)/8000)};
   assert(middle("prove").reaction>0);
   assert(!middle("wind").locked&&middle("wind").s>0);
   assert(middle("feed").sag>0);
   const [a1,h]=path.at(path.enter+packageSize(p).across/2,path.length,x.sag);
   close(a1,0,.00001);
   close(h,packageSize(p).h/2+.025-x.sag,.00001);
  }
 }
});

test("The truck must match a supported measured cycle, with real support exchange on both passes",async()=>{
 const {loads,packageSize,truckFits,handling,recorded}=await entries();
 let alternatives=0,checked=0;
 for(const p of loads){
  const eligible=[];
  for(let i=0;i<5;i++){
   if(!truckFits(packageSize(p),i)){
    assert.throws(()=>handling(p.id,i),/Missing physical trial/);
    alternatives++;
    continue;
   }
   eligible.push(i+1);checked++;
   const pair=handling(p.id,i);
   for(const run of [pair.empty,pair.loaded]){
    const state=k=>run.at(run.phase[k]);
    const a=run.at(run.start),b=run.at(run.end);
    const t=Object.values(run.phase);
    assert(t.length>20&&t.every((v,j)=>!j||v>t[j-1]));
    assert(a.ground>900&&b.ground>900&&a.deck===0&&b.deck===0);
    assert(a.jaw<.002&&b.jaw<.002);
    close(a.x,b.x,.011);
    const high=state("nose"),mixed=state("advance"),aboard=state("park_hold"),back=state("back");
    assert(high.z>.83&&high.x<-3&&high.ground>900);
    close(high.jaw,run===pair.loaded?.464-packageSize(p).y/2+.052:0,.0001);
    assert(mixed.deck>80&&mixed.ground>80&&mixed.legs[0]<.01&&mixed.legs[1]>.8);
    assert(aboard.x>1.22&&aboard.ground<1&&aboard.deck>900&&aboard.legs.slice(0,2).every(l=>l<.001));
    assert(back.deck>80&&back.ground>80&&back.legs[0]<.01&&back.legs[1]>.8);
    assert(state("retreat").deck<1&&state("retreat").ground>900);
    if(run===pair.loaded){
     assert(Math.min(aboard.left,aboard.right)>4);
     close(aboard.cx,aboard.x,.008);
     close(a.cx,b.cx,.012);
    }
   }
  }
  assert.deepEqual(eligible,review.lines[p.id].compatible);
 }
 assert.equal(checked,32);
 assert.equal(alternatives,23);
 assert.equal(Object.keys(recorded.van).length,checked+review.empty);
 assert(!Object.keys(recorded.van).some(k=>k.endsWith("-1")));
});

test("No automatic completion through the missing dock, ladder gap or restraint fault",()=>{
 assert.equal(review.recordSHA256,createHash("sha256").update(read("records-r2.js")).digest("hex"));
 assert.equal(review.autonomousJourney,false);
 assert.equal(review.hardwareTest,false);
 for(const id of [42,47]){
  const fall=arm=>review.gravity.find(r=>r.pid===id&&r.arm===arm).downMm;
  assert(fall("free")>150&&fall("zero_g")<0&&fall("passive")<2);
 }
 assert.deepEqual(review.brakeLoss.map(row=>row.retained),[0,6,6,0]);
 assert.equal(review.stopped.bypassCrash,2);
 for(const name of ["transfer-v1225","cargo-v1225","move-v123"]){
  const source=read(name+".js").toString();
  assert.doesNotMatch(source,/\b(positionTable|bridgeOut|bridgeIn|scissorLift|liftTable|out_level|in_level)\b/);
 }
});
test("The loader builds with the four actual rack meshes and responds to measured strokes",async()=>{
 const T=await load("three.module.min");
 const {carrierModule}=await load("mechanism-r2");
 const {handling}=await load("handling-r2");
 const kit={box:(parent,xyz,size,material,name)=>{
   const body=new T.Mesh(new T.BoxGeometry(...size),material);
   body.position.fromArray(xyz);body.name=name;parent.add(body);
   return body;
 },paint:()=>new T.MeshStandardMaterial()};
 const scene=new T.Scene();
 const update=carrierModule({scene},kit,{x:0});
 const loader=scene.getObjectByName("R2-detachable-loader");
 assert(loader);
 const blades=scene.getObjectsByProperty("name","blade"),gears=scene.getObjectsByProperty("name","pinion");
 assert.equal(blades.length,4);
 assert.equal(gears.length,4);
 assert.equal(scene.getObjectsByProperty("name","grade-gauge").length,2);
 assert.equal(scene.getObjectsByProperty("name","aft-window").length,1);
 const all=new Set();
 for(const id of [47,42,34]){
   const r=handling(id,4).loaded;
   for(const state of ["approach","lift","recover"]){
     const m=r.at(r.phase[state]+.04);
     update({module:m,truckY:0,z:0,special:"handling"});
     scene.updateMatrixWorld(true);
     for(const gear of gears)close(gear.rotation.x*.01,m.jaw,1e-7);
     const xyz=new Set();
     for(const b of blades){
       b.geometry.computeBoundingBox();
       const c=loader.worldToLocal(b.localToWorld(b.geometry.boundingBox.getCenter(new T.Vector3())));
       assert(b.geometry.attributes.position.count>500);
       xyz.add(Math.sign(c.x)+","+Math.sign(c.y));
       close(Math.abs(c.x),.19,1e-5);close(Math.abs(c.y),.582-m.jaw,1e-5);close(c.z,.1735,1e-5);
       assert(Math.abs(c.y)-.118>.28);
     }
     assert.equal(xyz.size,4);
     if(state==="lift")all.add(Math.round(m.jaw*1000));
   }
 }
 assert.deepEqual([...all],[182,108,61]);
 assert.equal(review.keysSHA256,createHash("sha256").update(read("key-r2.js")).digest("hex"));
});
test("Support and fault evidence stays separated from full journey claims",()=>{
 assert.equal(review.total,98);
 assert.equal(review.geometry.clear,13*6);
 assert(review.geometry.beforeDetected&&review.geometry.negativeGearCheckMm<0);
 assert.deepEqual([review.heave.before,review.heave.after,review.heave.pairs,review.heave.gradeStops],[0,6,6,6]);
 assert.equal(review.heave.reinforcedTrials,12);
 assert.equal(review.cord.nominal,11);
 for(const p of [42,47]){
   for(const k of ["lag_2ms","lag_4ms","bad_delay"])assert.notEqual(review.cord.exceptions[k][p],"OK");
   assert.equal(review.cord.exceptions.lag_0_5ms[p],"OK");
 }
 for(const arm of review.gravity){
   const values=arm.downEvery5ms;
   assert.equal(values.length,51);
   close(values.at(-1),arm.downMm,.001);
   assert.equal(values[0],0);
   assert(values.every(Number.isFinite));
   if(arm.arm==="free")assert(Math.min(...values)<0&&values[50]>150);
 }
});

test("Four bottom readings exclude the back guides, including every tilted case",async()=>{
 const {loads,truckFits,packageSize,handling,recorded}=await entries();
 let sealed=0,flex=0;
 for(const product of loads)for(let j=0;j<5;j++){
   if(!truckFits(packageSize(product),j))continue;
   const tilted=[3,10,89].includes(product.id);
   const {loaded,empty}=handling(product.id,j),source=recorded.van[product.id+"-"+j];
   assert.equal(empty.at(empty.start).padMin,null);
   assert(source.minN>0);
   for(const key of ["approach","front_fold","advance","park_hold","rear_return","unmate"]){
     const t=loaded.at(loaded.phase[key]+.02);
     assert(t.padMin>=source.minN-1.06&&t.padMin>0);
     assert.equal(t.capMm.length,tilted?4:0);
     assert(Number.isFinite(t.caseMm)&&Math.abs(t.caseMm)<1.5);
     if(tilted)assert(t.capMm.every(q=>q<0&&q>-1.5));
   }
   if(tilted)flex++;
   sealed++;
 }
 assert.equal(flex,9);assert.equal(sealed,32);
 const {seats,stopped}=review;
 assert.equal(seats.swappedPairs,11);assert.equal(seats.priorLost,4);
 assert.equal(seats.allLoaded,46);assert(seats.minimumN>0&&seats.maxStrokeMm<1.5);
 assert.deepEqual(seats.settling.map(s=>s.fourInContact),[32,36]);
 assert.equal(stopped.noContact+stopped.probeContact+stopped.bypassCrash,46);
 assert(stopped.includesGrade);
});
test("Local shaft feedback and unsupported spans have independent denominators",()=>{
 const {axis,freeSpan}=review;
 assert.equal(axis.local2ms,11);assert(axis.peakTorqueNm<.145&&axis.peakTravelErrorMm<.2);
 for(const [lag,ok] of [[.5,2],[2,2],[4,1],[12,0]]){
   const rows=axis.comparisons.filter(s=>s.lagMs===lag);
   assert.equal(rows.length,2);
   assert.equal(rows.filter(s=>s.prior==="OK").length,lag===.5?2:0);
   assert.equal(rows.filter(s=>s.local==="OK").length,ok);
 }
 assert.equal(freeSpan.trials,15);
 assert.deepEqual(freeSpan.rows.map(s=>s.touchesAtLowTension),[false,true,true]);
 assert(freeSpan.rows.every(a=>a.transientMaxMm>a.settledMm&&a.settledMm>0));
});
