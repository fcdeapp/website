/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const ts = require("typescript");

const source = readFileSync(resolve(__dirname, "../_components/introMotion.ts"), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const motion = import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

test("the same scroll position shows a departure on descent and a parked module on return", async () => {
  const sample = (await motion).introMotion();
  const initial = sample(0, 1000, 0);
  const down = sample(400, 1000, 100);
  assert.equal(Math.round(60 * down.travel), 36);
  assert.ok(down.rest < .02);
  assert.equal(sample(700, 1000, 200).travel, 1);
  sample(1800, 1000, 300);
  const up = sample(400, 1000, 400);
  assert.equal(up.returning, true);
  assert.equal(up.travel, 0);
  assert.equal(up.film, 0);
  assert.ok(up.rest > .55 && up.settle > 0);
  assert.deepEqual(sample(-40, 1000, 500), initial);
});

test("trackpad jitter holds the shot and a mid-scroll turn finishes even at rest", async () => {
  const sample = (await motion).introMotion();
  const down = sample(420, 1000, 0);
  assert.deepEqual(sample(416, 1000, 10), down);
  assert.deepEqual(sample(412, 1000, 20), down);
  const turn = sample(410, 1000, 30);
  assert.ok(turn.returning && turn.blending && turn.film > 0 && turn.film < 1);
  assert.ok(turn.travel < down.travel && turn.travel > 0);
  const up = sample(410, 1000, 410);
  assert.ok(up.returning && !up.blending && up.rest > .49);
  assert.equal(up.travel + up.film, 0);
  assert.deepEqual(sample(417, 1000, 430), up);
  assert.ok(sample(425, 1000, 450).blending);
  const resumed = sample(425, 1000, 860);
  assert.ok(!resumed.returning && resumed.film === 1 && resumed.travel > 0);
});

test("rapid direction changes remain bounded and a jump to the top resets the pose", async () => {
  const sample = (await motion).introMotion();
  const initial = sample(0, 600, 0);
  for (const [i, y] of [220, 190, 231, 194, 205, 150, 322, 71, 640, 580, 195].entries()) {
    const state = sample(y, 600, (i + 1) * 16);
    for (const key of ["travel", "film", "settle", "drift", "rest"]) {
      assert.ok(state[key] >= 0 && state[key] <= 1, key);
    }
  }
  assert.deepEqual(sample(0, 600, 200), initial);
});

test("returning title clears the sticky bar before appearing in a stacked layout", async () => {
  const sample = (await motion).introMotion();
  sample(1000, 1000, 0);
  const clipped = sample(480, 1000, 100, 185);
  assert.equal(clipped.rest, 0);
  assert.equal(clipped.inset, 160);
  const clear = sample(400, 1000, 150, 55);
  assert.equal(clear.inset, 55);
  assert.ok(clear.rest > .55);
  assert.equal(sample(200, 1000, 200, -10).inset, 0);
});
