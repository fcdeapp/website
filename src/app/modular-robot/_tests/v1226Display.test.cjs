/* eslint-disable @typescript-eslint/no-require-imports -- Node, public render regression */
const test=require("node:test"),assert=require("node:assert/strict");
const {readFileSync:read}=require("node:fs");
const {join}=require("node:path");
const {createHash}=require("node:crypto");
const {gunzipSync,inflateSync}=require("node:zlib");
const root=join(__dirname,"../../../../public/modular-robot");
const code=s=>import(join(root,s+".js"));
const raw=f=>read(join(root,"journey",f));
const sha=b=>createHash("sha256").update(b).digest("hex");
const catalogue=JSON.parse(raw("v1225/items.json"));

test("Paved yard, access lobby, apron and lift well are a partition with no shared surface area",async()=>{
  const {yardOpenings,tileYard,loadingApron,transferBuilding}=await code("cargo-v1225");
  const {BAY,BERTH}=await code("transfer-v1225");
  const {ladderStation}=await code("move-v123");
  const T=await code("three.module.min");
  const xs=[7.70,...["06","07"].map(id=>ladderStation(new Uint8Array(inflateSync(raw("v125/ladder-"+id+".bin"))).buffer).loadX)];
  const area=([l,r,s,n])=>(r-l)*(n-s);
  const overlaps=(a,b)=>Math.min(a[1],b[1])-Math.max(a[0],b[0])>1e-7&&Math.min(a[3],b[3])-Math.max(a[2],b[2])>1e-7;
  const box=new T.BoxGeometry();
  const kit={paint:()=>new T.MeshBasicMaterial(),box:(parent,pos,size,mat,name)=>{
    const m=new T.Mesh(box,mat);m.position.fromArray(pos);m.scale.fromArray(size);m.name=name||"";parent.add(m);return m;
  }};
  for(const x of xs)for(const [site,lift] of Object.entries(catalogue.lifts))for(const method of ["lift","window","open"]){
    const end={method,lift,site},holes=yardOpenings(x,end),tiles=tileYard(x,holes);
    const bounds=tiles.concat(holes.map(q=>q.bounds));
    assert.ok(Math.abs(bounds.reduce((a,b)=>a+area(b),0)-1600)<1e-8);
    for(const [i,a] of bounds.entries()){
      assert.ok(area(a)>0);
      for(const b of bounds.slice(i+1))assert.ok(!overlaps(a,b),site);
    }
    const pit=holes.find(h=>h.name==="table-pit");
    assert.equal(pit,undefined);
    assert.ok(tiles.some(([a,b,c,d])=>a<x&&b>x&&c<BERTH&&d>BERTH),'intact ground where the table pit used to be');
    if(method!=="lift")continue;
    assert.ok(holes.some(h=>h.name==="shaft-pit"&&h.bounds[0]<BAY&&h.bounds[1]>BAY));
    const scene=new T.Scene();
    loadingApron({scene},kit,x,end);
    const move=transferBuilding({scene},kit,{ends:[end,end],x,dims:{y:.91}},0);
    move({side:0,z:0,cabin:0,x,doors:.2},false);scene.updateMatrixWorld(true);
    const floors=["cabin-floor","dock-apron","lobby-floor"].map(name=>{
      const b=new T.Box3().setFromObject(scene.getObjectByName(name));
      assert.ok(Math.abs(b.max.z)<1e-7,name+" top");
      return [b.min.x,b.max.x,b.min.y,b.max.y];
    });
    for(const [i,a] of floors.entries())for(const b of [...tiles,...floors.slice(i+1)])assert.equal(overlaps(a,b),false,site);
    // No room-mounted staging cradle under the crew-secured carrier.
    // v1225Wheels checks each moving cap, tray and liner interface on the actual load.
    for (const name of ["cradle-core","cradle-cap","table-pit"]) {
      assert.equal(scene.getObjectByName(name),undefined,name);
    }
    for(const name of ["service-pad","lobby-floor","dock-apron","cabin-floor"]){
      const surfaces=scene.getObjectsByProperty("name",name);
      assert.ok(surfaces.length>0,name);
      for(const m of surfaces)assert.ok(Math.abs(new T.Box3().setFromObject(m).max.z)<1e-7,name+" grade");
    }
  }
});

test("F042 finish only binds to W17KTA verified cabinet and the four exact state meshes",async()=>{
  const {coatingFor,productFile,productFinish,unpackFinishes}=await code("catalog-finish");
  const {coating}=await code("furniture-020");

  const inv=JSON.parse(raw("v124/catalog/index.json")).items;
  const item=inv.find(q=>q.id===42);
  assert.equal(item.sku,"W17KTA");
  assert.equal(coating.modelsChecked,100);
  assert.equal(Object.keys(coating.states).length,4);
  const before=inflateSync(raw("v124/catalog/42.bin"));
  const b=inflateSync(raw(productFile(42)));
  assert.equal(sha(before),coating.states.F042.base);
  const bin=u=>u.subarray(20+u.readUInt32LE(12));
  assert.equal(sha(bin(before)),sha(bin(b)));
  const opt=await coatingFor(b,{id:42,sku:item.sku});
  assert.deepEqual(opt.rgb,[51,53,56]);
  assert.equal(opt.grain,false);
  const original=unpackFinishes(Uint8Array.from(raw("v124/catalog/finish-la.bin")).buffer);
  const mk=(name,e)=>productFinish({name,pbrMetallicRoughness:{roughnessFactor:.42}},e);
  const m=mk(opt.name,opt);
  assert.equal(m.map,null);assert.equal(m.color.getHexString(),"333538");
  assert.equal(m.roughness,.43);assert.equal(m.metalness,.05);assert.equal(m.userData.coatingRevision,"0.20.0");
  assert.equal(mk("la_inox",original.la_inox).color.getHexString(),"abb0b4");
  for(const [key,row]of Object.entries(coating.states)){
    const bytes=raw("v126/"+key+".bin");
    assert.equal(sha(bytes),row.viewer);
    assert.deepEqual(await coatingFor(gunzipSync(bytes),{id:42,state:key,viewer:sha(bytes)}),opt);
  }
  await assert.rejects(coatingFor(before,{id:42}));
  await assert.rejects(coatingFor(b,{id:42,sku:"WF21T6001KP"}));
  for(const q of inv.filter(x=>x.id!==42)){
    assert.equal(productFile(q.id),"v124/catalog/"+q.id+".bin");
    assert.equal(await coatingFor(b,q),null);
  }
});

test("Wrong estate, old revision, swapped camera or altered source fingerprint fails closed",async()=>{
  const {exteriorData,exteriorFile}=await code("site-v060");
  const {gzipSync}=require("node:zlib");
  const signal=new AbortController().signal;
  const a="onebailey";
  for(const path of [exteriorFile("eunma"),"sites060/site-v060-onebailey.bin",exteriorFile(a,true)])
    await assert.rejects(exteriorData(()=>raw(path),a,signal));
  const u=gunzipSync(raw(exteriorFile(a))),n=u.readUInt32LE(0),h=JSON.parse(u.subarray(4,n+4));
  const altered=Buffer.from(u);altered[u.indexOf(h.source)]=h.source[0]==="1"?48:49;
  await assert.rejects(exteriorData(()=>gzipSync(altered),a,signal));
});
