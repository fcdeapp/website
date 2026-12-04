/* eslint-disable @typescript-eslint/no-require-imports */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, file) => module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, file);
const { paginateQuestions } = require('../_lib/exam/pagination.ts');

test('four unequal questions share the lower row baseline in column reading order', () => {
  const [page] = paginateQuestions([210, 160, 300, 130], 500, false);
  assert.deepEqual(page.left, [{ index: 0, top: 0 }, { index: 1, top: 300 }]);
  assert.deepEqual(page.right, [{ index: 2, top: 0 }, { index: 3, top: 300 }]);
});
test('pagination reserves alignment space without dropping or clipping any question', () => {
  const heights = [300, 180, 400, 150, 500, 110, 140, 200, 170];
  const pages = paginateQuestions(heights, 500, false);
  assert.deepEqual(pages.flatMap(p => [...p.left, ...p.right].map(q => q.index)), heights.map((_, i) => i));
  for (const page of pages) {
    for (const q of [...page.left, ...page.right]) assert.ok(q.top + heights[q.index] <= 500);
    for (let row = 0; row < Math.min(page.left.length, page.right.length); row++)
      assert.equal(page.left[row].top, page.right[row].top);
  }
});
test('one question per column remains available and an empty paper has no placements', () => {
  const pages = paginateQuestions([20, 30, 40, 50, 60], 500, true);
  assert.equal(pages.length, 3);
  assert.ok(pages.every(p => p.left.length === 1 && p.right.length <= 1));
  assert.deepEqual(paginateQuestions([], 500, false), []);
});
test('invalid geometry cannot silently produce broken pages', () => {
  for (const h of [[NaN], [Infinity], [-1], [501]]) assert.throws(() => paginateQuestions(h, 500, false));
});
