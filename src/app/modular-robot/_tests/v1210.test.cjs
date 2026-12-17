/* eslint-disable @typescript-eslint/no-require-imports */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');

const WEBSITE = path.resolve(__dirname, '../../../..');
const DATA = path.join(WEBSITE, 'src/app/modular-robot/_data/v1210.json');
const V1210_PUBLIC = path.join(WEBSITE, 'public/modular-robot/journey/v1210');
const JOURNEY_PUBLIC = path.join(WEBSITE, 'public/modular-robot/journey');

const toArrayBuffer = u8 => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);

function stubPublicFetch() {
  const previous = globalThis.fetch;
  globalThis.fetch = async resource => {
    const raw = typeof resource === 'string' ? resource : String(resource?.url || resource);
    const urlPath = raw.startsWith('http') ? new URL(raw).pathname : raw;
    const diskPath = path.join(WEBSITE, 'public', urlPath.replace(/^\/+/, ''));
    if (!fs.existsSync(diskPath)) {
      return new Response('Not found', { status: 404 });
    }
    const buf = fs.readFileSync(diskPath);
    return new Response(buf, {
      status: 200,
      headers: {
        'content-type': diskPath.endsWith('.json') ? 'application/json' : 'application/octet-stream',
      },
    });
  };
  return () => {
    globalThis.fetch = previous;
  };
}

test('v1.2.10 dataset and journey index reconcile accurately', () => {
  const data = JSON.parse(fs.readFileSync(DATA, 'utf8'));
  const index = JSON.parse(fs.readFileSync(path.join(V1210_PUBLIC, 'index.json'), 'utf8'));

  assert.equal(data.version, '1.2.10');
  assert.equal(data.full, 336);
  assert.equal(data.smoke, 71);
  assert.equal(data.logicChecks, 139);
  assert.equal(data.continuousRoutesVerified, 0);
  assert.equal(data.replayRuns, 194);
  assert.equal(data.stageMatrix.length, 117);

  assert.deepEqual(data.sensorSpec.guardLayersMm, [35, 85, 186, 440, 1220, 1760]);
  assert.equal(data.sensorSpec.frontRays, 609);
  assert.equal(data.sensorSpec.frontHeightMm, 155);
  assert.equal(data.sensorSpec.guardRays, 181);
  assert.equal(data.sensorSpec.freshnessLimitMs, 120);

  assert.equal(index.version, '1.2.10');
  const expectedCounts = {
    paired: 136,
    align: 35,
    exit: 6,
    gate: 13,
    link: 4,
    elevator: 42,
    portal: 24,
    truck: 40,
    street: 18,
    scout: 18,
  };
  let totalRuns = 0;
  for (const [suite, expected] of Object.entries(expectedCounts)) {
    assert.equal(index[suite].length, expected, `Expected ${expected} runs in index.${suite}`);
    totalRuns += index[suite].length;
  }
  assert.equal(totalRuns, 336);

  const bundledRuns = index.paired.length + index.align.length + index.exit.length + index.gate.length + index.link.length;
  assert.equal(bundledRuns, 194);
});

test('all 194 bundled v1.2.10 3D replays, observation packets, and telemetry packets decode cleanly', async () => {
  const index = JSON.parse(fs.readFileSync(path.join(V1210_PUBLIC, 'index.json'), 'utf8'));
  const { unpackStudy, record } = await import(path.join(WEBSITE, 'public/modular-robot/study-v126.js'));

  const cache = new Map();
  const loadBundle = filename => {
    if (!cache.has(filename)) {
      const gz = fs.readFileSync(path.join(V1210_PUBLIC, filename));
      cache.set(filename, toArrayBuffer(gunzipSync(gz)));
    }
    return cache.get(filename);
  };

  const runs = [...index.paired, ...index.align, ...index.exit, ...index.gate, ...index.link];
  assert.equal(runs.length, 194);

  for (const run of runs) {
    const match = /^study1210\/((?:paired|align|exit|gate|link)-\d{3})\/(\d{1,2})$/.exec(run.asset);
    assert.ok(match, `Invalid asset key: ${run.asset}`);
    const [, bundle, slotStr] = match;
    const slot = Number(slotStr);

    // 1. 3D motion replay
    const bodyBuf = unpackStudy(loadBundle(`${bundle}.bin`), slot);
    const rec = record(bodyBuf);
    assert.ok(rec.poses.length > 0, `Empty poses for ${run.asset}`);
    assert.ok(rec.duration > 0, `Non-positive duration for ${run.asset}`);

    // 2. Recorded observation packet (609-ray front + 2 sides + optional 6x181 guard layers)
    const obsBuf = unpackStudy(loadBundle(`obs-${bundle}.bin`), slot);
    const view = new DataView(obsBuf);
    const headerLen = view.getUint32(0, true);
    const header = JSON.parse(Buffer.from(obsBuf, 4, headerLen).toString('utf8'));
    assert.equal(header.version, '1.2.10', `Unexpected obs version for ${run.asset}`);
    assert.ok(header.n > 0, `Zero command rows for ${run.asset}`);

    const cmdBytes = header.n * 7 * 4;
    const frameStride = 4 + 611 * 2 + (header.hasGuard ? 6 * 181 * 2 : 0);
    const payloadBytes = obsBuf.byteLength - 4 - headerLen - cmdBytes;
    assert.ok(payloadBytes >= frameStride && payloadBytes % frameStride === 0, `Misaligned obs frames for ${run.asset}`);

    // 3. Telemetry series (4 floats per sample: time, battery, optional clearance, tracking error)
    const telBuf = unpackStudy(loadBundle(`tel-${bundle}.bin`), slot);
    assert.equal(telBuf.byteLength % 16, 0, `Misaligned float32x4 telemetry for ${run.asset}`);
    const tel = new Float32Array(telBuf);
    assert.ok(tel.length >= 4, `Empty telemetry for ${run.asset}`);
    assert.ok(Number.isFinite(tel[0]), `Non-finite timestamp in ${run.asset}`);
    assert.ok(tel.every(v => Number.isFinite(v) || Number.isNaN(v)), `Infinite telemetry value in ${run.asset}`);
  }
});

test('move-v123.js info.sense computes 609-ray front, 2 sides, 6-layer guard planes, and live yields', async () => {
  const restoreFetch = stubPublicFetch();
  try {
    const T = await import(path.join(WEBSITE, 'public/modular-robot/three.module.min.js'));
    const { prepareMove } = await import(path.join(WEBSITE, 'public/modular-robot/move-v123.js'));

    const read = (relPath, signal, binary) => {
      signal?.throwIfAborted();
      const raw = fs.readFileSync(path.join(JOURNEY_PUBLIC, relPath));
      if (binary) return Promise.resolve(toArrayBuffer(raw));
      return Promise.resolve(JSON.parse(raw.toString('utf8')));
    };

    const controller = new AbortController();
    const mount = await prepareMove(
      read,
      controller.signal,
      'apgujeong',
      'jamsil',
      undefined,
      '07',
      { metres: 12000, alignment: 5, heightConflict: false, referenceCorridor: true }
    );

    const box = new T.BoxGeometry(1, 1, 1);
    const mats = new Map();
    const view = {
      scene: new T.Scene(),
      camera: new T.PerspectiveCamera(45, 16 / 9, 0.1, 100),
      sun: {
        shadow: {
          camera: { left: -4, right: 4, bottom: -4, top: 4, updateProjectionMatrix() {} },
          normalBias: 0,
        },
        target: { position: new T.Vector3() },
        position: new T.Vector3(),
      },
      box,
      cut: new T.Plane(),
      skirting: new T.Plane(new T.Vector3(0, 0, -1), 0.21),
      foreground: new T.Plane(),
      aboveSkirting: new T.Plane(new T.Vector3(0, 0, 1), -0.21),
      approachCut: new T.Plane(new T.Vector3(0, 0, -1), 2.5),
      treeCut: new T.Plane(new T.Vector3(0, 0, 1), 0),
      dataset: { mode: 'move' },
      clientWidth: 1280,
      clientHeight: 720,
      material(color) {
        if (!mats.has(color)) mats.set(color, new T.MeshStandardMaterial({ color }));
        return mats.get(color);
      },
      block(parent, size, position, color) {
        const mesh = new T.Mesh(box, view.material(color));
        mesh.position.fromArray(position);
        mesh.scale.fromArray(size);
        parent.add(mesh);
        return mesh;
      },
      buildRoom() {
        return {};
      },
      dispatchEvent() {},
      renderFrame() {},
    };

    const { info, draw } = mount(view);
    assert.equal(typeof info.sense, 'function');
    assert.ok(info.duration > 0);
    assert.ok(info.drive?.events?.length >= 2);

    const start = info.sense(0);
    assert.equal(start.scan.front.length, 609);
    assert.equal(start.scan.sides.length, 2);
    assert.equal(start.scan.guard.length, 6);
    for (const layer of start.scan.guard) assert.equal(layer.length, 181);
    assert.equal(start.decision.mode, 'FLOOR_PICKUP');
    assert.equal(start.decision.activeSource, 'illustration');
    const bedroom = info.chapters.find(chapter => chapter.action === 'bedroom');
    assert.equal(info.sense(bedroom.time + .1).decision.mode, 'BEDROOM_EXIT');
    assert.ok(start.decision.summaryKo.length > 0 && start.decision.summaryEn.length > 0);
    assert.ok(start.timeline.length > 0);

    const h01Event = info.drive.events.find(e => e.id === 'H01');
    const d02Event = info.drive.events.find(e => e.id === 'D02');
    assert.ok(h01Event && d02Event);

    const h01Sense = info.sense(h01Event.hold + 0.25);
    assert.equal(h01Sense.decision.mode, 'YIELD_PERSON');
    assert.equal(h01Sense.decision.interlocks.guard, 'trigger');

    const d02Sense = info.sense(d02Event.hold + 0.25);
    assert.equal(d02Sense.decision.mode, 'YIELD_ANIMAL');
    assert.equal(d02Sense.decision.interlocks.guard, 'trigger');

    const departureChap = info.chapters.find(c => c.action === 'departure');
    assert.ok(departureChap);
    draw(departureChap.time + 0.5);
    const gateSense = info.sense(departureChap.time + 0.5);
    assert.equal(gateSense.decision.mode, 'GATE_DEPARTURE');
  } finally {
    restoreFetch();
  }
});
