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

    const { info, draw } = mount(view);
    draw(0.1);
    const eunmaHelper = view.scene.children.find(c => c.name === 'helper-h1');
    const eunmaCargo = view.scene.children.find(c => c.children.length === 15);
    const eunmaBed = eunmaCargo.children[14];
    assert.ok(eunmaHelper && eunmaHelper.visible, 'H1 helper mounted in eunma');
    assert.ok(
      eunmaHelper.position.x > eunmaBed.position.x + 0.5,
      `H1 spawns on open local -Y (+X world) side in eunma instead of behind wall (helper.x=${eunmaHelper.position.x.toFixed(2)}, bed.x=${eunmaBed.position.x.toFixed(2)})`,
    );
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
    assert.deepEqual(actions.slice(0, 4), ['pickupApproach', 'helperRigging', 'floorLift', 'bedroom']);
    assert.deepEqual(actions.slice(-3), ['roomSettle', 'helperUnrig', 'roomRelease']);
    assert.ok(info.drive.events.some(e => e.zone === 'corridor'));
    const helper = view.scene.children.find(c => c.name === 'helper-h1');
    assert.ok(helper, 'Articulated helper robot H1 is mounted in scene');
    const plate = view.scene.getObjectByName('origin-transfer-plate');
    const apron = view.scene.getObjectByName('origin-apron');
    const tray = view.scene.getObjectByName('ladder-transfer-tray');
    const boxOf = mesh => {
      mesh.updateWorldMatrix(true, true);
      return new T.Box3().setFromObject(mesh);
    };
    const topOf = mesh => boxOf(mesh).max.z;
    const chapterAt = action => info.source.find(c => c.action === action).time;
    const sideLiftStart = chapterAt('sideLift'), loadStart = chapterAt('load');
    let held;
    for (const time of [sideLiftStart + .2, sideLiftStart + 2, chapterAt('lower') + 1, 57, loadStart - .04, loadStart, loadStart + 1.2]) {
      draw(time);
      const pose = info.helperAt(time).pose;
      const footprint = boxOf(helper);
      const surface = boxOf(apron);
      const plateBox = boxOf(plate);
      assert.equal(helper.visible, true);
      assert.equal(pose.reason, 'origin-apron');
      assert.ok(Math.abs(footprint.min.z - surface.max.z) < 1e-6, `H1 wheels contact the apron at ${time}s`);
      assert.ok(footprint.min.x > plateBox.max.x && footprint.max.x < surface.max.x);
      assert.ok(footprint.min.y > surface.min.y && footprint.max.y < surface.max.y);
      if (held) assert.ok(helper.position.distanceTo(held) < 1e-6);
      held = helper.position.clone();
    }
    draw(sideLiftStart + .2);
    const upperPlate = topOf(plate);
    assert.ok(Math.abs(topOf(tray) - upperPlate) < 1e-6, 'Ladder tray and side-lift plate align at lateral transfer');
    draw(sideLiftStart + 2);
    assert.ok(Math.abs(topOf(plate) - upperPlate) < 1e-6, 'Side lift is a horizontal transfer at fixed support height');
    draw(57);
    assert.ok(Math.abs(topOf(plate) - 1.04) < 1e-6, 'Lower plate stays at Mighty truck deck height at 0:57');
    const cargo = view.scene.children.find(c => c.children.length === 15);
    assert.ok(cargo, 'Rig 15 bodies present');
    const carrier = cargo.children[0];
    const pod0 = cargo.children[1];
    const pod2 = cargo.children[7];
    const bed = cargo.children[14];
    const cols = carrier.children.filter(m => m.name === 'column');
    assert.equal(cols.length, 2, 'Two vertical lifting columns');
    const tie = carrier.children.find(m => m.name === 'tie');
    const top0 = bed.children.find(m => m.name === 'webbing_top0');
    const top1 = bed.children.find(m => m.name === 'webbing_top1');
    const clamp0 = bed.children.find(m => m.name === 'clamp0');
    const clamp1 = bed.children.find(m => m.name === 'clamp1');
    assert.ok(tie && top0 && top1 && clamp0 && clamp1, 'Tie bar, straps & clamps indexed');

    let previousHelperPose = null;
    let previousHelperTime = null;
    for (let time = 0.016; time < 8.0; time += 0.016) {
      const sampleTime = info.drive.sample(time).time;
      const pose = info.helperAt(time).pose;
      if (!pose.visible) {
        previousHelperPose = null;
        previousHelperTime = null;
        continue;
      }
      if (previousHelperPose) {
        const stepDistance = Math.hypot(
          pose.x - previousHelperPose.x,
          pose.y - previousHelperPose.y,
          pose.z - previousHelperPose.z,
        );
        const elapsed = sampleTime - previousHelperTime;
        assert.ok(
          stepDistance <= 1.075 * elapsed + 0.0001,
          `H1 jumps ${stepDistance.toFixed(3)}m between visible poses at ${time.toFixed(2)}s`,
        );
        assert.ok(
          Math.abs(Math.atan2(
            Math.sin(pose.yaw - previousHelperPose.yaw),
            Math.cos(pose.yaw - previousHelperPose.yaw),
          )) <= 3.625 * elapsed + 0.0001,
          `H1 snaps its heading at ${time.toFixed(2)}s`,
        );
      }
      previousHelperPose = pose;
      previousHelperTime = sampleTime;
    }

    // 1. pickupApproach (t=0.1s): H1 approaches bed, pods split outward, tie & straps hidden, columns clear mattress
    draw(0.1);
    assert.equal(helper.visible, true);
    const bStart0 = bed.position.clone();
    const p0Split = pod0.position.clone();
    const p2Split = pod2.position.clone();
    assert.equal(tie.visible, false);
    assert.equal(top0.visible, false);
    assert.equal(top1.visible, false);
    for (const col of cols) {
      assert.ok(Math.abs(col.position.x) >= 1.104, `Column ${col.position.x} must stay outside mattress [-1.02, 1.02]`);
    }

    // 2. helperRigging sequence (2.6..8.0s):
    // Step 2a (t=4.4s, r=0.33): tie connects BEFORE strap0 & strap1 wrap
    draw(4.4);
    assert.equal(helper.visible, true);
    assert.equal(tie.visible, true, 'Tie connects in first subphase of helperRigging');
    assert.equal(top0.visible, false, 'Strap 0 waits until tie connects');
    assert.equal(top1.visible, false, 'Strap 1 waits until strap 0 finishes');
    assert.ok(bed.position.distanceTo(bStart0) < 1e-4, 'Bed stays on floor during helperRigging');

    // Step 2b (t=6.0s, r=0.63): strap0 engaged/wrapping BEFORE strap1
    draw(6.0);
    assert.equal(tie.visible, true);
    assert.equal(top0.visible, true, 'Strap 0 wraps in second subphase');
    assert.equal(top1.visible, false, 'Strap 1 waits until third subphase');

    draw(5.1);
    const strapTarget = info.helperAt(5.1).pose;
    assert.ok(strapTarget.target && strapTarget.targetBlend > 0.99, 'H1 has an active strap target');
    helper.updateMatrixWorld(true);
    const fingerL = helper.getObjectByName('h1_finger_L').getWorldPosition(new T.Vector3());
    const fingerR = helper.getObjectByName('h1_finger_R').getWorldPosition(new T.Vector3());
    const jawCenter = fingerL.add(fingerR).multiplyScalar(0.5);
    assert.ok(
      jawCenter.distanceTo(new T.Vector3(strapTarget.target.x, strapTarget.target.y, strapTarget.target.z)) < 1e-5,
      'H1 gripper jaw center stays aligned to the moving strap target',
    );

    // Step 2c (t=7.95s, end of helperRigging): both straps & clamps engaged before floorLift starts
    draw(7.95);
    const p0Docked = pod0.position.clone();
    const p2Docked = pod2.position.clone();
    assert.ok(bed.position.distanceTo(bStart0) < 1e-4, 'Bed stays on floor at rigging completion');
    assert.ok(p0Split.distanceTo(p0Docked) > 0.35, 'End 0 pods roll inward along -X');
    assert.ok(p2Split.distanceTo(p2Docked) > 0.35, 'End 1 pods roll inward along +X');
    assert.equal(tie.visible, true);
    assert.equal(top0.visible, true);
    assert.equal(top1.visible, true);
    assert.equal(clamp0.visible, true);
    assert.equal(clamp1.visible, true);

    // 3. floorLift (t=8.8s): bed rises vertically off floor while H1 stands clear
    draw(8.8);
    assert.equal(helper.visible, true);
    assert.ok(bed.position.z > bStart0.z + 0.05, 'Bed rises vertically in floorLift');

    // 4. During the illustrated lift transfer H1 stays outside the landing doors.
    const elevChap = info.chapters.find(c => c.action === 'elevator');
    const corrChap = info.chapters.find(c => c.action === 'corridor');
    assert.ok(elevChap && corrChap);
    draw(elevChap.time + 2.5);
    assert.equal(helper.visible, true);
    assert.equal(helper.position.z, 0);
    const landing = helper.position.clone();
    const board = info.chapters.find(c => c.action === 'board');
    draw(board.time + 1);
    assert.equal(helper.visible, true);
    assert.ok(helper.position.distanceTo(landing) < 1e-5);
    assert.equal(info.helperAt(board.time + 1).reason, 'landing');
    draw(corrChap.time + 1.0);
    assert.equal(helper.visible, false);

    // 5. Destination helperUnrig -> roomRelease:
    // strap1 unfastens -> strap0 unfastens -> tie disconnects -> End 0/1 roll outward while bed stays fixed
    const unrigStart = info.chapters.find(c => c.action === 'helperUnrig').time;
    const releaseStart = info.chapters.find(c => c.action === 'roomRelease').time;
    draw(unrigStart + 0.1);
    const bEnd0 = bed.position.clone(), p0End0 = pod0.position.clone(), p2End0 = pod2.position.clone();
    assert.equal(helper.visible, true);
    assert.equal(tie.visible, true);
    assert.equal(top1.visible, true);

    draw(unrigStart + 2.6); // mid strap0 release (strap1 already released)
    assert.equal(top1.visible, false, 'Strap 1 released first in helperUnrig');
    assert.equal(tie.visible, true, 'Tie remains connected until straps are off');

    draw(releaseStart + 2.9); // End 0/1 rolled outward, H1 parked clear
    const bEnd1 = bed.position.clone(), p0End1 = pod0.position.clone(), p2End1 = pod2.position.clone();
    assert.equal(helper.visible, true);
    assert.ok(bEnd0.distanceTo(bEnd1) < 1e-5, 'Bed stays stationary on floor during helperUnrig & roomRelease');
    assert.ok(p0End0.distanceTo(p0End1) > 0.15, 'End 0 pods roll outward on release');
    assert.ok(p2End0.distanceTo(p2End1) > 0.40, 'End 1 pods roll outward on release');
    assert.equal(tie.visible, false);
    assert.equal(top0.visible, false);
    assert.equal(top1.visible, false);
    for (const col of cols) {
      assert.ok(Math.abs(col.position.x) >= 1.104, `Released column ${col.position.x} stays outside bed`);
    }
  } finally {
    restoreFetch();
  }
});

test('H1 yields when a moving obstacle reaches its held pose between replay checkpoints', async () => {
  const { helperTrack } = await import(path.join(WEBSITE, 'public/modular-robot/helper-clearance.js'));
  const sample = time => ({ time, pose: { x: time, y: 0, z: 0, yaw: 0, slideZ: .68, reach: 0,
    gripOpen: .85, wheelAngle: 0, scanAngle: 0, visible: true } });
  const track = helperTrack(sample, (pose, frame) => frame.time >= .025 && pose.x < .05 ? 'bed' : null);
  assert.equal(track('staging', 0, .015).pose.visible, true);
  const obstructed = track('staging', 0, .03);
  assert.equal(obstructed.pose.visible, false);
  assert.equal(obstructed.reason, 'bed');
  assert.equal(track('staging', 0, .015).pose.visible, true, 'Seeking back restores the clear pose');
});

test('header navigation has no trailing-slash /modular-robot/research/ links and uses categorized groups', () => {
  const files = [
    path.join(WEBSITE, 'src/app/modular-robot/page.tsx'),
    path.join(WEBSITE, 'src/app/modular-robot/detail/Detail.tsx'),
    path.join(WEBSITE, 'src/app/modular-robot/_components/HeaderNav.tsx'),
    path.join(WEBSITE, 'src/app/modular-robot/research/page.tsx'),
  ];
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    assert.doesNotMatch(src, /\/modular-robot\/research\//, `Unexpected trailing slash link in ${path.basename(file)}`);
  }
  const navSrc = fs.readFileSync(path.join(WEBSITE, 'src/app/modular-robot/_components/HeaderNav.tsx'), 'utf8');
  assert.match(navSrc, /\/modular-robot\/research\$\{query\}/);
  assert.match(navSrc, /시뮬레이션/);
  assert.match(navSrc, /시험·연구/);
  assert.match(navSrc, /현장 안내/);
  assert.match(navSrc, /하드웨어/);
});
