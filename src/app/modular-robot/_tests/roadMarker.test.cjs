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
      const { x, y, hi, angle } = sample(fraction);
      assert.equal(hi, i + 1, name);
      assert.ok(Math.hypot(x - (a + u) / 2, y - (b + v) / 2) < 1e-7, name);
      const dx = u - a, dy = v - b;
      const radians = angle * Math.PI / 180;
      const dot = dx * Math.cos(radians) + dy * Math.sin(radians);
      assert.ok(dot / Math.hypot(dx, dy) > .999999, name);
      distance += length;
    }
  }
});

test("manual seeks and repeated endpoints retain a forward heading", async () => {
  const { roadMarker } = await moduleReady;
  const sample = roadMarker([[8, 0], [8, 0], [0, 0], [0, 8], [0, 8]]);
  assert.equal(sample(1).angle, 90);
  assert.equal(sample(0).angle, 180);
  assert.equal(sample(.75).angle, 90);
  assert.equal(sample(.25).angle, 180);
});

test("each road and both pins fit inside a single uniformly scaled frame", async () => {
  const { routeFrame } = await moduleReady;
  for (const [name, route] of Object.entries(map.routes)) {
    const [a, b] = name.split("__").map(id => map.points[id]);
    const points = [a, ...route.points, b];
    for (const ratio of [.36, .4, .5, .62, .97, 1.25, 1.49]) {
      const {scale, shiftX, shiftY} = routeFrame(points, ratio);
      const height = 1400 * ratio;
      const x = u => shiftX + scale * u;
      const y = v => (height - 700) / 2 + shiftY + scale * v;
      const extra = height > 700 ? 700 : 0;
      assert.ok(x(0) <= 1e-6 && x(1400) >= 1400-1e-6, name);
      assert.ok(y(-extra) <= 1e-6 && y(700+extra) >= height-1e-6, name);
      for (const [u, v] of points) {
        assert.ok(x(u) > 80 && x(u) < 1320, name);
        assert.ok(y(v) > 36 && y(v) < height-36, name);
      }
    }
  }
});

test("background and road graphics share a 2:1 viewBox with no stretch", () => {
  for(const path of ["v123/seoul","v124/seoul-north","v124/seoul-south"]) {
    const svg=readFileSync(resolve(__dirname,"../../../../public/modular-robot/journey",path+".svg"),"utf8");
    assert.match(svg.slice(0,150),/viewBox="0 0 1400 700"/);
    assert.doesNotMatch(svg.slice(0,150),/preserveAspectRatio="none"/);
  }
  const layout=readFileSync(resolve(__dirname,"../_components/FullMove.tsx"),"utf8");
  assert.doesNotMatch(layout,/preserveAspectRatio="none"/);
});
