/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner uses CommonJS. */
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const ts = require("typescript");

const research = join(__dirname, "../research");
const component = readFileSync(join(research, "MaterialFrictionReview.tsx"), "utf8");
const wrapper = readFileSync(join(research, "ResearchWorkbench.tsx"), "utf8");
const compiled = ts.transpileModule(component, {
  compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
  reportDiagnostics: true,
});
const output = { exports: {} };
function load(name) {
  return name.endsWith(".module.css")
    ? { default: new Proxy({}, { get: (_, label) => String(label) }) }
    : require(name);
}
new Function("require", "exports", compiled.outputText)(load, output.exports);
const render = en => renderToStaticMarkup(React.createElement(output.exports.default, { en }));

test("renders correct Korean or English evidence and effective-value distinctions", () => {
  assert.deepEqual(compiled.diagnostics, []);
  const ko = render(false);
  const en = render(true);
  assert.match(ko, /9개 단지/);
  assert.match(ko, /100종 · 147개 상태/);
  assert.match(ko, /미끄럼 마찰 기본값 0\.45/);
  assert.match(ko, /마찰계수는 기록하지 않았습니다/);
  assert.match(en, /9 apartment complexes/);
  assert.match(en, /100 furniture products · 147 model states/);
  assert.match(en, /sliding-friction default of 0\.45/);
  assert.match(en, /MuJoCo <strong>0\.60<\/strong>/);
  assert.match(en, /PhysX <strong>0\.65<\/strong>/);
  assert.match(en, /Read directly from an active wheel–floor contact/);
  assert.match(en, /did not log the effective friction coefficient/);
  assert.match(en, /<section class="journalGroup materialReview"/);
  assert.match(en, /truck liftgates/);
  assert.match(en, /No physics settings changed/);
  assert.doesNotMatch(ko, /library_file_id|libfile_|\.zip|\/Volumes\/|file:\/\//);
  assert.doesNotMatch(en, /library_file_id|libfile_|\.zip|\/Volumes\/|file:\/\//);
});

test("registers one new closed-by-default island without loading any scene", () => {
  assert.equal(wrapper.match(/id: "research-materials"/g)?.length, 1);
  assert.equal(wrapper.match(/renderIsland\("research-materials"/g)?.length, 1);
  assert.match(wrapper, /setActiveIsland\] = useState<IslandId \| null>\(null\)/);
  assert.match(wrapper, /\(visitedIslands\.has\(id\) \|\| mountForCapture\) && content/);
  assert.doesNotMatch(component, /fetch\(|<iframe|<script|from ".\/simEngine"/);
});
