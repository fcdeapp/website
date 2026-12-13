/* eslint-disable @typescript-eslint/no-require-imports -- Node's CommonJS test runner. */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const fs=require("node:fs");
const path=require("node:path");
const data=require("../_data/electronics-v122.json");
const sources=require("../_data/electronics-sources-v122.json");
const base="../../../../public/modular-robot/";
const dir=path.resolve(__dirname,base,"electronics/v122");
const research=path.resolve(__dirname,"../../../../../../modular-robot/electronics/v1.2.2");
const read=file=>fs.readFileSync(path.join(dir,file));
const binary=kind=>new Uint8Array(read(kind+".bin")).buffer;
const wiring=JSON.parse(read("wiring.json"));
const replay=require(base+"journey/v122/replay.json");

test("dedicated v1.2.2 electronics match their separate release manifest",()=>{
  assert.equal(data.version,"1.2.2");
  assert.equal(data.validated,false);
  assert.equal(Object.keys(sources).length,111);
  for (const key of ["enclosure/Deulso_122.blend","enclosure/sites.json","enclosure/lead_exits_mm.csv","verification.json"]) {
    assert.match(sources[key],/^[0-9a-f]{64}$/);
  }
  if (fs.existsSync(research)) {
    for (const [file,expected] of Object.entries(sources)) {
      const sha=createHash("sha256").update(fs.readFileSync(path.join(research,file))).digest("hex");
      assert.equal(sha,expected,file);
    }
  }
  const published=["mounts.json","wiring.json","pod.bin","column.bin"];
  for (const [key,board] of Object.entries(data.boards)) {
    assert.equal(board.erc+board.drc+board.parity+board.unconnected,0);
    assert.ok(board.netlist_matches_pinmap_and_ipc);
    for(const component of board.components) assert.equal(component.total,component.count*board.boards);
    const svg=read(key+".svg").toString();
    assert.match(svg,/^<svg/);
    assert.doesNotMatch(svg,/href=|<script|<image|<foreignObject|javascript:|\/Users\//i);
    published.push(key+".svg",key+".webp");
  }
  for (const view of ["pod","service","fleet","horizontal","upright","mokdong_stop"]) published.push("view-"+view+".webp");
  assert.deepEqual(fs.readdirSync(dir).sort(),published.sort());
  for(const name of published.filter(n=>n.endsWith(".webp")))assert.equal(read(name).toString("ascii",8,12),"WEBP");
});

test("A and C plugs resolve to all 320 scoped contacts, with C-specific empty pins",()=>{
  const {contacts,plugs,system,simulation,bench,continuity,logic}=wiring;
  assert.deepEqual([contacts.length,system.length,simulation.length,bench.length,continuity.length,logic.length],
    [320,60,92,94,52,32]);
  assert.equal(new Set(contacts.map(r=>r[1])).size,320);
  for (const [mode,quantity,total] of [["A",52,224],["C",60,240]]) {
    const rows=plugs.filter(p=>p[0]===mode);
    assert.equal(rows.length,quantity);
    const fitted=new Map();
    for(const [,ref,,n,...pins] of rows) {
      const before=fitted.size;
      pins.forEach((net,i)=>{
        if(net==="NC") {
          assert.equal(mode,"C");
          assert.match(ref,/\/pod\/J[39]$/);
          assert.ok(i===1||i===2);
        } else if(net) fitted.set(ref+"."+(i+1),net);
      });
      assert.equal(fitted.size-before,+n);
    }
    assert.equal(fitted.size,total);
    assert.deepEqual(fitted,new Map(contacts.filter(c=>c[0].includes(mode)).map(c=>[c[1],c[2]])));
  }
  assert.equal(continuity.filter(c=>c[3]==="UNTESTED").length,52);
  for(const [enable,...signals] of logic)
    assert.deepEqual(signals.slice(4),enable==="0"?signals.slice(0,4):Array(4).fill("Z"));
  for(const [m,sensors,actuators] of [["A",40,20],["C",18,14]]) {
    assert.equal(simulation.filter(r=>r[0]===m&&r[1]==="sensor").length,sensors);
    assert.equal(simulation.filter(r=>r[0]===m&&r[1]==="actuator").length,actuators);
  }
});

test("23 plug and bend batches match their published exit coordinates, separate from the moving shells",async()=>{
  const {housing}=await import(base+"enclosure-v122.js");
  assert.equal(data.exits.length,23);
  const mounts=JSON.parse(read("mounts.json"));
  for(const [kind,n,gap] of [["pod",15,3],["column",8,9]]) {
    const info=data[kind];
    const exits=data.exits.filter(e=>e.kind===kind);
    assert.equal(info.reserve_solids,2*n);
    assert.equal(info.leads.deck_gap_mm,gap);
    assert.equal(exits.length,n);
    const group=housing(binary(kind),true);
    assert.equal(group.children.length,n+3);
    assert.deepEqual(housing(binary(kind)).children.map(c=>c.name),["shell","lid"]);
    for(const [i,exit] of exits.entries()){
      const g=group.getObjectByName("exit-"+i).geometry;
      assert.ok(g.index.count>0 && g.index.array.every(j=>j<g.attributes.position.count));
      g.computeBoundingBox();
      const bounds=g.boundingBox;
      for(let k=0;k<3;k++){
        const lo=bounds.min.getComponent(k)*1000, hi=bounds.max.getComponent(k)*1000;
        assert.ok(Math.max(Math.abs(lo),Math.abs(hi))<=info.envelope_mm[k]/2+.001);
        for (const p of [exit.start,exit.end]) assert.ok(lo-.001<=p[k]&&hi+.001>=p[k],exit.id);
      }
      assert.equal(exit.radius,exit.diameter*2);
    }
    const matches=Object.keys(mounts).filter(key=>mounts[key]===kind);
    assert.equal(matches.length,kind==="pod"?4:2);
    const half=info.envelope_mm.map(v=>v/2000);
    for(const key of matches)assert.deepEqual(replay.parts[key][4],kind==="pod"?half:[half[2],half[0],half[1]]);
  }
});

test("Blender review preserves 41 lift positions, 16 optical axes and all nine trial links",async()=>{
  const {assembledPods}=await import(base+"enclosure-v122.js");
  assert.equal(wiring.optics.length,16);
  for (const fleet of [false,true]) {
    const rig=assembledPods(binary("pod"),wiring.optics,fleet);
    assert.equal(rig.axes.children.length,fleet?16:4);
    for(let frame=1;frame<=41;frame++){
      rig.setFrame(frame);
      for(const pad of rig.pads)assert.ok(Math.abs((pad.position.z+.114)*1000-(114+.5*(frame-1)))<1e-5);
      for(const neck of rig.necks)assert.ok(Math.abs(neck.position.z-.001*neck.scale.z-.038)<1e-6);
    }
  }
  assert.equal(data.blender.scenes,11);
  assert.equal(data.blender.channels,21);
  assert.deepEqual(data.scenes.map(r=>r.scene),[3,4,5,6,7,8,9,10,11]);
  assert.equal(data.scenes.reduce((s,r)=>s+r.frames,0),15261);
  assert.equal(data.scenes.reduce((s,r)=>s+r.samples,0),76285);
  assert.equal(data.peakCounts,6402);
  for(const row of data.scenes) {
    const c=replay.cases[row.site];
    assert.deepEqual([row.frames,row.shift,row.block,row.passed],[c.frames,c.shift,c.obstruction,c.passed]);
    assert.equal(row.events.length,Number(c.unsupportedMs>0));
  }
  assert.deepEqual(data.scenes[6].events,[{t:55.151,nearest_frame:1104}]);
});
