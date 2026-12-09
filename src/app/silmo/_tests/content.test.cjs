/* eslint-disable @typescript-eslint/no-require-imports -- a Node test */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const runtime = path.resolve(__dirname, "../../../../public/silmo/runtime");
const manifest = JSON.parse(fs.readFileSync(path.join(runtime, "manifest.json")));
const read = (id) => {
  assert.ok(manifest.files[id], "missing content id " + id);
  return JSON.parse(fs.readFileSync(path.join(runtime, "content", manifest.files[id].file)));
};

test("every runtime file matches its manifest size and hash, and nothing is left over", () => {
  const listed = new Set();
  for (const [id, entry] of Object.entries(manifest.files)) {
    assert.match(entry.file, /^[a-f0-9]{24}\.json$/, id);
    const bytes = fs.readFileSync(path.join(runtime, "content", entry.file));
    assert.equal(bytes.length, entry.bytes, id);
    assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), entry.sha256, id);
    listed.add(entry.file);
  }
  assert.deepEqual(fs.readdirSync(path.join(runtime, "content")).filter((f) => !listed.has(f)), []);
});

test("every chapter, question, answer and figure the site can open is shipped", () => {
  const catalog = read("catalog");
  const figures = (blocks) => (blocks || []).filter((b) => b && b.type === "figure" && b.assetKey).map((b) => b.assetKey);
  for (const chapter of catalog.chapters) {
    const c = read(chapter.id);
    assert.deepEqual(c.sections.map((s) => s.id), chapter.sections, chapter.id);
    for (const section of c.sections) for (const f of section.figures) if (f.assetKey) read(f.assetKey);
  }
  for (const q of catalog.questions) {
    const question = read(q.id);
    const answer = read(q.id + ".answer");
    assert.ok(question.options.some((o) => o.id === answer.answer), q.id + " answer among options");
    for (const key of [...figures(question.blocks), ...figures(answer.steps)]) read(key);
  }
  for (const s of catalog.sections) assert.ok(catalog.chapters.some((c) => c.id === s.chapterId), s.id);
  assert.ok(Array.isArray(read("search")));
  assert.equal(catalog.version, "0.8.4");
  assert.equal((catalog.publisherSources || []).length, 20);
  const sources = new Set(catalog.publisherSources.map((s) => s.sourceId));
  let alignments = 0;
  for (const chapter of catalog.chapters) {
    const c = read(chapter.id);
    for (const section of c.sections) {
      for (const p of section.paragraphs) {
        const chars = Array.from(p.text);
        for (const a of p.publishers || []) {
          alignments++;
          assert.equal(chars.slice(a.start, a.end).join(""), a.exact, a.id);
          for (const ref of a.references) assert.ok(sources.has(ref.sourceId), ref.sourceId);
        }
      }
    }
  }
  assert.ok(alignments >= 1423);
});
