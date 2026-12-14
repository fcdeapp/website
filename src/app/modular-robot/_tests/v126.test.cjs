/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {gunzipSync}=require("node:zlib");

const dir="../../../../public/modular-robot/";
const base=path.resolve(__dirname,dir,"journey/v126");
const read=name=>fs.readFileSync(path.join(base,name));
const unpack=name=>{
  const bytes=gunzipSync(read(name+".bin"));
  return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
};
const current=require("../_data/v126.json");
const {runs,matrix,ladder}=JSON.parse(read("trials.json"));
const catalog=JSON.parse(read("catalog.json"));

test("1.2.6 separates geometry, controller stops, cabin entry and deferred trials",()=>{
  assert.equal(current.version,"1.2.6");
  const dry=runs.filter(r=>r.goal==="car"&&!r.noise&&r.tyre==="dry");
  assert.equal(dry.length,60);
  assert.equal(dry.filter(r=>r.passed).length,21);
  assert.equal(dry.filter(r=>Math.min(...r.end)>=15).length,11);
  assert.equal(dry.filter(r=>r.end[0]<0).length,39);
  const rows=Object.values(matrix).flatMap(Object.values);
  assert.equal(rows.length,900);
  assert.equal(rows.filter(r=>r.status==="ROUTE").length,399);
  assert.equal(rows.filter(r=>r.deferred).length,354);
  assert.equal(Object.values(current.deferred).reduce((a,b)=>a+b),1738);
  const access=Object.values(current.sites).flatMap(s=>s.access);
  assert.equal(access.reduce((n,r)=>n+r.total,0),390);
  assert.equal(access.reduce((n,r)=>n+r.warnings,0),100);
  for(const [id,site] of Object.entries(current.sites)){
    const set=dry.filter(x=>x.site===id);
    assert.equal(site.dry,set.filter(x=>x.passed).length+"/"+set.length);
    assert.equal(site.route,Object.values(matrix[id]).filter(x=>x.status==="ROUTE").length);
  }
  assert.equal(runs.filter(x=>x.truck&&x.passed).length,85);
  for(const v of Object.values(ladder)){
    assert.equal(Object.keys(v).length,100);
    assert.equal(Object.values(v).filter(x=>x==="ENVELOPE").length,46);
  }
});

test("all 259 recordings decode and keep the original sample times and orientations",async()=>{
  const {record}=await import(dir+"study-v126.js");
  assert.equal(runs.length,259);
  assert.equal(runs.filter(r=>r.skin).length,232);
  runs.forEach((r,i)=>{
    const {h,timeline,poses,geom,duration}=record(unpack("run-"+i));
    assert.equal(duration,r.duration);
    assert.equal(Boolean(h.cargo),r.skin);
    if(r.skin)assert.equal(h.cargo.id,r.number);
    assert.ok(h.n>1&&h.item<h.nb&&geom.every(Number.isFinite));
    for(let j=1;j<h.n;j++)assert.ok(timeline[9*j]>timeline[9*(j-1)]);
    for(let j=0;j<poses.length;j+=7){
      assert.ok(Number.isFinite(poses[j]+poses[j+1]+poses[j+2]));
      const norm=poses[j+3]**2+poses[j+4]**2+poses[j+5]**2+poses[j+6]**2;
      assert.ok(Math.abs(norm-1)<.0001);
    }
  });
});

test("Drive models cover all 100 products, 147 configurations, seven vehicles and nine sites",async()=>{
  const {aerialModel}=await import(dir+"aerial-v126.js");
  assert.equal(new Set(catalog.products.filter(p=>p.primary).map(p=>p.id)).size,100);
  assert.equal(catalog.products.length,147);
  for(const p of catalog.products){
    const b=unpack(p.key),[v,i]=new Uint32Array(b,0,2);
    assert.equal(b.byteLength,8+10*v+4*i);
    assert.ok(p.width_mm>0&&p.depth_mm>0&&p.height_mm>0);
  }
  assert.equal(catalog.fleet.length,7);
  catalog.fleet.forEach((v,i)=>{
    for(const pose of ["transport","deployed"]){
      const b=unpack(pose+(i+1));
      const {draws,lo,hi}=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,new Uint32Array(b,0,1)[0])));
      assert.ok(draws.length>100);
      [0,2,1].forEach((axis,index)=>assert.ok(Math.abs(1000*(hi[axis]-lo[axis])-v[pose][index])<60));
    }
  });
  for(const id of Object.keys(current.sites)){
    const {scene,rise,width}=aerialModel(unpack("aerial-"+id));
    assert.ok(width>300&&rise>30);
    const geom=scene.children[0].geometry;
    assert.equal(geom.attributes.position.count,geom.attributes.color.count);
    assert.ok(geom.index.array.every(i=>i<geom.attributes.position.count));
    assert.ok(fs.existsSync(path.join(base,"site-"+id+".bin")));
  }
  assert.equal(unpack("seoul").byteLength>900*720*16,true);
});

test("metal, polyurethane and rubber stay distinct on the current pod and all hardware views exist",async()=>{
  const {assembly}=await import(dir+"study-v126.js");
  const pod=assembly(unpack("POD"),false,true);
  const materials=new Map(pod.children.map(x=>[x.material.name,x.material]));
  assert.ok(materials.get("shell").metalness>.6&&materials.get("hub").metalness>.9);
  assert.ok(materials.get("tyre").metalness<.1&&materials.get("rubber").roughness>.5);
  const {pins,links}=JSON.parse(read("hardware/wiring.json"));
  assert.equal(pins.length,688);
  assert.equal(links.length,436);
  const boards=new Set(pins.map(row=>row[0]));
  assert.equal(boards.size,7);
  for(const key of boards){
    assert.match(read("hardware/"+key+".svg").toString(),/^<svg/);
    assert.ok(read("hardware/"+key+".webp").length>1000);
  }
  assert.equal(fs.readdirSync(path.join(base,"studio")).filter(k=>k.endsWith(".webp")).length,61);
});
