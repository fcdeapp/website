/* eslint-disable @typescript-eslint/no-require-imports -- local release verification */
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync, readdirSync}=require("node:fs");
const {join}=require("node:path");
const {gunzipSync}=require("node:zlib");
const {createHash}=require("node:crypto");
const base=join(__dirname,"../../../../public/modular-robot");
const folder=join(base,"journey/hardware1226");
const info=JSON.parse(readFileSync(join(folder,"review.json")));
const sha=b=>createHash("sha256").update(b).digest("hex");
test("R1 drawings and meshes match each other and the review receipt",async()=>{
 const {decodeAssemblyMesh}=await import(join(base,"assembly-viewer.js"));
 const release=JSON.parse(readFileSync(join(base,"journey/v1225/release.json")));
 assert.equal(info.revision,"1.2.25-R1");assert.equal(release.hardwareReview,info.revision);
 assert.deepEqual(info,JSON.parse(readFileSync(join(__dirname,"../_data/hardware-r1.json"))));
 assert.equal(info.orderReleased,false);assert.equal(info.motionTest,false);
 assert.equal(Object.keys(info.views).length,7);
 const allow=new Set(["review.json","frame_io.webp","hold_io.webp"]);
 for(const [id,m] of Object.entries(info.views)){
    assert.match(id,/^(carrier|pod|joint|under|box|wiring|pickup)$/);
    const bin=id+".bin",poster=id+".webp";
    allow.add(bin);allow.add(poster);
    const bytes=readFileSync(join(folder,bin));
    assert.equal(bytes.length,m.bytes);assert.equal(sha(bytes),m.sha256);
    assert.equal(sha(readFileSync(join(folder,poster))),m.poster);
    const raw=gunzipSync(bytes);
    const {metadata,groups}=decodeAssemblyMesh(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
    assert(metadata.scale<.00002&&groups.length>1);
    for(const {positions,normals,indices} of groups){
      assert.equal(positions.length,normals.length);
      assert.equal(indices.length%3,0);
      assert(indices.every(n=>n*3<positions.length));
    }
 }
 assert.deepEqual(readdirSync(folder).sort(),Array.from(allow).sort());
 for(const file of allow)assert.equal(sha(readFileSync(join(folder,file))),release.files["journey/hardware1226/"+file].sha256);
});
test("R1 static checks do not change run counts and disclose load and observation limits",()=>{
 const {fit,electronics,visibility,structural}=info;
 assert.equal(fit.pickupGap+fit.clearance,fit.lift);
 assert.deepEqual([fit.paired,fit.before,fit.after,fit.extra],[22,14,0,4]);
 assert.deepEqual(electronics.boards,["HOLD_IO","FRAME_IO"]);
 assert.equal(electronics.channels,2*18);
 assert.equal(electronics.bends,2*12);
 assert.equal(visibility.baseN,4*480);assert.equal(visibility.fanN,3*960);
 assert.equal(visibility.loaded,430);assert.equal(visibility.base,172);
 assert.equal(structural.assumedSupportN,Math.round(200*9.80665*.75*1.5/2));
 assert(structural.assumedSupportN>structural.jackLimitN);
});
