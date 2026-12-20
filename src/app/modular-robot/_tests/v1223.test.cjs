const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');
const evidence = require('../_data/v1223.json');
const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const source = read('_components/Study1223.tsx');
const {outputText,diagnostics} = ts.transpileModule(source,{
  compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020},reportDiagnostics:true
});
assert.deepEqual(diagnostics,[]);
const mod={};
new Function("exports","require",outputText)(mod,n=> n.endsWith('.module.css')?{default:{}}:n.endsWith('.json')?{default:evidence}:require(n));
const render=props=>renderToStaticMarkup(React.createElement(mod.default,props));

test('Screens and staged tests have separate denominators',()=>{
  const {directions,sites,summary,shuttle}=evidence;
  assert.equal(sites.length,9);
  assert.equal(new Set(directions.map(d=>d.from+'/'+d.to)).size,72);
  assert.equal(directions.length,72);
  for (const d of directions) {
    assert.ok(sites.includes(d.from)&&sites.includes(d.to)&&d.from!==d.to);
    assert.ok(0<=d.net && d.net<=d.portal && d.portal<=100);
    assert.match(render({initial:d}),new RegExp('data-route="'+d.from+'-'+d.to+'"'));
  }
  assert.deepEqual([summary.screens,summary.portal,summary.net,summary.netDirections,summary.fullRuns],[7200,1264,178,60,0]);
  assert.equal(directions.reduce((a,d)=>a+d.net,0),178);
  assert.equal(directions.filter(d=>d.staged!=='UNTESTED').length,4);
  assert.equal(directions.filter(d=>d.kit).length,2);
  assert.equal(shuttle.filter(d=>d.before).length,5);
  assert.equal(shuttle.filter(d=>d.after).length,9);
  assert.equal(summary.biasPass+summary.fusedPass,0);
  assert.doesNotMatch(JSON.stringify(evidence),/\/Users\/|\.zip|drive\.google|\.npz|\.xml|qpos|qvel|latitude|longitude|address/i);
});
test('Bilingual published results retain failed trials and never equate missing readings with zero',()=>{
  const ko=render({}),en=render({en:true});
  assert.match(ko,/전 구간 자율 이사는 아직 실행하지 못했습니다/);
  assert.match(en,/no end-to-end autonomous move was run/);
  assert.match(ko,/7,200/);
  assert.match(render({initial:{from:"onebailey",to:"hannam"}}),/73.87/);
  assert.match(render({en:true,initial:{from:"towerpalace",to:"hannam"}}),/reached its limit/);
  assert.match(render({initial:{from:"apgujeong",to:"eunma"}}),/후보는 0종/);
  assert.match(render({en:true,archive:true}),/20.70/);
  assert.match(render({archive:true}),/중단/);
  assert.equal(evidence.exit.find(d=>d.case==='g10').frameMm,null);
  assert.equal(evidence.exit.filter(d=>d.engine==='PhysX'&&d.passed).length,0);
  assert.equal(evidence.exit.filter(d=>d.engine==='MuJoCo'&&d.passed).length,3);
  assert.doesNotMatch(en,/[가-힣]/);
});
test('Direct links open current trials in both research and home, keeping the archive distinct',()=>{
  assert.match(read('_components/ResearchDock.tsx'),/trialKeys=\["v1224","v1223"/);
  assert.match(read('research/ResearchWorkbench.tsx'),/RECORD_ANCHORS = new Set\(\["v1224", "v1223"/);
  assert.match(read('_components/SimulationTrials.tsx'),/Study1223 .* archive/);
  assert.notEqual(render({archive:true}).includes('id="v1223"'),true);
});
