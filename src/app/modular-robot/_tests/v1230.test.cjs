/* eslint-disable @typescript-eslint/no-require-imports -- Node tests of the published view */
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');
const move = require('../_data/move1230.json');
const study = require('../_data/v1230.json');
const root = path.join(__dirname, '../../../../public/modular-robot/journey/v1230');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const count = (rows, k, v) => rows.filter(r => r[k] === v).length;

// While the 72-direction set is still running, the page plays only finished records and says so.
const directions = new Set(move.runs.map(r => r.src + r.dst)).size;

test('the move screen has one recorded run for each of the 72 directions, delivered or not', () => {
  assert.equal(move.version, '1.2.30');
  assert.equal(move.planned, 72);
  assert.equal(move.complete, study.groups.whole.run === 72, 'both files come from the same state');
  assert.equal(move.runs.length, directions);
  if (move.complete) assert.equal(directions, 72);
  else assert.ok(directions > 0 && directions < 72);
  const files = fs.readdirSync(root).filter(f => f.endsWith('.bin')).sort();
  assert.deepEqual(files, move.runs.map(r => r.record + '.bin').sort());
  for (const r of move.runs) {
    const body = fs.readFileSync(path.join(root, r.record + '.bin'));
    assert.equal(body.length, r.bytes, r.record);
    assert.equal(crypto.createHash('sha256').update(body).digest('hex'), r.digest, r.record);
    if (r.verdict === 'delivered') {
      assert.equal(r.reason, 'pass');
      assert.equal(r.bad_contacts, 0);
      assert.equal(r.wheel_loss_ms, 0);
      assert.ok(r.placement_mm <= 20 && r.gate.raise && r.gate.lower, r.record);
    }
    // The page names what a failed run missed. A new kind of failure needs its own words there.
    if (r.verdict === 'failed') assert.ok(r.bad_contacts > 0 || r.wheel_loss_ms > 0, r.record);
  }
});

test('no run uses a load that the building limits refuse, and refused loads say why', () => {
  assert.equal(move.loads.length, 13);
  const loads = Object.fromEntries(move.loads.map(l => [l.id, l]));
  for (const r of move.runs) for (const site of [r.src, r.dst]) assert.equal(loads[r.load].refused[site], undefined, r.record);
  for (const id of ['10', '3']) assert.equal(Object.keys(loads[id].refused).length, 9, id);
  assert.equal(loads['89'].refused.towerpalace, undefined);
  assert.equal(Object.keys(loads['89'].refused).length, 8);
  for (const l of move.loads) assert.ok(fs.existsSync(path.join(root, 'loads', l.id + '.webp')), l.id);
});

test('runs between modelled estates name their buildings and nobody leaves over entrance steps', () => {
  const e = move.estates, real = s => e[s].open || e[s].stepped;
  assert.equal(Object.values(e).filter(q => q.open).length, 5);
  assert.deepEqual(Object.keys(e).filter(k => e[k].stepped).sort(), ['eunma', 'olympic']);
  for (const r of move.runs) {
    if (real(r.src) && real(r.dst)) assert.deepEqual(r.place, [e[r.src].building, e[r.dst].building], r.record);
    else assert.equal(r.place, undefined, r.record);
    if (r.place && (e[r.src].stepped || e[r.dst].stepped)) assert.notEqual(r.verdict, 'delivered', r.record);
  }
  for (const c of study.groups.whole.cases) assert.equal(c.model, !(real(c.src) && real(c.dst)) ? 'typical' : e[c.src].stepped || e[c.dst].stepped ? 'steps' : 'estate');
});

test('the record keeps every planned case and never mixes the two engines', () => {
  assert.equal(study.version, '1.2.30');
  const planned = {whole: 72, people: 21, rough: 24, link: 6, stops: 28, gate_faults: 12};
  for (const [k, n] of Object.entries(planned)) {
    const g = study.groups[k];
    assert.equal(g.planned, n, k);
    assert.ok(g.run === n || !move.complete && g.run === 0, k);
    assert.equal(g.cases.length, g.run, k);
    for (const v of ['delivered', 'stopped', 'failed']) assert.equal(count(g.cases, 'verdict', v), g[v], k + v);
    assert.equal(g.cases.filter(c => c.ok).length, g.ok, k);
  }
  if (move.complete) assert.equal(count(move.runs, 'verdict', 'delivered'), study.groups.whole.delivered);
  for (const engine of [study.mujoco, study.physx]) for (const [k, g] of Object.entries(engine)) {
    assert.equal(g.cases.length, g.run, k);
    assert.equal(g.cases.filter(c => c.ok).length, g.passed, k);
  }
  assert.equal(study.mujoco.items.run, 13);
  assert.doesNotMatch(JSON.stringify(study) + JSON.stringify(move), /\/Users\/|\/private\/|https?:|study1230|@|vast|ssh/i);
});

test('the simulation record leads with the outcome and labels engines and open points', () => {
  const load = (file, extra) => {
    const {outputText, diagnostics} = ts.transpileModule(read(file), {
      compilerOptions: {jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true},
      reportDiagnostics: true,
    });
    assert.deepEqual(diagnostics, []);
    const mod = {};
    new Function('exports', 'require', outputText)(mod, n => extra(n) ?? require(n));
    return mod;
  };
  const sites = load('_data/siteNames.ts', () => undefined);
  const page = load('_components/Study1230.tsx', n => n.endsWith('.module.css') ? {default: {}} : n.endsWith('v1230.json') ? study :
    n.endsWith('Move1230') ? {loads: move.loads} : n.endsWith('siteNames') ? sites :
    n.endsWith('/exchange') ? load('_components/exchange.tsx', () => undefined) : undefined);
  const seen = [];
  const Record = p => { seen.push(p); return React.createElement('section', null, p.engine, p.title, p.status, p.children); };
  for (const en of [false, true]) {
    const html = renderToStaticMarkup(React.createElement(page.default, {en, record: Record}));
    assert.equal(html.includes(en ? study.groups.whole.delivered + ' of 72 directions' : '72개 방향 중 ' + study.groups.whole.delivered + '개'), move.complete);
    assert.equal(html.includes(en ? 'still running' : '진행 중'), !move.complete);
    assert.doesNotMatch(html, /undefined|NaN|\[object/);
    assert.ok(html.includes(en ? 'power gate costs $1,800–$2,480.' : '240만~330만 원'));
    if (study.server.length) assert.ok(html.includes(en ? 'No physical robot was connected' : '실물 로봇은 연결하지 않았습니다'));
  }
  assert.equal(seen.length, 2 * (6 + (move.complete ? 1 : 0) + (study.server.length ? 1 : 0)));
  assert.ok(seen.every(p => p.active === false), 'every record starts closed');
});
