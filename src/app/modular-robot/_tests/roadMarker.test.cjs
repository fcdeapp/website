/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const ts = require("typescript");
const map = require("../../../../public/modular-robot/journey/v124/seoul.json");
const source = readFileSync(resolve(__dirname, "../_components/roadMarker.ts"), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const moduleReady = import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

test("the truck faces along every projected road segment on all 72 ordered Seoul routes", async () => {
  const { roadMarker } = await moduleReady;
  assert.equal(Object.keys(map.routes).length, 72);
  for (const [name, { points }] of Object.entries(map.routes)) {
    const sample = roadMarker(points);
    const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
    const total = lengths.reduce((a, b) => a + b, 0);
    let distance = 0;
    for (const [i, length] of lengths.entries()) {
      if (!length) continue;
      const [a, b] = points[i], [u, v] = points[i + 1];
      const fraction = (distance + length / 2) / total;
      for (const [w, h] of [[1280, 500], [390, 540]]) {
        const { x, y, hi, angle } = sample(fraction, w / h);
        assert.equal(hi, i + 1, name);
        assert.ok(Math.hypot(x - (a + u) / 2, y - (b + v) / 2) < 1e-7, name);
        const dx = (u - a) * w / 1400, dy = (v - b) * h / 700;
        const radians = angle * Math.PI / 180;
        const dot = dx * Math.cos(radians) + dy * Math.sin(radians);
        assert.ok(dot / Math.hypot(dx, dy) > .999999, name);
      }
      distance += length;
    }
  }
});

test("manual seeks and repeated endpoints retain a forward heading", async () => {
  const { roadMarker } = await moduleReady;
  const sample = roadMarker([[8, 0], [8, 0], [0, 0], [0, 8], [0, 8]]);
  assert.equal(sample(1, 2).angle, 90);
  assert.equal(sample(0, 2).angle, 180);
  assert.equal(sample(.75, 2).angle, 90);
  assert.equal(sample(.25, 2).angle, 180);
});
