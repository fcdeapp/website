/* eslint-disable @typescript-eslint/no-require-imports -- Node's CommonJS test runner. */
const {test} = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const crypto = require("node:crypto");
const summary = require("../_data/electronics-v121.json");
const sources = require("../_data/electronics-sources-v121.json");
const assets = path.resolve(__dirname,"../../../../public/modular-robot");
const sourceDir = path.resolve(process.env.DEULSO_SOURCE||path.resolve(assets,"../../../../modular-robot"),"electronics/v1.2.1");
const read = name => fs.readFileSync(path.join(assets,"electronics/v121",name));
const json = name => JSON.parse(read(name));

test("v1.2.1 electronics reviews match the read-only inputs and publish display assets only",()=>{
  for (const [name,sha] of Object.entries(sources)) {
    const bytes=fs.readFileSync(path.join(sourceDir,name));
    assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"),sha,name);
  }
  assert.equal(summary.version,"1.2.1");
  assert.equal(summary.validated,false);
  assert.equal(summary.samples,73855);
  assert.equal(summary.vectors,32);
  assert.equal(summary.peakCounts,7467);
  const views=["pod","fleet","service","horizontal","upright"];
  const whitelist=["pod.bin","column.bin","mounts.json","wiring.json",...views.map(v=>"view-"+v+".webp")];
  for(const [key,b] of Object.entries(summary.boards)) {
    assert.equal(b.erc+b.drc+b.parity+b.unconnected,0);
    assert.ok(b.netlist_matches_pinmap_and_ipc);
    const svg=read(key+".svg").toString();
    assert.match(svg,/^<svg/);
    assert.doesNotMatch(svg,/href=|<script|<image|<foreignObject|\/Users\/|javascript:/i);
    whitelist.push(key+".webp",key+".svg");
  }
  assert.deepEqual(fs.readdirSync(path.join(assets,"electronics/v121")).sort(),whitelist.sort());
  for(const name of whitelist.filter(name=>name.endsWith(".webp")))assert.equal(read(name).toString("ascii",8,12),"WEBP");
});

test("contact IDs retain board scope, common pins, encoder A/B ordering and signal mappings",()=>{
  const {contacts,system,simulation}=json("wiring.json");
  assert.equal(contacts.length,summary.contacts);
  assert.equal(new Set(contacts.map(row=>row[1])).size,320);
  assert.equal(system.length,60);
  assert.equal(simulation.length,94);
  for(const [mode,count] of [["A",224],["C",240]])assert.equal(contacts.filter(r=>r[0].includes(mode)).length,count);
  for(const [id,count] of [["pod",192],["encoder",64],["carrier",64]]) {
    const rows=contacts.filter(row=>row[1].includes("/"+id+"/"));
    assert.equal(rows.length,count);
    assert.equal(new Set(rows.map(r=>r[2])).size,summary.boards[id].nets);
    assert.equal(new Set(rows.map(r=>r[1].split("/")[0])).size,summary.boards[id].boards);
  }
  for(let i=0;i<4;i++) {
    const find=pin=>contacts.find(r=>r[1]==="P"+i+"/encoder/J3."+pin);
    assert.equal(find(8)[2],"RA_3V3");
    assert.equal(find(7)[2],"RB_3V3");
  }
  assert.equal(simulation.filter(r=>r[0]==="C"&&r[1]==="actuator").length,14);
  assert.equal(simulation.filter(r=>r[0]==="C"&&r[1]==="sensor").length,18);
});

test("service meshes and closed housings fit all six recorded envelopes",async()=>{
  const {housing}=await import("../../../../public/modular-robot/enclosure-v121.js");
  const replay=JSON.parse(fs.readFileSync(path.join(assets,"journey/v121/replay.json")));
  const mounts=json("mounts.json");
  assert.equal(replay.parts.length,summary.blender.C_geometry_references);
  assert.equal(replay.cases.bangbae_grand_xi.frames,summary.blender.C_frames);
  for (const kind of ["pod","column"]) {
    const data=new Uint8Array(read(kind+".bin")).buffer;
    const shell=housing(data,true);
    assert.deepEqual(shell.children.map(p=>p.name),["shell","lid","pcb"]);
    assert.deepEqual(housing(data).children.map(p=>p.name),["shell","lid"]);
    const half=summary[kind].envelope_mm.map(v=>v/2000);
    for(const mesh of shell.children) {
      const g=mesh.geometry;
      g.computeBoundingBox();
      for(let i=0;i<3;i++) {
        assert.ok(g.boundingBox.min.getComponent(i)>=-half[i]-1e-7);
        assert.ok(g.boundingBox.max.getComponent(i)<=half[i]+1e-7);
      }
      assert.ok(g.index.count>0 && g.index.count%3===0);
      assert.ok(g.index.array.every(j=>j<g.attributes.position.count));
    }
    const matching = Object.keys(mounts).filter(i=>mounts[i]===kind);
    assert.equal(matching.length,kind==="pod"?4:2);
    for(const i of matching) assert.deepEqual(replay.parts[i][4],kind==="pod"?half:[half[2],half[0],half[1]]);
  }
});
