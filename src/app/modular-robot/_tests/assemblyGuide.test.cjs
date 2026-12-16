/* eslint-disable @typescript-eslint/no-require-imports -- Node test suite uses CommonJS. */
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const path = require("node:path");
const {test} = require("node:test");
const {gunzipSync} = require("node:zlib");
const ts = require("typescript");

const assets = path.resolve(__dirname, "../../../../public/modular-robot");
const stepSource = path.resolve(__dirname, "../detail/assemblySteps.ts");

test("each drawing has alpha and a decodable CAD mesh, including both completed layouts", async () => {
  const {outputText} = ts.transpileModule(readFileSync(stepSource, "utf8"), {
    compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022},
  });
  const {assemblySteps} = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
  const {decodeAssemblyMesh} = await import(path.join(assets, "assembly-viewer.js"));
  const ids = assemblySteps.flatMap(({id, result}) => result ? [id, result] : [id]);

  assert.equal(assemblySteps.length, 19);
  assert.equal(new Set(ids).size, 21);

  for (const id of ids) {
    const base = path.join(assets, "assembly-guide");
    const poster = readFileSync(path.join(base, id + ".webp"));
    assert.equal(poster.toString("ascii", 8, 16), "WEBPVP8X", id);
    assert.ok(poster[20] & 0x10, `${id} must carry transparency for all backgrounds`);

    const raw = gunzipSync(readFileSync(path.join(base, "scene-" + id + ".bin.gz")));
    const view = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    const {metadata, groups} = decodeAssemblyMesh(view);
    assert.ok(groups.length > 0, id);
    assert.ok(metadata.arrows.flat(2).every(Number.isFinite), id);
    assert.equal(metadata.arrows.length === 0, assemblySteps.some(step => step.result === id), id);
    for (const group of groups) {
      assert.equal(group.positions.length, group.normals.length, id);
      assert.ok(group.indices.length > 0, id);
      assert.ok(group.indices.every(index => index < group.positions.length / 3), id);
    }
  }
});
