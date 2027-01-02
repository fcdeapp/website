/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const test=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync:read}=require("node:fs");
const {resolve}=require("node:path");
const {gunzipSync}=require("node:zlib");
const {createHash}=require("node:crypto");
const ts=require("typescript");
const base=resolve(__dirname,"../../../../public/modular-robot");
const data=name=>read(resolve(base,name));
const sha=b=>createHash("sha256").update(b).digest("hex");
async function moduleFor(name){
  const code=read(resolve(__dirname,"../detail/"+name+".ts"),"utf8");
  const {outputText}=ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}});
  return import("data:text/javascript;base64,"+Buffer.from(outputText).toString("base64"));
}

test("One manual transport set keeps the four pod, H1 and R2 parts and no automatic rigging", async()=>{
  const {items,priceList}=await moduleFor("currentQuote");
  assert.equal(items.length,new Set(items.map(i=>i.id)).size);
  const q=priceList(), use=id=>q.lines.find(r=>r.id===id);
  assert.deepEqual(["P01","P02","P03","P05","P06","P08","F01","F02","F04","H04"].map(id=>use(id).need),[8,16,8,8,4,8,2,2,4,2]);
  assert.deepEqual(q.lines.filter(i=>i.group===4).map(r=>r.need),[1,4,4,4,4,8,4,1,1]);
  assert.equal(use("P03").krw,null);
  assert.equal(use("H04").model,"NFP-42GP-775-EN");
  assert.doesNotMatch(items.map(i=>i.model).join(" "),/DF-1|powered strap|tilt motor|MaixSense/i);
  const boards=4+2, headers=12*boards;
  assert.deepEqual(q.lines.filter(r=>r.id.startsWith("E")).slice(0,9).map(r=>[r.need,r.buy]),[
    [headers,100],[headers,80],[headers*4,300],[boards*18,108],[boards*18,108],[2*18,36],[4*8,32],[4*6,24],[4*4,16]
  ]);
  for(const r of q.lines){
    if(r.basis==="open"){
      assert.equal(r.krw,null);assert.equal(r.total,null);
    }else{
      assert.ok(r.krw>0);assert.match(r.url,/^https:\/\//);
      assert.ok(r.buy>=r.need&&r.buy>=(r.minimum||1));assert.equal(r.buy%(r.lot||1),0);
    }
  }
});

test("The dated sheet separates listed, indexed, shipping and missing amounts across both languages",async()=>{
  const {priceList,checked,quoteCsv}=await moduleFor("currentQuote");
  assert.equal(checked,"2026-12-22");
  const q=priceList();
  const listing=[90.51*8*1427.52,3200*16,9.95*2*1427.52,165*100,66*80,33*300,54800*2,136500,539000,792000,2*60*1427.52/1.0707];
  assert.equal(q.listing,listing.map(n=>Math.round(n)).reduce((x,y)=>x+y));
  assert.equal(q.index,12235); assert.equal(q.shipping,26000);
  assert.equal(q.open,28);assert.equal(q.unfilled,28);
  assert.equal(q.total,2920253);
  const edits={R01:"90000",P02:"54000",P03:"",R04:"-900",H04:"10000000000"};
  const updated=priceList(edits);
  assert.equal(updated.published,q.total);assert.equal(updated.unfilled,27);
  assert.equal(updated.total,q.total+90000+54000-51200);
  assert.equal(priceList({R03:"0"}).unfilled,27);
  assert.equal(priceList().total,q.total);
  for(const english of [true,false]){
    const csv=quoteCsv(english,edits,{date:"2027-01-02",krw:1331.45});
    assert.equal(csv.charCodeAt(0),65279);
    const lines=csv.split("\r\n");
    assert.equal(lines.length,q.lines.length+5);
    const row=id=>lines.find(s=>s.includes('","'+id+'","')).slice(1,-1).split('","');
    assert.deepEqual(row("R01").slice(13,16),english?["","67.6","67.6"]:["","90000","90000"]);
    assert.deepEqual(row("P02").slice(13,16),english?["38.45","40.56","40.56"]:["51200","54000","54000"]);
    assert.deepEqual(row("P03").slice(13,16),["","",""]);
    assert.equal(/KRW"|KRW,/.test(lines[0]),false);
  }
});

test("All transport dry-fit steps link to priced or open parts, CAD meshes, and real posters",async()=>{
  const {items}=await moduleFor("currentQuote"),{steps,chapters}=await moduleFor("transportSteps");
  const {decodeAssemblyMesh}=await import(resolve(base,"assembly-viewer.js"));
  const views=JSON.parse(data("journey/assembly-r2/views.json")).views;
  assert.equal(steps.length,21);assert.equal(chapters.length,5);
  assert.equal(new Set(steps.map(i=>i.view)).size,steps.length);
  assert.deepEqual(new Set(steps.flatMap(i=>i.ids)),new Set(items.filter(i=>i.group!==5).map(i=>i.id)));
  assert.deepEqual(new Set(steps.filter(s=>s.view.startsWith("T-")).map(s=>s.view.slice(2))),new Set(Object.keys(views)));
  for(const s of steps){
    assert.ok(chapters[s.group]);
    for(const pair of [s.title,s.action,s.check]){assert.equal(pair.length,2);assert.ok(pair.every(x=>x.trim()))}
    const id=s.view.slice(2),r1=s.view.startsWith("R1-"),r2=s.view.startsWith("T-");
    const path=r1?"journey/hardware1226/"+s.view.slice(3):r2?"journey/assembly-r2/"+id:"assembly-guide/"+s.view;
    const mesh=gunzipSync(data(r1||r2?path+".bin":"assembly-guide/scene-"+s.view+".bin.gz"));
    const poster=data(path+".webp");
    assert.equal(poster.toString("ascii",8,12),"WEBP");assert.ok(poster.length>2600);
    if(r2){assert.equal(sha(mesh),views[id].meshSha256);assert.ok(views[id].parts>0)}
    const decoded=decodeAssemblyMesh(mesh.buffer.slice(mesh.byteOffset,mesh.byteOffset+mesh.length));
    assert.ok(decoded.groups.length>1);assert.ok(decoded.metadata.scale<.0001);
    for(const g of decoded.groups){
      assert.ok(g.indices.length>0&&g.positions.length%3===0);
      assert.ok(g.indices.every(i=>i<g.positions.length/3));
    }
  }
});

test("Two fixed band paths per load are dimensioned between anchors, not as a closed five metre loop",async()=>{
  const {profiles}=await import(resolve(base,"manual-profiles.js"));
  const {items}=await moduleFor("currentQuote");
  const belt=items.find(i=>i.id==="F01");
  assert.equal(belt.need,2);assert.match(belt.model,/LS-ZG-10202 · 25 mm × 6 m/);
  const spans=[];
  for(const {bands} of Object.values(profiles)){
    assert.equal(bands.length,2);
    for(const {path} of bands){
      const over=path.slice(1).reduce((sum,[y,z],i)=>sum+Math.hypot(y-path[i][0],z-path[i][1]),0);
      const loopFloor=over+Math.abs(path[0][0]-path.at(-1)[0]);
      spans.push({over,loopFloor});
      assert.ok(over>0&&over<6);
    }
  }
  assert.equal(spans.length,22);
  assert.equal(Math.max(...spans.map(s=>s.over)).toFixed(2),"4.49");
  assert.ok(Math.max(...spans.map(s=>s.loopFloor))>5.36);
});
