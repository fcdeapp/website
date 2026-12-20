const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');
const evidence = require('../_data/v1224.json');
const previous = require('../_data/v1223.json');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const {outputText, diagnostics} = ts.transpileModule(read('_components/Study1224.tsx'), {
  compilerOptions: {jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020},
  reportDiagnostics: true,
});
assert.deepEqual(diagnostics, []);
const mod = {};
new Function('exports', 'require', outputText)(mod, n => {
  if (n.endsWith('.module.css')) return {default: {}};
  if (n.endsWith('v1224.json')) return {default: evidence};
  return require(n);
});
const render = props => renderToStaticMarkup(React.createElement(mod.default, props));
const route = d => d.from + '-' + d.to;
const sum = (rows, k) => rows.reduce((v, r) => v + Number(r[k]), 0);
const shape = (obj, fields) => assert.deepEqual(Object.keys(obj).sort(), fields.split(' ').sort());

test('Frozen scout evaluation retains every scene and all 20 unsuccessful runs', () => {
  const {sites, scout} = evidence;
  assert.equal(evidence.version, '1.2.24');
  assert.deepEqual(sites.map(s => s.id).sort(), [...previous.sites].sort());
  assert.equal(sites.length, 9);
  for (const site of sites) {
    assert.equal(site.total, 9);
    for (const n of [site.empty, site.box, site.mixed]) assert.ok(Number.isInteger(n) && n >= 0 && n <= 3);
    assert.equal(site.empty + site.box + site.mixed, site.arrived);
  }
  for (const k of ['empty', 'box', 'mixed', 'arrived', 'total']) assert.equal(sum(sites, k), scout[k]);
  assert.deepEqual([scout.empty, scout.box, scout.mixed, scout.arrived, scout.total], [22, 23, 16, 61, 81]);
  assert.equal(scout.noFrontier + scout.timeout + scout.help + scout.arrived, scout.total);
  assert.deepEqual([scout.noFrontier, scout.timeout, scout.help, scout.contacts], [13, 6, 1, 0]);
  assert.deepEqual([scout.errorMm, scout.rmseMm], [121.75, 11.39]);
  assert.equal(sites.find(s => s.id === 'jamsil').mixed, 0);
});

test('Directional trials preserve all prior route choices, checkpoint outcomes and denominators', () => {
  const {directions, entry, relay, safety, gpu, wholeRuns} = evidence;
  assert.equal(directions.length, 72);
  assert.equal(new Set(directions.map(route)).size, 72);
  assert.deepEqual(directions.map(route).sort(), previous.directions.map(route).sort());
  for (const d of directions) {
    assert.notEqual(d.from, d.to);
    assert.ok([d.seconds, d.crossMm, d.tiltDeg, d.slipMm].every(Number.isFinite));
    assert.ok(d.seconds > 0 && d.crossMm >= 0 && d.tiltDeg >= 0 && d.slipMm >= 0);
    assert.ok([d.relay, d.release, d.held].every(v => typeof v === 'boolean'));
    assert.equal(Math.abs(d.offsetMm), 3);
    assert.ok(render({initial: {from: d.from, to: d.to}}).includes('data-route="' + route(d) + '"'));
  }
  assert.equal(directions.filter(d => d.offsetMm > 0).length, 36);
  assert.equal(sum(directions, 'relay'), relay.arrived);
  assert.equal(sum(directions, 'release'), relay.release);
  assert.equal(sum(directions, 'held'), relay.held);
  assert.deepEqual([relay.arrived, relay.total, relay.release, relay.held], [72, 72, 72, 72]);
  assert.deepEqual([relay.earlyBefore, relay.earlyAfter, relay.normalCount, relay.offsetCount], [6, 0, 2, 8]);
  assert.deepEqual([entry.beforeMm, entry.afterMm, entry.before20, entry.after20], [16.2, 4.42, 52, 72]);
  assert.equal(directions.filter(d => d.crossMm <= 20).length, entry.after20);
  assert.equal(Number((sum(directions, 'crossMm') / directions.length).toFixed(2)), entry.afterMm);
  assert.deepEqual([entry.arrived, entry.total, wholeRuns], [72, 72, 0]);
  assert.deepEqual(safety, {staticStops: 45, resumed: 9, movingStops: 18});
  assert.deepEqual(gpu, {arrived: 18, held: 9});
});

test('Both languages expose the autonomy scope and archives use unique anchors', () => {
  const ko = render({en: false}), en = render({en: true});
  for (const html of [ko, en]) {
    assert.match(html, /id="v1224"/);
    assert.match(html, /data-trial-version="1\.2\.24"/);
    const body = html.replace(/<[^>]+>/g, ' ');
    for (const word of ['H1', '61', '81', '72', 'LiDAR']) assert.ok(body.includes(word), word);
  }
  assert.match(ko, /전 구간/);
  assert.match(en, /end-to-end/i);
  assert.doesNotMatch(en, /[가-힣]/);
  const archive = render({archive: true});
  assert.match(archive, /id="simulation-1224"/);
  assert.doesNotMatch(archive, /id="v1224"/);
  const dock = read('_components/ResearchDock.tsx'), research = read('research/ResearchWorkbench.tsx');
  assert.match(dock, /trialKeys\s*=\s*\[\s*"v1224",\s*"v1223"/);
  assert.match(research, /RECORD_ANCHORS\s*=\s*new Set\(\[\s*"v1224",\s*"v1223"/);
  for (const component of [dock, research, read('_components/SimulationTrials.tsx')]) {
    assert.match(component, /<Study1224\b/);
    assert.match(component, /<Study1223\b/);
  }
});

test('Published data admits only aggregate counts, site IDs and rounded stage measurements', () => {
  shape(evidence, 'version sites directions scout entry relay safety gpu wholeRuns');
  shape(evidence.scout, 'arrived total empty box mixed noFrontier timeout help contacts errorMm rmseMm');
  shape(evidence.entry, 'beforeMm afterMm before20 after20 total arrived');
  shape(evidence.relay, 'arrived total release held earlyBefore earlyAfter normalCount offsetCount');
  for (const site of evidence.sites) shape(site, 'id empty box mixed arrived total');
  for (const d of evidence.directions) shape(d, 'from to crossMm seconds tiltDeg slipMm relay release offsetMm held');
  assert.doesNotMatch(JSON.stringify(evidence), /\/Users\/|\/private\/|https?:|\.zip|drive\.google|\.npz|\.xml|qpos|qvel|latitude|longitude|address|[a-f0-9]{40}/i);
});
