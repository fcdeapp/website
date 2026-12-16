/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const {createHash}=require("node:crypto");
const {readFileSync}=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const {test}=require("node:test");
const {gunzipSync}=require("node:zlib");
const sites=require("../_data/sites057.json");
const pinned=require("../_scripts/sources_sites057.json");
const baseline=require("../_data/v126.json");

test("all nine verified site archives provide decodable exterior views alongside earlier trials", async()=>{
  const publicDir="../../../../public/modular-robot/";
  const {assembly}=await import(publicDir+"study-v126.js");
  assert.equal(sites.version,"0.5.7");
  assert.deepEqual(Object.keys(sites.sites).sort(),Object.keys(baseline.sites).sort());
  function checkGeometry(id,{asset,assetSha256},minimum){
    assert.equal(asset,"site-v057-"+id);
    const packed=readFileSync(path.join(__dirname,publicDir,"journey/sites057",asset+".bin"));
    assert.equal(createHash("sha256").update(packed).digest("hex"),assetSha256);
    const bytes=gunzipSync(packed);
    const model=assembly(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),true);
    const {min,max}=model.userData.bounds;
    assert.ok(max.x-min.x>minimum && max.y-min.y>minimum && max.z>min.z, id);
    assert.ok(model.children.reduce((faces,mesh)=>faces+mesh.count*mesh.geometry.index.count/3,0)>1000, id);
  }
  for(const [id,site] of Object.entries(sites.sites)){
    const {asset,assetSha256,views=[],...source}=site;
    const {views:sourceViews=[],...expected}=pinned.sites[id];
    assert.deepEqual(source,expected);
    checkGeometry(id,site,id==="hannam"?140:300);
    assert.deepEqual(views.map(({asset,assetSha256,...view})=>view),sourceViews);
    for(const view of views)checkGeometry(id+"_"+view.id,view,300);
  }
});
