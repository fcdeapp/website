#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports -- a Node build script */
/**
 * Builds the 실모 website's runtime.
 *
 *   node src/app/silmo/_scripts/build_content.cjs --dataset "<release>/탐구 데이터셋"
 *   node src/app/silmo/_scripts/build_content.cjs [path/to/silmo-app]
 *
 * With --dataset, the release folder is exported by export_dataset.py first; otherwise the app's own
 * generated package (../silmo) is used. Icons, policy text and the brand image always come from the app.
 *
 * Writes only inside website/public/silmo and website/src/app/silmo/_lib. Content files are named
 * by their hash, so a new release never serves a stale file; the manifest maps each content id to
 * its file, size and SHA-256. The app's source data is read, never changed.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const site = path.resolve(__dirname, "../../../..");
const args = process.argv.slice(2);
const datasetAt = args.indexOf("--dataset");
const app = path.resolve(args.find((a, i) => !a.startsWith("--") && i !== datasetAt + 1) || path.join(site, "../silmo"));
let source = app;
if (datasetAt >= 0) {
  source = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "silmo-export-"));
  const run = require("node:child_process").spawnSync("python3", [path.join(__dirname, "export_dataset.py"), path.resolve(args[datasetAt + 1]), source], { stdio: "inherit" });
  if (run.status !== 0) throw new Error("export_dataset.py failed");
}
const out = path.join(site, "public/silmo");
const runtime = path.join(out, "runtime");
const lib = path.join(site, "src/app/silmo/_lib");
const read = (p) => fs.readFileSync(path.join(app, p));
const readSource = (p) => fs.readFileSync(path.join(source, p));
const sha = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

// Content ids and their files, as the app bundles them.
const assets = String(readSource("generated/assets.ts"));
const entries = [...assets.matchAll(/"([^"]+)":\s*require\("\.\.\/content\/([^"]+)"\)/g)].map((m) => ({ id: m[1], source: m[2] }));
if (entries.length < 10) throw new Error("No content entries found in generated/assets.ts");

// Figures of earlier releases stay, so answers saved with an older question still draw their figures.
let previous = {};
try { previous = JSON.parse(fs.readFileSync(path.join(runtime, "manifest.json"))).files || {}; } catch { /* first build */ }
const kept = Object.entries(previous).filter(([id, e]) => id.startsWith("figure.") && fs.existsSync(path.join(runtime, "content", e.file)))
  .map(([id, e]) => [id, e, fs.readFileSync(path.join(runtime, "content", e.file))]);
fs.rmSync(runtime, { recursive: true, force: true });
fs.mkdirSync(path.join(runtime, "content"), { recursive: true });
const files = {};
for (const [id, e, bytes] of kept) { fs.writeFileSync(path.join(runtime, "content", e.file), bytes); files[id] = e; }
for (const { id, source: name } of entries) {
  const bytes = readSource("content/" + name);
  JSON.parse(String(bytes)); // every content file is JSON; fail rather than publish a broken one
  const digest = sha(bytes);
  const file = digest.slice(0, 24) + ".json";
  fs.writeFileSync(path.join(runtime, "content", file), bytes);
  files[id] = { file, sha256: digest, bytes: bytes.length };
}
const catalogBytes = readSource("generated/catalog.json");
const catalog = JSON.parse(String(catalogBytes));
const catalogFile = sha(catalogBytes).slice(0, 24) + ".json";
fs.writeFileSync(path.join(runtime, "content", catalogFile), catalogBytes);
files.catalog = { file: catalogFile, sha256: sha(catalogBytes), bytes: catalogBytes.length };
const fingerprint = sha(Buffer.from(JSON.stringify(files))).slice(0, 16);
fs.writeFileSync(path.join(runtime, "manifest.json"), JSON.stringify({ version: catalog.version, fingerprint, files }));

// Brand assets and the figure typeface.
fs.mkdirSync(path.join(out, "fonts"), { recursive: true });
fs.copyFileSync(path.join(app, "assets/Silmo_Icon.png"), path.join(out, "Silmo_Icon.png"));
const font = [path.join(site, "public/daewanggorae/fonts/NanumMyeongjo-Regular.ttf"), path.join(app, "node_modules/@expo-google-fonts/nanum-myeongjo/NanumMyeongjo_400Regular.ttf")].find((p) => fs.existsSync(p));
if (font) fs.copyFileSync(font, path.join(out, "fonts/NanumMyeongjo-Regular.ttf"));
// The paper's typefaces: 명조 for the questions (the release ships its OFL copies), 고딕 for the headings.
const fontDirs = [
  ...(datasetAt >= 0 ? ["통합과학 데이터셋 제작", "통합사회 데이터셋 제작"].map((d) => path.join(path.resolve(args[datasetAt + 1]), d, "문제/공통규격/fonts")) : []),
  path.join(site, "public/daewanggorae/fonts"),
  path.join(app, "assets/fonts/source"),
  path.join(app, "assets/fonts"),
];
// Tinos sets the folios, as in the app's PDF printer; every face is served here so the paper needs no web-font service.
for (const name of ["NanumMyeongjo-Bold.ttf", "NanumGothic-Regular.ttf", "NanumGothic-Bold.ttf", "NanumGothic-ExtraBold.ttf", "Tinos-Bold.ttf", "OFL-NanumGothic.txt", "OFL-NanumMyeongjo.txt", "OFL-Tinos.txt"]) {
  const from = fontDirs.map((d) => path.join(d, name)).find((p) => fs.existsSync(p));
  if (from) fs.copyFileSync(from, path.join(out, "fonts", name));
}

// The app's icons and bundled policy text, as modules for the site.
const icons = Function(`"use strict"; const exports = {}; ${String(read("generated/icons.ts")).replace(/export const icons\s*:\s*Record<string,\s*string>\s*=/, "exports.icons =")}; return exports.icons;`)();
fs.writeFileSync(path.join(lib, "icons.generated.json"), JSON.stringify(icons));
fs.copyFileSync(path.join(app, "src/services/policies/bundled.ko.json"), path.join(lib, "policies.ko.json"));

console.log(JSON.stringify({ version: catalog.version, files: Object.keys(files).length, icons: Object.keys(icons).length, font: !!font, answersPublished: Object.keys(files).filter((id) => id.endsWith(".answer")).length }));
