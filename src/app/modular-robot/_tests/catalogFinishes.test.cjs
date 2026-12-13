/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {createHash}=require("node:crypto");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const {inflateSync}=require("node:zlib");

const assets="../../../../public/modular-robot/";
const file=name=>readFileSync(resolve(__dirname,assets,"journey/v124/catalog",name));
const json=key=>JSON.parse(file(key+".json"));
const binary=buf=>buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length);
const {items,targets}=json("index");
function product(item) {
  const buf=inflateSync(file(item.id+".bin"));
  assert.equal(createHash("sha256").update(buf).digest("hex"),item.glb_sha256);
  return {bytes:binary(buf),doc:JSON.parse(buf.subarray(20,20+buf.readUInt32LE(12)))};
}

test("all 100 products retain the material of each CAD part and only use its own swatch",async()=>{
  const {packName,unpackFinishes,panelJoints}=await import(assets+"catalog-finish.js");
  const packs=new Map(),textures=new Set(),plain=new Set();
  assert.equal(items.length,100);
  for(const item of items) {
    const {doc}=product(item);
    const nodes=doc.nodes.filter(n=>n.mesh!=null);
    assert.equal(nodes.length,item.count);
    for(const {mesh,extras} of nodes) {
      const prim=doc.meshes[mesh].primitives[0];
      const {name}=doc.materials[prim.material];
      assert.equal(name,extras.material);
      const key=packName(name);
      if(!packs.has(key))packs.set(key,unpackFinishes(binary(file("finish-"+key+".bin"))));
      const row=packs.get(key)[name];
      assert.ok(row?.family,name);
      if(row.png) {
        if(!textures.has(name)){
          assert.equal(Buffer.from(row.png.subarray(0,8)).toString("hex"),"89504e470d0a1a0a");
          assert.equal(Buffer.from(row.png.subarray(-8,-4)).toString(),"IEND");
          assert.equal(row.rgb.length,3);
          assert.ok(row.roughness>=0&&row.roughness<=1);
          textures.add(name);
        }
      }else plain.add(name);
    }
    const panels=panelJoints(doc);
    for(const index of new Set(panels.map(p=>p.mesh))) {
      assert.equal(panels.filter(p=>p.mesh===index).length,nodes.filter(p=>p.mesh===index).length);
    }
  }
  assert.equal(textures.size,270);
  assert.deepEqual([...plain].sort(),["PA_design","steel_design"]);
});

test("034 has two ivory doors and two beige drawers, with metal finishes and 4 mm joints",async()=>{
  const {unpackFinishes,panelJoints}=await import(assets+"catalog-finish.js");
  const {productGeometry}=await import(assets+"catalog-v123.js");
  const {Texture}=await import(assets+"three.module.min.js");
  const item=items.find(i=>i.id===34);
  const {bytes,doc}=product(item);
  const finishes=new Map(Object.entries(unpackFinishes(binary(file("finish-fr.bin")))));
  for(const [name,finish] of finishes) {
    finish.map=new Texture();
    finish.map.name=name;
  }
  const model=productGeometry(bytes,item.origin_mm,finishes);
  assert.equal(model.children.reduce((n,m)=>n+m.count,0),234);
  const faces=panelJoints(doc);
  assert.equal(faces.length,4);
  assert.equal(faces[1].lo[0]-faces[0].hi[0],4);
  assert.equal(faces[0].lo[2]-faces[2].hi[2],4);
  assert.equal(faces[2].lo[2]-faces[3].hi[2],4);
  for(const [i,face] of faces.entries()){
    const {geometry,material}=model.children[face.mesh];
    assert.equal(material.name,i<2?"fr_white":"fr_beige");
    assert.equal(material.color.getHexString(),i<2?"edeadf":"cabeaa");
    assert.equal(material.map.name,material.name);
    assert.equal(material.roughness,.43);
    assert.ok(material.metalness>0&&material.clearcoat>0);
    assert.deepEqual([...geometry.getAttribute("jointBounds").array],face.edges);
  }
});

test("all nine rendered doorway assemblies match the sweep bounds and obstruction IDs",()=>{
  const sites=targets.filter(t=>t.kind==="door");
  assert.equal(sites.length,9);
  for(const {key} of sites) {
    const {boxes,trials}=json(key);
    const {rows,shapes,meshes}=json(key+"-opening");
    assert.equal(boxes.length,rows.length);
    for(const [i,[name,center,half,rotation]] of rows.entries()){
      const size=half.map((_,j)=>half.reduce((s,h,k)=>s+h*Math.abs(rotation[3*j+k]),0));
      assert.ok([...center,...size].every((v,k)=>Math.abs(v-boxes[i][k])<1e-5),key+" "+name);
      if(shapes[name]>0)assert.ok(meshes[shapes[name]-1]);
    }
    for(const trial of trials)if(trial.obstacle)assert.equal(rows[trial.object_index][0],trial.obstacle);
  }
});
