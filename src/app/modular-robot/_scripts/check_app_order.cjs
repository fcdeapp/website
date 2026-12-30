/* eslint-disable @typescript-eslint/no-require-imports */
// Run with the deulso and backend directories as siblings of website, or pass the workspace root.
const assert=require("node:assert/strict");
const path=require("node:path");
const root=path.resolve(process.argv[2]||path.resolve(__dirname,"../../../../.."));
const app=path.join(root,"deulso");
require(path.join(app,"tests/register-typescript.cjs"));
const {estimateMove}=require(path.join(app,"src/api/deulsoApi.ts"));
const {getMoveWorkflow}=require(path.join(app,"src/api/moveWorkflow.ts"));
const {listen}=require(path.join(root,"backend/deulso/move/local.js"));
const orders=require("../_data/orders1232a.json");
const series=require("../_data/move1232a.json");
const {actual}=require("../_data/review1232.json");
const item={id:"box",category:"box",kind:"box",quantity:6,weightKg:9,lengthCm:48,widthCm:40,heightCm:34,
  label:"상자",weightSource:"user",weightEvidence:"measured",sizeSource:"measured"};
function checkCatalog(){
  const {buildingLookupEvidence}=require(path.join(app,"src/api/buildingLookup.ts"));
  const {PUBLIC_SITE_PARCELS:parcels}=require(path.join(root,"backend/deulso/move/building-hub.js"));
  const distances=require(path.join(root,"backend/deulso/move/route-distance-v127.json"));
  const folder=path.resolve(__dirname,"../../../../public/modular-robot/journey");
  const bytes=require("node:fs").readFileSync(path.join(folder,"v127/seoul.json"));
  assert.equal(require("node:crypto").createHash("sha256").update(bytes).digest("hex"),distances.sha256);
  const {routes}=JSON.parse(bytes);
  const sites=Object.keys(series.estates).sort();
  assert.deepEqual(sites,[...distances.sites].sort());
  assert.equal(sites.length,9);
  for(const site of sites){
    const building=series.estates[site].building;
    const key=building.replace(/동$/,"");
    assert.ok(parcels[site].buildingKeys.includes(key),site+" "+building);
    // Dummy unit for local address normalization only. No register request.
    const address=buildingLookupEvidence({complex:require("../_data/siteNames.ts").names[site][0],building,unit:"101"});
    assert.equal(address?.siteId,site);
    assert.equal(address.buildingName,building);
  }
  assert.equal(series.runs.length,72);
  for(const r of series.runs){
    const key=r.src+"__"+r.dst;
    assert.equal(routes[key].m,distances.directionalMeters[key],key);
  }
  const {products}=require(path.join(folder,"v126/catalog.json"));
  const byId=id=>products.find(p=>p.id===Number(id)&&p.primary);
  const dims=values=>values.sort((a,b)=>a-b);
  for(const load of series.loads.filter(l=>/^\d+$/.test(l.id))){
    const p=byId(load.id);
    // The bed travels on edge with its mattress in this test.
    const mattress=load.id==="3"?byId(10):null;
    const height=p.height_mm+(mattress?.height_mm??0);
    assert.deepEqual(dims([...load.size]),dims([p.width_mm,p.depth_mm,height]),load.id);
    assert.equal(load.kg,Math.round((p.mass_kg+(mattress?.mass_kg??0))*10)/10,load.id);
  }
  console.log("9 sites, 72 directional distances and 11 product loads matched");
}
async function main(){
  checkCatalog();
  const server=await listen({webOrigin:"http://127.0.0.1:4173"});
  try{
    const base="http://127.0.0.1:"+server.address().port;
    process.env.EXPO_PUBLIC_DEULSO_API_ORIGIN=base;
    const quote=await estimateMove({items:[item],distanceKm:8,originLabel:"압구정 현대",destinationLabel:"방배그랑자이",scanMode:"manual"});
    assert.equal(quote.mode,"simulation_only");
    assert.equal(quote.modelSource,"development_server");
    assert.equal(quote.estimateOnly,true);
    assert.deepEqual([quote.distanceKm,quote.lowPriceKrw,quote.highPriceKrw,quote.boxes.medium],[8,192000,257000,6]);
    assert.equal(quote.reviewRequired,false);
    const flow=getMoveWorkflow(quote);
    const data=await flow.read();
    assert.equal(data.workflowState.units.length,item.quantity);
    await flow.packing(true);
    await flow.pairing(flow.demoPairing.robotId,flow.demoPairing.pairingCode);
    const check=await flow.checkout(["packed","staging"]);
    assert.equal(check.safety.paymentEnabled,false);
    assert.equal(check.safety.actualDispatch,false);
    for(const order of [orders.moving,orders.complete]){
      const {src,dst,load,place}=order.run;
      assert.deepEqual([src,dst],["apgujeong","bangbae_grand_xi"]);
      assert.equal(order.units,item.quantity);
      assert.equal(order.kg,item.quantity*item.weightKg);
      assert.equal(load,`SCAN-${item.lengthCm*20}x${item.widthCm*10}x${item.heightCm*30}-${order.kg}`);
      const model=series.loads.find(x=>x.id==="BOX_M");
      assert.equal(model.kg,order.kg);
      assert.equal(load,`SCAN-${model.size.join("x")}-${model.kg}`);
      assert.deepEqual(place,[src,dst].map(k=>series.estates[k].building));
      assert.deepEqual(actual[src+"/"+dst].lifts,[src,dst].map(k=>{
        const l=series.lifts[k];return [l.door,l.depth,l.width];
      }));
    }
    console.log(JSON.stringify({distanceKm:quote.distanceKm,low:quote.lowPriceKrw,high:quote.highPriceKrw,
      units:data.workflowState.units.length,estimated:quote.estimatedPriceKrw,boxes:quote.boxes,eta:quote.etaMinutes}));
  }finally{server.close();server.closeAllConnections()}
}
main().catch(error=>{console.error(error);process.exitCode=1});
