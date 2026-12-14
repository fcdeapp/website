/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync,existsSync}=require("node:fs");
const {resolve}=require("node:path");
const assets="../../../../public/modular-robot/";
const web=resolve(__dirname,assets,"journey");
const read=(name)=>JSON.parse(readFileSync(resolve(web,name+".json")));
const cases=read("v125/replay").cases;

test("every apartment solid, supplemental pane and catalog doorway has a scheduled finish",async()=>{
  const {architecturalMaterial}=await import(assets+"surfaces.js");
  let count=0;
  for(const site of Object.keys(cases)){
    const room=read("v125/"+site);
    const {floors}=read("v125/"+site+"-surfaces");
    const schedule=read("v125/"+site+"-finishes");
    const {palette,windows,byId}=schedule;
    const rows=[...room.walls,...room.doors,...floors,...windows.rows];
    assert.deepEqual(Object.keys(byId),rows.map(r=>r[0]));
    count+=rows.length;
    for(const [id] of [...rows,...read("v124/catalog/"+site+"-opening").rows]){
      assert.ok(Object.hasOwn(palette,byId[id]),site+" "+id);
    }
    for(const index of Object.values(windows.shapes))assert.ok(index===-1||windows.meshes[index-1]);
    assert.ok(palette[schedule.floor]);
    assert.ok(palette.glass&&palette.aluminum);
    for(const [id,[color,rough,metal,file,span,,alpha]] of Object.entries(palette)) {
      const mat=architecturalMaterial(schedule,id);
      assert.equal(mat.color.getHexString(),color.slice(1).toLowerCase());
      assert.equal(mat.roughness,rough);
      assert.equal(mat.metalness,metal);
      assert.equal(mat.opacity,alpha);
      assert.ok(span>0);
      if(file)for(const suffix of ["","_rough","_nor_gl"]){
        assert.ok(existsSync(resolve(web,"materials",file+suffix+".webp")),file+suffix);
      }
      if(/^(glass|glass48|laminated_interlayer)$/.test(id)){
        assert.ok(mat.transparent&&!mat.depthWrite&&alpha<.5&&mat.isMeshPhysicalMaterial);
      } else assert.ok(!mat.transparent&&mat.depthWrite);
      mat.dispose();
    }
    const intro=readFileSync(resolve(web,"v125/renders",site+"-start.webp"));
    assert.equal(intro.toString("ascii",8,12),"WEBP");
    assert.equal(intro.readUInt32LE(4)+8,intro.length);
    const extended=intro.toString("ascii",12,16)==="VP8X";
    assert.equal(extended?intro.readUIntLE(24,3)+1:intro.readUInt16LE(26)&16383,2000);
    assert.equal(extended?intro.readUIntLE(27,3)+1:intro.readUInt16LE(28)&16383,720);
  }
  assert.equal(count,50754);
});

test("source swatches distinguish flooring, glass, gaskets, and door hardware",()=>{
  const eunma=read("v125/eunma-finishes"),one=read("v125/onebailey-finishes");
  assert.equal(eunma.palette.oak[0],"#b58b62");
  assert.equal(one.palette.oak[0],"#bca483");
  assert.equal(eunma.byId["eunma:unit:window_glazing:E2_00608@0"],"glass");
  assert.equal(eunma.byId["eunma:unit:anti_slip:B46INPAD00@0"],"epdm");
  assert.equal(one.byId["W2_01037"],"glass");
  assert.equal(one.byId["D41_05_jamb_L_000"],"steel");
  assert.equal(one.byId["R46_hall_1_tread"],"rubber");
  assert.equal(one.byId["R46_hall_1_core"],"aluminum");
  assert.equal(read("v125/olympic-finishes").floor,"laminate");
  assert.ok(Object.values(one.byId).includes("porcelain"));
  assert.ok(Object.values(one.byId).includes("wallpaper"));
});

test("only successful standard runs count toward the simulated crossing median",()=>{
  const times=Object.values(cases).filter(c=>c.passed).map(c=>c.rear.toFixed(2)).sort((a,b)=>a-b);
  assert.deepEqual(times,["81.81","96.01","104.81"]);
  for(const [site,run] of Object.entries(read("v125/compact/replay").cases)) {
    assert.ok(run.passed&&run.rear>0);
    assert.equal(cases[site].rear,null);
  }
});
