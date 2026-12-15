/* eslint-disable @typescript-eslint/no-require-imports */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const WEBSITE = path.resolve(__dirname, '../../../..');
const BACKEND = path.resolve(WEBSITE, '../backend');
const BENCH_PATH = path.join(WEBSITE, 'src/app/modular-robot/_data/research_bench.json');
const SIM_ENGINE_PATH = path.join(WEBSITE, 'src/app/modular-robot/research/simEngine.ts');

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
  assert.equal(eunma.cabin.backM, 1.755);

  assert.equal(bench.v1210a.version, '1.2.10-a');
  assert.equal(bench.v1210a.total, 20);
  assert.equal(bench.v1210a.passed, 20);
  assert.equal(bench.v1210a.rows.length, 20);

  assert.equal(bench.v1210b.version, '1.2.10-b');
  assert.equal(bench.v1210b.total, 24);
  assert.equal(bench.v1210b.passed, 22);
  assert.equal(bench.v1210b.failed, 2);
  assert.equal(bench.v1210b.zeroResetAll, true);
  assert.equal(bench.v1210b.rows.length, 24);
});

test('backend EDITABLE_ROBOT_KEYS stay aligned with frontend simEngine defaultRobotConfig keys', () => {
  const bench = JSON.parse(fs.readFileSync(BENCH_PATH, 'utf8'));
  const { EDITABLE_ROBOT_KEYS } = require(path.join(BACKEND, 'deulso/index.js'));
  const simSrc = fs.readFileSync(SIM_ENGINE_PATH, 'utf8');

  for (const key of EDITABLE_ROBOT_KEYS) {
    assert.ok(Object.hasOwn(bench.defaultRobotConfig, key), `Missing defaultRobotConfig key: ${key}`);
    assert.ok(simSrc.includes(`key: "${key}"`), `Missing EDITABLE_FIELDS metadata in simEngine.ts for: ${key}`);
  }
});
