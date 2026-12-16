/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { gunzipSync } = require('node:zlib');

const WEBSITE = path.resolve(__dirname, '../../../..');
const ASSETS = path.join(WEBSITE, 'public/modular-robot');
const v1213a = require('../_data/v1213a.json');
const bench = require('../_data/research_bench.json');

test('v1213a.json and research_bench.json satisfy verified v1.2.13-a counts and zero path/qpos leaks', () => {
  const raw = fs.readFileSync(path.join(__dirname, '../_data/v1213a.json'), 'utf8');
  assert.doesNotMatch(raw, /\/Users\//);
  assert.doesNotMatch(raw, /"qpos"/);
  assert.equal(v1213a.version, '1.2.13-a');
  assert.equal(v1213a.runs, 64);
  assert.equal(v1213a.passed, 64);
  assert.equal(v1213a.cases.length, 31);
  assert.equal(v1213a.numericalCheck.length, 2);
  assert.ok(v1213a.numericalCheck.every(r => r.passed));
  assert.equal(v1213a.verification.runs, 66);
  assert.equal(v1213a.verification.frames, 41085);
  assert.equal(v1213a.verification.codeMatchesFreeze, true);
  assert.equal(v1213a.verification.frozenBeforeRun, true);
  assert.equal(v1213a.verification.disagreements, 0);
  assert.equal(v1213a.limits.bar_z_mm['2'], '3/3');
  assert.equal(v1213a.limits.bar_z_mm['4'], '0/3');

  assert.equal(bench.v1213a.passed, 64);
  assert.equal(bench.v1213a.runs, 64);
  assert.equal(bench.obstacleDatasets.totalClips, 339);
});

test('v1.2.13-a serves verified MuJoCo 3D replay packs (nav, erect, carry)', async () => {
  const { record, unpackStudy } = await import(path.join(ASSETS, 'study-v126.js'));
  const replayCases = v1213a.cases.filter(c => c.asset);
  assert.equal(replayCases.length, 12);

  for (const [suite, sha] of Object.entries(v1213a.packs)) {
    const raw = fs.readFileSync(path.join(ASSETS, 'journey/v1213a', `${suite}.bin`));
    assert.equal(createHash('sha256').update(raw).digest('hex'), sha, `SHA mismatch for v1213a/${suite}.bin`);
    const pack = Uint8Array.from(gunzipSync(raw)).buffer;
    for (const c of replayCases.filter(x => x.suite === suite)) {
      const idx = Number(c.asset.split('/').at(-1));
      const rep = record(unpackStudy(pack, idx));
      assert.ok(rep.h.n > 30, c.id);
      assert.ok(Math.abs(rep.duration - c.duration_s) < 0.05, c.id);
      assert.ok(rep.poses.every(Number.isFinite), c.id);
      for (let j = 1; j < rep.h.n; j++) {
        assert.ok(rep.timeline[j * 9] > rep.timeline[(j - 1) * 9], `Non-increasing timestamp in ${c.id}`);
      }
      if (suite === 'erect' || suite === 'carry') {
        assert.ok(rep.h.belts.length === 2, `Missing strap tendons in ${c.id}`);
      }
    }
  }
});

test('P0 v0.4.0 and refreshed P1/P2 v0.5.0 obstacle packs decode cleanly', async () => {
  const p0 = JSON.parse(fs.readFileSync(path.join(ASSETS, 'journey/p0/index.json'), 'utf8'));
  const p1 = JSON.parse(fs.readFileSync(path.join(ASSETS, 'journey/obstacles/p1/index.json'), 'utf8'));
  const p2 = JSON.parse(fs.readFileSync(path.join(ASSETS, 'journey/obstacles/p2/index.json'), 'utf8'));

  assert.equal(p0.version, '0.4.0');
  assert.equal(Object.keys(p0.clips).length, 99);
  assert.equal(p1.version, '0.5.0');
  assert.equal(p1.sha256, '0dc5755f65c35904aa3604278af50434050bbb856aa927f8c77238cdfaa01c68');
  assert.equal(Object.keys(p1.clips).length, 100);
  assert.equal(p1.qa.updatedMotionContexts, 25);
  assert.equal(p2.version, '0.5.0');
  assert.equal(p2.sha256, '1d8b2d39a059e8bbf4fba5a3ec0fb8f05853297bc86d7be5c65e296d3b685276');
  assert.equal(Object.keys(p2.clips).length, 140);
  assert.equal(p2.qa.swivelTrials, 96);

  const { decodeObstacle } = await import(path.join(ASSETS, 'obstacles.js'));
  for (const [ds, sampleIds] of [['p1', ['A11', 'B18', 'C01', 'D06', 'D15']], ['p2', ['R01', 'S24', 'A17', 'O14', 'E01', 'E27']]]) {
    const idx = ds === 'p1' ? p1 : p2;
    for (const id of sampleIds) {
      const mKey = idx.clips[id].model;
      const mBuf = Uint8Array.from(gunzipSync(fs.readFileSync(path.join(ASSETS, 'journey/obstacles', ds, 'models', `${mKey}.bin`)))).buffer;
      const cBuf = Uint8Array.from(gunzipSync(fs.readFileSync(path.join(ASSETS, 'journey/obstacles', ds, 'clips', `${id}.bin`)))).buffer;
      const actor = decodeObstacle(mBuf, cBuf, id);
      const bounds = actor.frame();
      assert.ok(!bounds.isEmpty(), `${ds}/${id} bounds empty`);
      assert.ok(Number.isFinite(bounds.min.x + bounds.max.z), `${ds}/${id} non-finite bounds`);
      let boxCount = 0;
      actor.scan(actor.duration * 0.5, () => { boxCount++; });
      assert.ok(boxCount > 0, `${ds}/${id} scan yielded 0 boxes`);
    }
  }
});

test('P3/P4 stand-alone 3D replays preserve source case outcomes and mechanical motion', async () => {
  const { decodeObstacle } = await import(path.join(ASSETS, 'obstacles.js'));
  function readSet(dataset) {
    const dir = path.join(ASSETS, 'journey/obstacles', dataset);
    const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
    const parse = file => Uint8Array.from(gunzipSync(fs.readFileSync(path.join(dir, file)))).buffer;
    function replay(id) {
      const clip = index.clips[id];
      const replay = decodeObstacle(parse(`models/${clip.model}.bin`), parse(`clips/${id}.bin`), id);
      assert.ok(!replay.frame().isEmpty());
      assert.ok(Math.abs(replay.duration - clip.duration_s) < 0.00001);
      return replay;
    }
    return { index, replay };
  }
  const p3 = readSet('p3');
  const p4 = readSet('p4');
  assert.equal(p3.index.sha256, '5d4635840d1ba5e32373534af1e723a350a67a8575c026edd046728bb584f5b4');
  assert.equal(p4.index.sha256, '26f362946d886dff63e569e3746341b188b1434e24d990891fb56961a852c0e6');
  assert.equal(p3.index.version, '0.4.0');
  assert.equal(p4.index.version, '0.4.0');
  assert.equal(p3.index.qa.railTests, 2166);
  assert.equal(p4.index.qa.jobs, 288);
  assert.equal(Object.keys(p3.index.clips).length, 5);
  assert.equal(Object.keys(p4.index.clips).length, 72);

  const p3late = p3.replay('M01_late_parts_load');
  assert.equal(p3.index.clips.M01_late_parts_load.firstContactS, 13.8125);
  assert.equal(p3.index.clips.M01_late_sector_load.outcome, 'blocked');
  const swing = p3late.root.getObjectByName('swing');
  const carrier = p3late.root.getObjectByName('carrier');
  const initialRailY = carrier.position.y;
  assert.equal(swing.quaternion.z, 0);
  p3late.pose(p3late.duration);
  assert.ok(swing.quaternion.z > 0.35);
  assert.ok(carrier.position.y > initialRailY + 2);

  const p4loose = p4.replay('H03_loose_held');
  const p4released = p4.replay('H03_released_held');
  assert.equal(p4.index.clips.H03_secured_held.outcome, 'passed');
  assert.equal(p4.index.clips.H03_loose_held.contactPair, 'shoe0:cr_cover;shoe1:cr_cover');
  assert.equal(p4.index.clips.H03_released_held.contactPair, 'chassis:cr_cover');
  assert.equal(p4.index.clips.H03_loose_watch.brakeS, 0.9333333333333333);
  const looseHinge = p4loose.root.getObjectByName('cr_lid');
  const releasedHinge = p4released.root.getObjectByName('cr_lid');
  p4loose.pose(0.8);
  p4released.pose(0.8);
  assert.ok(Math.abs(releasedHinge.quaternion.x) > Math.abs(looseHinge.quaternion.x) + 0.1);
});

test('seeded prepareMove integrates P0/P1/P2 pools without indoor bicycles or collisions across 6 seeds', async () => {
  const prevFetch = globalThis.fetch;
  globalThis.fetch = async resource => {
    const raw = typeof resource === 'string' ? resource : String(resource?.url || resource);
    const urlPath = raw.startsWith('http') ? new URL(raw).pathname : raw;
    const diskPath = path.join(WEBSITE, 'public', urlPath.replace(/^\/+/, ''));
    if (!fs.existsSync(diskPath)) return new Response('Not found', { status: 404 });
    return new Response(fs.readFileSync(diskPath), {
      status: 200,
      headers: { 'content-type': diskPath.endsWith('.json') ? 'application/json' : 'application/octet-stream' },
    });
  };
  try {
    const T = await import(path.join(ASSETS, 'three.module.min.js'));
    const { CORRIDOR_OBSTACLE_POOL } = await import(path.join(ASSETS, 'autonomy.js'));
    const { prepareMove } = await import(path.join(ASSETS, 'move-v123.js'));

    // Strictly ban bicycles, scooters, motorcycles, birds inside corridor pool
    assert.equal(CORRIDOR_OBSTACLE_POOL.some(o => ['bicycle', 'bird', 'moto', 'scooter'].includes(o.category) || /^B\d+/.test(o.id)), false);

    const read = (relPath, signal, binary) => {
      signal?.throwIfAborted();
      const raw = fs.readFileSync(path.join(ASSETS, 'journey', relPath));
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

    for (const seed of [1213, 2401, 5509, 7731, 9012, 12107]) {
      const mount = await prepareMove(read, new AbortController().signal, 'towerpalace', 'onebailey', undefined, '07', {
        metres: 5200,
        alignment: 5,
        heightConflict: false,
        obstacleSeed: seed,
      });
      const info = mount(makeView()).info;
      assert.ok(info.drive.events.length >= 2, `Expected >=2 events for seed ${seed}`);
      for (const ev of info.drive.events) {
        if (ev.zone === 'corridor') {
          assert.notEqual(ev.category, 'bicycle');
          assert.notEqual(ev.category, 'bird');
        }
        assert.ok(ev.lower > 0 && ev.load > 0, `Seed ${seed} event ${ev.id} overlapped stopped rig`);
        const reading = info.sense(ev.hold + 0.25);
        assert.ok(reading.decision.mode.startsWith('YIELD_'));
      }
    }
  } finally {
    globalThis.fetch = prevFetch;
  }
});
