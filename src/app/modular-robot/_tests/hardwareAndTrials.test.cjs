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
const {CurrentHardware,CurrentCost,partsEstimate} = compile("detail/CurrentHardware.tsx");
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

test("the move picker uses only the current recording for the chosen route",()=>{
  const series=compile("_data/moveSeries.ts");
  const {LoadPicker}=compile("_components/Move1230.tsx",{
    "../_data/moveSeries":series,"../_data/siteNames":compile("_data/siteNames.ts"),
    "./Shipment":{},"./sceneModule":{},
  });
  const {runs,loads}=series.getSeries(series.latest);
  const {src:from,dst:to,load}=runs[0];
  const selected=loads.find(item=>item.id===load);
  for (const en of [false,true]) {
    const html=render(LoadPicker,{en,from,to,selected});
    assert.ok(html.includes('data-move-edition="'+series.latest+'"'));
    assert.equal((html.match(/data-item-choice=/g)||[]).length,loads.length);
    assert.doesNotMatch(html,/data-choose-edition|data-previous-method|v1\.2\.30|이전 시험 기록|Earlier trials/);
  }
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
