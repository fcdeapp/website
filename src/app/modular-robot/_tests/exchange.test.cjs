/* eslint-disable @typescript-eslint/no-require-imports -- Node tests of the published views */
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { createRequire } = require("node:module");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

const root = join(__dirname, "..");
function load(file, modules = {}) {
  const path = join(root, file);
  const { diagnostics, outputText } = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    reportDiagnostics: true,
  });
  assert.deepEqual(diagnostics, []);
  const mod = {};
  new Function("require", "exports", outputText)(name => {
    if (name in modules) return modules[name];
    if (name.endsWith(".module.css")) return { __esModule: true, default: {} };
    if (name === "next/image") return { __esModule: true, default: () => null };
    return createRequire(path)(name);
  }, mod);
  return mod;
}
const exchange = load("_components/exchange.tsx");
const quote = load("detail/currentQuote.ts"), math = load("detail/math.ts"), sources = load("detail/sources.ts");
const empty = { __esModule: true, default: () => null };
const shared = { "../_components/exchange": exchange };
const views = {
  current: load("detail/CurrentHardware.tsx", shared).CurrentCost,
  transport: load("detail/LiveQuote.tsx", { ...shared, "./currentQuote": quote }).default,
  archive: load("detail/LegacyEstimate.tsx", { ...shared, "./math": math, "./sources": sources, "./AssemblyGuide": empty }).default,
  bench: load("testing/Estimate.tsx", { ...shared, "./parts": load("testing/parts.ts") }).default,
};
const text = (view, en) => renderToStaticMarkup(React.createElement(view, { en, home: "/" }))
  .replace(/<small[^>]*data-exchange-rate.*?<\/small>/g, "").replace(/<[^>]+>/g, " ");

test("English price views show dollars and Korean views keep won", () => {
  for (const [name, view] of Object.entries(views)) {
    const english = text(view, true), korean = text(view, false);
    assert.doesNotMatch(english, /₩|KRW|\d원|NaN|undefined|Infinity/, name);
    assert.match(english, /\$\s*\d/, name);
    assert.match(korean, /[\d ](?:만 )?원/, name);
    assert.doesNotMatch(korean, /converted at|NaN|undefined/, name);
    const html = renderToStaticMarkup(React.createElement(view, { en: true, home: "/" }));
    assert.match(html, /US\$1 = ₩1,331\.45<\/a> · 2 Jan 2027/, name);
    assert.doesNotMatch(renderToStaticMarkup(React.createElement(view, { en: false, home: "/" })), /data-exchange-rate/, name);
  }
  assert.match(text(views.current, true), /≈\s+\$8,070/);
});

test("the app link panel quotes dollars in English and won in Korean", () => {
  const order = { distance: 8, count: 6, kg: 54, estimate: [192000, 257000], review: false, confirmed: false, robot: "S1", control: "active" };
  const { LinkPanel } = load("app/Editor.tsx", { ...shared, "./contract": { describe: String }, "./Phone": { orderText: () => "" },
    "../_data/furnitureLabels": {}, "../_data/siteNames": {} });
  const panel = en => renderToStaticMarkup(React.createElement(LinkPanel, {
    en, t: (ko, english) => en ? english : ko, plan: {}, trial: { order }, go() {}, cancel() {} }));
  assert.match(panel(true), /<strong>\$144 – \$193<\/strong><small data-exchange-rate/);
  assert.match(panel(false), /<strong>192,000 – 257,000 원<\/strong><small>모의 금액/);
});

test("the first budget and the order record follow the page language", () => {
  const dock = { __esModule: true, default: props => React.createElement("div", null, Object.values(props).flat().map((item, i) =>
    item?.content ? React.createElement("div", { key: i }, item.content) : null)) };
  const engineering = load("_components/Engineering.tsx", { "./exchange": exchange, "./IslandDock": dock, "next/dynamic": { __esModule: true, default: () => () => null },
    "./Hardware128": empty, "./Electronics122": empty }).default;
  const archive = lang => renderToStaticMarkup(React.createElement(engineering, { lang, earlier: true, onScene() {} }));
  assert.match(archive("en"), /budget cap is \$4,510 for/);
  assert.match(archive("en"), /data-exchange-rate/);
  assert.doesNotMatch(archive("en").replace(/<small[^>]*data-exchange-rate.*?<\/small>/g, ""), /KRW|₩/);
  assert.match(archive("ko"), /6,000,000원/);
  // The order record needs the 3D series, so check its source sentence instead of the whole view.
  const source = readFileSync(join(root, "_components/Study1232.tsx"), "utf8").match(/"(Apgujeong Hyundai 10 [^"]+)"/)[1];
  assert.match(exchange.inDollars(source, exchange.savedRate), /estimated \$144–\$193 for/);
});

test("the remaining English won prices are all written for conversion", () => {
  const rate = { date: "2027-01-02", krw: 1331.45 };
  assert.equal(exchange.inDollars("₩3,200 each, free above ₩100,000, ₩192,000–₩257,000, ₩2,400,000–₩3,300,000", rate),
    "$2.40 each, free above $75, $144–$193, $1,800–$2,480");
  const notes = [...Object.values(sources.parts).map(part => part[1]), ...quote.items.map(item => item.note[1])];
  for (const note of notes) assert.doesNotMatch(exchange.inDollars(note, rate), /₩|KRW/, note);
});

test("dollar listings stay exact and each dollar sheet adds up to the cent", () => {
  for (const krw of [1331.45, 1502.1]) {
    const sheet = quote.dollarList({ R01: "90000" }, krw), row = id => sheet.lines.find(line => line.id === id);
    assert.equal(row("H04").total, 120);
    assert.equal(row("P02").total, Math.round(51200 / krw * 100) / 100);
    assert.equal(row("P01").listed, Math.round(90.51 * 8 * quote.fx.usdPerEur * 100) / 100);
    assert.equal(row("R01").total, Math.round(90000 / krw * 100) / 100);
    const cents = sheet.lines.reduce((sum, line) => sum + Math.round((line.total ?? 0) * 100), 0);
    assert.equal(Math.round(sheet.total * 100), cents);
    assert.equal(Math.round(sheet.published * 100), Math.round(sheet.listing * 100) + Math.round(sheet.index * 100) + Math.round(sheet.shipping * 100));
  }
  const { items } = require("../_data/detail.json");
  const dollars = math.estimate(math.inCents(items, 1331.45, 1.0704), "A", {}, false);
  assert.ok(dollars.lines.every(line => Number.isInteger(line.total)));
  assert.equal(dollars.total, dollars.net + dollars.paid + dollars.reserve);
  const p01 = dollars.lines.find(line => line.id === "P01");
  assert.equal(p01.total, 6000 * p01.qty);
});

test("only a plausible USD to KRW answer replaces the saved rate", async () => {
  const good = { date: "2027-01-05", base: "USD", quote: "KRW", rate: 1340.5 };
  assert.deepEqual(exchange.readRate(good), { date: "2027-01-05", krw: 1340.5 });
  for (const bad of [null, {}, { ...good, rate: "1340" }, { ...good, rate: 0.00075 }, { ...good, rate: NaN }, { ...good, base: "KRW", quote: "USD" }, { ...good, date: "today" }])
    assert.equal(exchange.readRate(bad), null);
  const original = globalThis.fetch;
  const answers = [() => Promise.reject(new Error("offline")), () => Promise.resolve({ ok: false }), () => Promise.resolve({ ok: true, json: async () => good })];
  const asked = [];
  globalThis.fetch = url => { asked.push(url); return answers.shift()(); };
  try {
    const fresh = load("_components/exchange.tsx");
    await fresh.loadRate(); await fresh.loadRate(); await fresh.loadRate(); await fresh.loadRate();
    // Failures are retried, and one success serves every later view.
    assert.deepEqual(asked, Array(3).fill("https://api.frankfurter.dev/v2/rate/USD/KRW"));
  } finally { globalThis.fetch = original; }
});
