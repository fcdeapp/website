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

test('move-v123.js seeded obstacle spawning randomizes realistic zones and bans bicycles indoors', async () => {
  const restoreFetch = stubPublicFetch();
  try {
    const T = await import(path.join(WEBSITE, 'public/modular-robot/three.module.min.js'));
    const { CORRIDOR_OBSTACLE_POOL } = await import(path.join(WEBSITE, 'public/modular-robot/autonomy.js'));
    const { prepareMove } = await import(path.join(WEBSITE, 'public/modular-robot/move-v123.js'));

    // 1. Corridor pool strictly excludes bicycles (W01-W05) & motor vehicles
    assert.ok(CORRIDOR_OBSTACLE_POOL.length >= 8);
    assert.equal(CORRIDOR_OBSTACLE_POOL.some(o => o.category === 'bicycle' || /^W0[1-5]$/.test(o.id)), false);

    const read = (relPath, signal, binary) => {
      signal?.throwIfAborted();
      const raw = fs.readFileSync(path.join(JOURNEY_PUBLIC, relPath));
      if (binary) return Promise.resolve(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
      return Promise.resolve(JSON.parse(raw.toString('utf8')));
    };

    const makeView = () => {
      const box = new T.BoxGeometry(1, 1, 1);
      return {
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
    };

    // 2. Different seeds on towerpalace -> onebailey vary spawns, keep bicycles outdoors only, and preserve clear stops
    const mA = await prepareMove(read, new AbortController().signal, 'towerpalace', 'onebailey', undefined, '07', {
      metres: 5200,
      alignment: 5,
      heightConflict: false,
      obstacleSeed: 12107,
    });
    const mB = await prepareMove(read, new AbortController().signal, 'towerpalace', 'onebailey', undefined, '07', {
      metres: 5200,
      alignment: 5,
      heightConflict: false,
      obstacleSeed: 48291,
    });
    const infoA = mA(makeView()).info;
    const infoB = mB(makeView()).info;

    assert.ok(infoA.drive.events.length >= 2);
    assert.ok(infoB.drive.events.length >= 2);
    const sigA = infoA.drive.events.map(e => `${e.zone}:${e.id}@${e.station}`).join('|');
    const sigB = infoB.drive.events.map(e => `${e.zone}:${e.id}@${e.station}`).join('|');
    assert.notEqual(sigA, sigB);

    for (const ev of [...infoA.drive.events, ...infoB.drive.events]) {
      if (ev.zone === 'corridor') {
        assert.notEqual(ev.category, 'bicycle');
        assert.doesNotMatch(ev.id, /^W0[1-5]$/);
      }
      const s = (ev.zone === 'walkway' ? infoA : infoB);
      assert.ok(ev.lower > 0 && ev.load > 0, `Obstacle ${ev.id} overlapped stopped rig`);
      void s;
    }

    // Verify sense() emits valid actuator/guard readings at every spawned hold point
    for (const ev of infoA.drive.events) {
      const r = infoA.sense(ev.hold + 0.25);
      assert.ok(r.decision.mode.startsWith('YIELD_'));
      assert.ok(r.actuators.aiTriggerRecommended);
    }

    // 3. Omitting obstacleSeed keeps exact deterministic baseline H01 + D02
    const mFixed = await prepareMove(read, new AbortController().signal, 'eunma', 'towerpalace', undefined, '07', {
      metres: 11000,
      alignment: 5,
      heightConflict: false,
    });
    const infoFixed = mFixed(makeView()).info;
    assert.deepEqual(infoFixed.drive.events.map(e => e.id), ['H01', 'D02']);
  } finally {
    restoreFetch();
  }
});

test('v1.2.11 pickup and drop 3D packs unpack cleanly via study-v126', async () => {
  const zlib = require('node:zlib');
  const { unpackStudy } = await import(path.join(WEBSITE, 'public/modular-robot/study-v126.js'));
  for (const name of ['pickup-000.bin', 'drop-000.bin']) {
    const file = path.join(JOURNEY_PUBLIC, 'v1211', name);
    assert.equal(fs.existsSync(file), true, `Missing ${name}`);
    const raw = zlib.gunzipSync(fs.readFileSync(file));
    const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    const count = new DataView(ab).getUint32(0, true);
    assert.equal(count, 16, `${name} trial count`);
    for (let i = 0; i < count; i++) {
      const trial = unpackStudy(ab, i);
      const hlen = new DataView(trial).getUint32(0, true);
      const header = JSON.parse(Buffer.from(trial, 4, hlen).toString('utf8'));
      assert.ok(header.n >= 50, `${name}[${i}] frames >= 50`);
      assert.ok([38, 57].includes(header.cargo.id), `${name}[${i}] cargo id`);
      assert.ok(header.labels.length >= 4, `${name}[${i}] stage labels`);
    }
  }
});

test('move-v123 includes initial floor pickup/lift and final set-down/undock with stationary bed', async () => {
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
    const mount = await prepareMove(read, new AbortController().signal, 'bangbae_grand_xi', 'hannam', undefined, '07', {
      metres: 7500,
      alignment: 5,
      heightConflict: false,
      obstacleSeed: 12107,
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

    const { info, draw } = mount(view);
    const actions = info.source.map(c => c.action);
    assert.deepEqual(actions.slice(0, 3), ['pickupApproach', 'floorLift', 'bedroom']);
    assert.deepEqual(actions.slice(-2), ['roomSettle', 'roomRelease']);
    assert.ok(info.drive.events.some(e => e.zone === 'corridor'));

    const cargo = view.scene.children.find(c => c.children.length === 15);
    assert.ok(cargo, 'Rig 15 bodies present');
    const carrier = cargo.children[0];
    const pod0 = cargo.children[1];
    const pod2 = cargo.children[7];
    const bed = cargo.children[14];
    const cols = carrier.children.filter(m => m.name === 'column');
    assert.equal(cols.length, 2, 'Two vertical lifting columns');
    const tie = carrier.children.find(m => m.name === 'tie');
    const straps = bed.children.filter(m => /^(clamp|webbing_top|webbing_edge)/.test(m.name));
    assert.ok(tie && straps.length >= 6, 'Tie bar & straps indexed');

    // During pickupApproach (t=0.1s): bed stays on floor, both halves split outward along ±X without touching mattress, straps/tie hidden
    draw(0.1);
    const bStart0 = bed.position.clone();
    const p0Split = pod0.position.clone();
    const p2Split = pod2.position.clone();
    assert.equal(tie.visible, false);
    assert.ok(straps.every(m => !m.visible), 'Straps hidden while split on floor');
    for (const col of cols) {
      assert.ok(Math.abs(col.position.x) >= 1.104, `Column ${col.position.x} must stay outside mattress [-1.02, 1.02]`);
    }

    // Docked cleanly at end of pickupApproach (t=3.19s): still flat on floor, tie & straps engaged; at t=4.0s: lifting up along +Z
    draw(3.19);
    const bDocked = bed.position.clone();
    const p0Docked = pod0.position.clone();
    const p2Docked = pod2.position.clone();
    assert.ok(bStart0.distanceTo(bDocked) < 1e-4, 'Bed stays on floor at dock completion');
    assert.ok(p0Split.distanceTo(p0Docked) > 0.35, 'End 0 pods roll inward along -X');
    assert.ok(p2Split.distanceTo(p2Docked) > 0.35, 'End 1 pods roll inward along +X');
    assert.equal(tie.visible, true);
    assert.ok(straps.every(m => m.visible), 'Straps engaged when docked');
    draw(4.0);
    assert.ok(bed.position.z > bDocked.z + 0.05, 'Bed rises vertically in floorLift');

    // During roomRelease (final chapter): bed stays stationary while both halves roll outward and release straps
    const releaseStart = info.chapters.find(c => c.action === 'roomRelease').time;
    draw(releaseStart + 0.05);
    const bEnd0 = bed.position.clone(), p0End0 = pod0.position.clone(), p2End0 = pod2.position.clone();
    assert.equal(tie.visible, true);
    draw(releaseStart + 3.2);
    const bEnd1 = bed.position.clone(), p0End1 = pod0.position.clone(), p2End1 = pod2.position.clone();
    assert.ok(bEnd0.distanceTo(bEnd1) < 1e-5, 'Bed stays stationary on floor during roomRelease');
    assert.ok(p0End0.distanceTo(p0End1) > 0.15, 'End 0 pods roll outward on release');
    assert.ok(p2End0.distanceTo(p2End1) > 0.40, 'End 1 pods roll outward on release');
    assert.equal(tie.visible, false);
    assert.ok(straps.every(m => !m.visible), 'Straps release when detached');
    for (const col of cols) {
      assert.ok(Math.abs(col.position.x) >= 1.104, `Released column ${col.position.x} stays outside bed`);
    }
  } finally {
    restoreFetch();
  }
});
