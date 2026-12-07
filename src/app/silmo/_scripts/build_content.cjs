#!/usr/bin/env node
/* eslint-disable @typescript-eslint/no-require-imports -- a Node build script */
/**
 * Builds the 실모 website's runtime from the app's generated package (../silmo).
 *
 *   node src/app/silmo/_scripts/build_content.cjs [path/to/silmo-app]
 *
 * Writes only inside website/public/silmo and website/src/app/silmo/_lib. Content files are named
 * by their hash, so a new release never serves a stale file; the manifest maps each content id to
 * its file, size and SHA-256. The app's source data is read, never changed.
 */
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const site = path.resolve(__dirname, "../../../..");
const app = path.resolve(process.argv[2] || path.join(site, "../silmo"));
const out = path.join(site, "public/silmo");
const runtime = path.join(out, "runtime");
const lib = path.join(site, "src/app/silmo/_lib");
const read = (p) => fs.readFileSync(path.join(app, p));
const sha = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

// Content ids and their files, as the app bundles them.
const assets = String(read("generated/assets.ts"));
const entries = [...assets.matchAll(/"([^"]+)":\s*require\("\.\.\/content\/([^"]+)"\)/g)].map((m) => ({ id: m[1], source: m[2] }));
if (entries.length < 10) throw new Error("No content entries found in generated/assets.ts");

fs.rmSync(runtime, { recursive: true, force: true });
fs.mkdirSync(path.join(runtime, "content"), { recursive: true });
const files = {};
for (const { id, source } of entries) {
  const bytes = read("content/" + source);
  JSON.parse(String(bytes)); // every content file is JSON; fail rather than publish a broken one
  const digest = sha(bytes);
  const file = digest.slice(0, 24) + ".json";
  fs.writeFileSync(path.join(runtime, "content", file), bytes);
  files[id] = { file, sha256: digest, bytes: bytes.length };
}
const catalogBytes = read("generated/catalog.json");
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

// The app's icons and bundled policy text, as modules for the site.
const icons = Function(`"use strict"; const exports = {}; ${String(read("generated/icons.ts")).replace(/export const icons\s*:\s*Record<string,\s*string>\s*=/, "exports.icons =")}; return exports.icons;`)();
fs.writeFileSync(path.join(lib, "icons.generated.json"), JSON.stringify(icons));
fs.copyFileSync(path.join(app, "src/services/policies/bundled.ko.json"), path.join(lib, "policies.ko.json"));

console.log(JSON.stringify({ version: catalog.version, files: Object.keys(files).length, icons: Object.keys(icons).length, font: !!font, answersPublished: Object.keys(files).filter((id) => id.endsWith(".answer")).length }));
