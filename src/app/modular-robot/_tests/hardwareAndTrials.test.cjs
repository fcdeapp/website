/* eslint-disable @typescript-eslint/no-require-imports -- Node tests of the published views */
const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {createRequire} = require("node:module");
const ts = require("typescript");
const React = require("react");
const {renderToStaticMarkup} = require("react-dom/server");

function compile(file, imports = {}) {
  const path = join(__dirname, "..", file);
  const local = createRequire(path);
  const {diagnostics, outputText} = ts.transpileModule(readFileSync(path,"utf8"), {
    compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
    reportDiagnostics:true,
  });
  assert.deepEqual(diagnostics,[]);
  const mod = {};
  new Function("require","exports",outputText)(name=>{
    if (name.endsWith(".module.css")) return {default:{}};
    if (name.endsWith(".json")) return {default:local(name)};
    if (name==="next/image") return {default:()=>null};
    return imports[name] ?? local(name);
  },mod);
  return mod;
}

const render = (component,props) => renderToStaticMarkup(React.createElement(component,props));
const {CurrentHardware,CurrentCost,partsEstimate} = compile("detail/CurrentHardware.tsx",{
  "../_components/exchange":compile("_components/exchange.tsx"),
});
const {default:Picker,trialFromLink,latestTrial} = compile("_components/TrialVersion.tsx");

test("the hardware view keeps the scope note and the current estimate without historical amounts",()=>{
  for (const en of [false,true]) {
    const html=render(CurrentHardware,{en});
    assert.match(html,en?/Renders show the short assembly frame/:/렌더는 조립을 검토하기 위한 짧은 시험틀입니다/);
    assert.doesNotMatch(html,/DEULSO · v|0[12] · (구동|감지|Drive|Sensing)/);
    const cost=render(CurrentCost,{en});
    assert.match(cost,/data-estimate-won="10750000"/);
    assert.equal((cost.match(/type="checkbox"/g)||[]).length,2);
    assert.doesNotMatch(cost,/12월 23일|23 Dec baseline|10,544,947|5,021,601|5,227,585/);
  }
});

test("the selected price follows all four H1 and laser combinations",()=>{
  assert.deepEqual(partsEstimate(true,false),{subtotal:10750931,rounded:10750000});
  assert.deepEqual(partsEstimate(true,true),{subtotal:11199004,rounded:11200000});
  assert.equal(partsEstimate(false,false).rounded,8350000);
  assert.equal(partsEstimate(false,true).rounded,8800000);
});

const series=compile("_data/moveSeries.ts");
const labels=compile("_data/furnitureLabels.ts");
const furniture=compile("_data/furniture.ts",{"./furnitureLabels":labels,"./moveSeries":series});
const catalog=compile("_components/LoadCatalog.tsx",{
  "../_data/furniture":furniture,"../_data/furnitureLabels":labels,
});
const {LoadPicker}=compile("_components/Move1230.tsx",{
  "../_data/moveSeries":series,"../_data/siteNames":compile("_data/siteNames.ts"),
  "./Shipment":{},"./MoveControls":{},"./RecordSensors":{},"./sceneModule":{},"./LoadCatalog":catalog,
});
const {runs,loads}=series.getSeries(series.latest);

test("the picker lists all 100 products plus 3 sets while keeping the 13 preflight loads intact",()=>{
  const {allItems,products,stripItems}=furniture;
  assert.equal(products.length,100);
  assert.deepEqual(products.map(i=>i.model.id).sort((a,b)=>a-b),Array.from({length:100},(_,i)=>i+1));
  assert.equal(allItems.length,103);
  assert.equal(new Set(allItems.map(i=>i.id)).size,103);
  assert.deepEqual(new Set(stripItems),new Set(allItems));
  assert.deepEqual(stripItems.filter(i=>i.load).map(i=>i.load),loads);
  assert.equal(loads.length,13);
  assert.equal(products.filter(i=>!i.load).length,90);
  assert.equal(products.filter(i=>i.model.mass_is_estimate).length,6);
  for (const {src,dst,load} of runs) assert.equal(furniture.defaultChoice(src,dst).load.id,load);
  const {src:from,dst:to}=runs[0];
  const selected=furniture.defaultChoice(from,to);
  for (const en of [false,true]) {
    const html=render(LoadPicker,{en,from,to,selected});
    assert.ok(html.includes('data-move-edition="'+series.latest+'"'));
    assert.equal((html.match(/data-item-choice=/g)||[]).length,103);
    assert.equal((html.match(/aria-pressed="true"/g)||[]).length,1);
    assert.doesNotMatch(html,/data-choose-edition|data-previous-method|v1\.2\.30|이전 시험 기록|Earlier trials/);
    assert.match(html,/data-preflight-summary/);
  }
});

test("each v0.27.0 configuration has the release image, a bilingual label and its own mass and dimensions",()=>{
  const {createHash}=require("node:crypto");
  const digest=createHash("sha256");
  const {products,statesFor,withState,stateName,preview}=furniture;
  const states=products.flatMap(item=>statesFor(item).map(model=>{
    const selected=withState(item,model.key);
    assert.equal(selected.model,model);
    assert.equal(selected.load,model.primary?item.load:undefined);
    assert.equal(withState(selected,item.model.key),item);
    assert.ok(stateName(model,false)&&stateName(model,true));
    assert.ok([model.mass_kg,model.width_mm,model.depth_mm,model.height_mm].every(n=>n>0));
    assert.ok(labels.categories[item.group]&&item.ko&&item.en);
    const src=preview(selected);
    assert.equal(src,"/modular-robot/journey/furniture-v027/"+model.key+".webp");
    return src;
  }));
  assert.equal(new Set(states).size,147);
  for (const src of states.sort()) {
    const data=readFileSync(join(__dirname,"../../../../public",src));
    assert.equal(data.toString("ascii",8,12),"WEBP");
    digest.update(src.split("/").at(-1)+":"+createHash("sha256").update(data).digest("hex")+"\n");
  }
  assert.equal(digest.digest("hex"),"f1d96cc51c4f4c07d8b1920840d858d4e6c81852aeb4718e5490f204802faba1");
});

test("all catalogue-only configurations stay separate from frame totals and trial results",()=>{
  const {products,statesFor,withState,allItems}=furniture;
  const {src:from,dst:to}=runs.find(r=>r.load==="42");
  const bed=products.find(p=>p.code==="F003");
  assert.equal(bed.load,undefined);
  assert.equal(allItems.find(p=>p.id==="3").code,"F003 + F010");
  for (const item of products) for (const model of statesFor(item)) {
    const selected=withState(item,model.key);
    if (selected.load) continue;
    assert.equal(furniture.hasReplay(selected),false);
    const html=render(LoadPicker,{en:false,from,to,selected});
    assert.ok(html.includes('data-model-key="'+model.key+'"'));
    assert.match(html,/data-load-state="untested"/);
    assert.match(html,/data-reset-tested/);
    assert.doesNotMatch(html,/data-preflight-summary|data-tested-route|시뮬레이션 완주|모형 치수 기준 미충족/);
    if (model.mass_is_estimate) assert.match(html,/추정 /);
  }
});

test("search finds products by name, SKU, configuration and group without adding replays",()=>{
  const find=(q,group="",tested=false)=>furniture.searchItems(q,group,tested).map(p=>p.code);
  for (const item of furniture.products) {
    assert.deepEqual(find(item.code),[item.code]);
    assert.ok(find(item.model.sku).includes(item.code));
    assert.ok(find(item.ko).includes(item.code));
    assert.ok(find(item.en).includes(item.code));
  }
  assert.deepEqual(find("F003"),["F003"]);
  assert.deepEqual(find("슬라툼"),["F001"]);
  assert.deepEqual(find("80571246"),["F001"]);
  assert.deepEqual(find("skalsta"),["F086"]);
  assert.deepEqual(find("CLP735"),["F096"]);
  assert.deepEqual(find("야마하 피아노"),["F095","F096"]);
  assert.deepEqual(find("LG 워시타워"),["F042","F043"]);
  assert.deepEqual(find("이케아 프리헤텐"),["F027"]);
  assert.deepEqual(find("W17KTA 세탁기"),["F042"]);
  assert.deepEqual(find("","pianos"),["F095","F096"]);
  assert.deepEqual(find("F095","",true),[]);
  assert.deepEqual(find("스탠드 분리","tv").length,10);
  assert.deepEqual(find("doesnotexist"),[]);
  assert.deepEqual(new Set(furniture.searchItems("","",true).map(p=>p.id)),new Set(runs.map(r=>r.load)));
});

test("version choices are unique and deep links restore the corresponding study",()=>{
  const readKeys=archive=>{
    const html=render(Picker,{value:latestTrial,en:false,onChange:()=>{},archive});
    assert.equal((html.match(/ selected=""/g)||[]).length,1);
    return Array.from(html.matchAll(/<option value="([^"]+)"/g),m=>m[1]);
  };
  const keys=readKeys(false);
  assert.equal(new Set(keys).size,keys.length);
  assert.equal(keys[0],latestTrial);
  assert.ok(keys.includes("motion")&&keys.includes("v1230"));
  for(const key of keys)assert.equal(trialFromLink(key,null),key);
  for(const key of readKeys(true))assert.ok(keys.includes(key));
  for(const link of ["latest","v1232"]) {
    for(const topic of ["walk","gate"])assert.equal(trialFromLink(link,topic),"v1232-b");
    assert.equal(trialFromLink(link,"app"),"v1232");
  }
  for(const link of ["v1225-desk","v1225-trace"])assert.equal(trialFromLink(link,null),"v1225");
  assert.equal(trialFromLink("previous-design",null),undefined);
});
