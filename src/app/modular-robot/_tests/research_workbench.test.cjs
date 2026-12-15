/* eslint-disable @typescript-eslint/no-require-imports */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WEBSITE = path.resolve(__dirname, '../../../..');
const BACKEND = path.resolve(WEBSITE, '../backend');
const BENCH_PATH = path.join(WEBSITE, 'src/app/modular-robot/_data/research_bench.json');
const SIM_ENGINE_PATH = path.join(WEBSITE, 'src/app/modular-robot/research/simEngine.ts');
const JOURNEY_PUBLIC = path.join(WEBSITE, 'public/modular-robot/journey');

function stubPublicFetch() {
  const previous = globalThis.fetch;
  globalThis.fetch = async resource => {
    const raw = typeof resource === 'string' ? resource : String(resource?.url || resource);
    const urlPath = raw.startsWith('http') ? new URL(raw).pathname : raw;
    const diskPath = path.join(WEBSITE, 'public', urlPath.replace(/^\/+/, ''));
    if (!fs.existsSync(diskPath)) return new Response('Not found', { status: 404 });
    const buf = fs.readFileSync(diskPath);
    return new Response(buf, {
      status: 200,
      headers: { 'content-type': diskPath.endsWith('.json') ? 'application/json' : 'application/octet-stream' },
    });
  };
  return () => { globalThis.fetch = previous; };
}

test('research_bench.json reconciles v1.2.10-a, v1.2.10-b, and all 9 site geometries without leaking local paths', () => {
  const raw = fs.readFileSync(BENCH_PATH, 'utf8');
  assert.doesNotMatch(raw, /\/Users\//);
  assert.doesNotMatch(raw, /model_xml/);
  assert.doesNotMatch(raw, /"qpos"/);

  const bench = JSON.parse(raw);
  assert.equal(bench.sites.length, 9);
  const eunma = bench.sites.find(s => s.id === 'eunma');
  assert.ok(eunma);
  assert.equal(eunma.backWallX, -2.98);
  assert.equal(eunma.cabin.doorWidthM, 0.86);

  assert.equal(bench.v1210a.total, 20);
  assert.equal(bench.v1210a.passed, 20);
  assert.equal(bench.v1210b.total, 24);
  assert.equal(bench.v1210b.passed, 22);
});

test('backend GPT-6 models & EDITABLE_ROBOT_KEYS align with research workbench', () => {
  const bench = JSON.parse(fs.readFileSync(BENCH_PATH, 'utf8'));
  const { EDITABLE_ROBOT_KEYS, RESEARCH_MODELS } = require(path.join(BACKEND, 'deulso/index.js'));
  const simSrc = fs.readFileSync(SIM_ENGINE_PATH, 'utf8');

  for (const reqId of ['gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6.1-terra', 'gpt-6-luna']) {
    assert.ok(RESEARCH_MODELS.some(m => m.id === reqId), `Missing GPT-6 model: ${reqId}`);
  }
  for (const key of EDITABLE_ROBOT_KEYS) {
    assert.ok(Object.hasOwn(bench.defaultRobotConfig, key), `Missing defaultRobotConfig key: ${key}`);
    assert.ok(simSrc.includes(`key: "${key}"`), `Missing EDITABLE_FIELDS metadata for: ${key}`);
  }

  assert.equal(fs.existsSync(path.join(WEBSITE, 'src/app/modular-robot/research/SimCanvas.tsx')), false);
  assert.equal(fs.existsSync(path.join(WEBSITE, 'src/app/modular-robot/research/FullMove3DLab.tsx')), true);
  assert.equal(fs.existsSync(path.join(WEBSITE, 'src/app/modular-robot/research/MotorTelemetryPanel.tsx')), true);
  assert.equal(fs.existsSync(path.join(WEBSITE, 'src/app/modular-robot/research/DecisionLogPanel.tsx')), true);
});

test('move-v123.js exposes 4-pod actuator telemetry, auxiliary actuators, and AI crossing triggers', async () => {
  const restoreFetch = stubPublicFetch();
  try {
    const T = await import(path.join(WEBSITE, 'public/modular-robot/three.module.min.js'));
    const { prepareMove } = await import(path.join(WEBSITE, 'public/modular-robot/move-v123.js'));
    const read = (relPath, signal, binary) => {
      signal?.throwIfAborted();
      const raw = fs.readFileSync(path.join(JOURNEY_PUBLIC, relPath));
      if (binary) return Promise.resolve(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
      return Promise.resolve(JSON.parse(raw.toString('utf8')));
    };

    const mount = await prepareMove(read, new AbortController().signal, 'eunma', 'towerpalace', undefined, '07', {
      metres: 11000,
      alignment: 5,
      heightConflict: false,
    });
    const box = new T.BoxGeometry(1, 1, 1);
    const view = {
      scene: new T.Scene(),
      camera: new T.PerspectiveCamera(45, 16 / 9, 0.1, 100),
      sun: { shadow: { camera: { left: -4, right: 4, bottom: -4, top: 4, updateProjectionMatrix() {} }, normalBias: 0 }, target: { position: new T.Vector3() }, position: new T.Vector3() },
      box,
      cut: new T.Plane(),
      skirting: new T.Plane(),
      foreground: new T.Plane(),
      aboveSkirting: new T.Plane(),
      approachCut: new T.Plane(),
      treeCut: new T.Plane(),
      dataset: { mode: 'move' },
      clientWidth: 1280,
      clientHeight: 720,
      material(color) { return new T.MeshStandardMaterial({ color }); },
      block(parent) { const m = new T.Mesh(box); parent.add(m); return m; },
      buildRoom() { return {}; },
      dispatchEvent() {},
      renderFrame() {},
    };

    const { info } = mount(view);
    const start = info.sense(0);
    assert.equal(start.actuators.pods.length, 4);
    for (const p of start.actuators.pods) {
      assert.ok(Math.abs(p.torqueNm) <= 2.0);
      assert.ok(p.jackForceN > 0 && p.jackForceN < 1050);
    }
    assert.equal(typeof start.actuators.auxiliary.df1Lifter.state, 'string');

    const h01 = info.drive.events.find(e => e.id === 'H01');
    const h01Sense = info.sense(h01.hold + 0.25);
    assert.equal(h01Sense.actuators.aiTriggerRecommended, true);
    assert.equal(h01Sense.actuators.aiTriggerReason, 'PEDESTRIAN_CROSSING');
  } finally {
    restoreFetch();
  }
});

test('research studio fixes HiDPI 3D canvas sizing, renders Markdown, removes pill styling, and supports collapsible Co-Pilot', () => {
  const researchDir = path.join(WEBSITE, 'src/app/modular-robot/research');
  const css = fs.readFileSync(path.join(researchDir, 'research.module.css'), 'utf8');
  const copilotSrc = fs.readFileSync(path.join(researchDir, 'AiCopilotPane.tsx'), 'utf8');
  const workbenchSrc = fs.readFileSync(path.join(researchDir, 'ResearchWorkbench.tsx'), 'utf8');

  assert.match(css, /\.stageWrap\s+:global\(canvas\)\s*\{[^}]*width:\s*100%;[^}]*height:\s*100%;/s);
  assert.doesNotMatch(css, /border-radius:\s*999px/);

  assert.equal(fs.existsSync(path.join(researchDir, 'MarkdownMessage.tsx')), true);
  assert.match(copilotSrc, /<MarkdownMessage/);
  assert.doesNotMatch(copilotSrc, /<pre className=\{s\.msgText\}>/);
  assert.match(workbenchSrc, /copilotOpen/);
});
