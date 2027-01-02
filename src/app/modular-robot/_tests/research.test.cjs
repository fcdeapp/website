/* eslint-disable @typescript-eslint/no-require-imports -- Node test runner uses CommonJS. */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../../../..");
const assets = path.join(root, "public/modular-robot");
const data = require("../_data/evidence.json");
const scene = JSON.parse(fs.readFileSync(path.join(assets, "scene.json")));
test("published aggregates match every matrix row", () => {
  assert.equal(data.cases.length, data.matrix.total);
  assert.equal(
    data.cases.filter((x) => x.screening).length,
    data.matrix.screening,
  );
  assert.equal(
    data.cases.filter((x) => x.research).length,
    data.matrix.research,
  );
  assert.ok(data.matrix.screening < data.matrix.total);
});
test("all recorded transforms preserve finite metre-space coordinates", () => {
  assert.equal(scene.poses.length, 6);
  assert.equal(
    new Set(scene.geoms.map((x) => x.name)).size,
    scene.geoms.length,
  );
  assert.ok(scene.geoms.every((g) => [3, 5, 6].includes(g.type)));
  for (const pose of scene.poses) {
    assert.equal(pose.transforms.length, scene.geoms.length);
    for (const t of pose.transforms) {
      assert.equal(t.p.length, 3);
      assert.equal(t.r.flat().length, 9);
      assert.ok([...t.p, ...t.r.flat()].every(Number.isFinite));
    }
  }
});
test("camera chart has actual matching configurations, not inferred optimum", () => {
  assert.deepEqual(
    data.vision.map((x) => x.cameras),
    [8, 12, 16, 20, 24],
  );
  assert.ok(
    data.vision.every(
      (x) => x.visible > 0 && x.visible < 100 && x.worstBlind > 0,
    ),
  );
});
for (const version of ["v124", "v125"]) test(version + " Cycles stills match frame 557 of each trial and the lift film is a local MP4", () => {
  const dir = path.join(assets, "journey", version);
  const { cases } = JSON.parse(fs.readFileSync(path.join(dir, "replay.json")));
  assert.equal(Object.keys(cases).length, 9);
  for (const site of Object.keys(cases)) {
    const trace = fs.readFileSync(path.join(dir, site + ".bin"));
    const at = 556 * 108 * 4;
    assert.equal(trace.readFloatLE(at).toFixed(2), "27.81");
    assert.equal(trace.readFloatLE(at + 8).toFixed(2), "50.82");
    const picture = fs.readFileSync(path.join(dir, "renders", site + ".webp"));
    assert.equal(picture.toString("ascii", 8, 12), "WEBP");
    assert.equal(picture.readUInt32LE(4) + 8, picture.length);
  }
  const film = fs.readFileSync(path.join(dir, "renders/onebailey.mp4"));
  assert.equal(film.toString("ascii", 4, 8), "ftyp");
  assert.ok(film.indexOf("moov") > 0 && film.indexOf("moov") < film.indexOf("mdat"));
});
const irFiles = new Map([
  ["ir/2027.01/DEULSO_IR_2027.01_KO.pdf", "eb04e82f44447b9ded3099a3ccbbe52838c80aee7f82f3d5ce961d9efcc9e30c"],
  ["ir/2027.01/DEULSO_IR_2027.01_EN.pdf", "2385f66acfb5f11b9bdbaa7480d6c456f9762d22d558175712414546ee07c27a"],
]);
test("both IR downloads are original PDFs and each has 17 preview slides", () => {
  const crypto = require("node:crypto");
  const slides = new Set();
  for (const [file, expected] of irFiles) {
    const source = fs.readFileSync(path.join(assets, file));
    assert.equal(crypto.createHash("sha256").update(source).digest("hex"), expected, file);
    const lang = path.basename(file, ".pdf").slice(-2).toLowerCase();
    for (let page = 1; page <= 17; page++) {
      const preview = fs.readFileSync(path.join(assets, path.dirname(file), `${lang}-${page}.webp`));
      assert.equal(preview.toString("ascii", 8, 12), "WEBP");
      assert.equal(preview.readUInt32LE(4) + 8, preview.length);
      slides.add(crypto.createHash("sha256").update(preview).digest("hex"));
    }
  }
  assert.equal(slides.size, 34);
});
const videoFiles = new Map([
  ["video/2027.01/DEULSO_VIDEO_2027.01_KO.mp4", "5e0a05cb10f0abfd967cebc660f3f221f3da982779c88142e4f46cae816abc8b"],
  ["video/2027.01/DEULSO_VIDEO_2027.01_EN.mp4", "e6cce233f6e95d138f18015665429772ac35eb509651b859d0bd0c8e1fa7c59b"],
  ["video/2027.01/ko.mp4", "477c8cfa1b4b83f005336db9cc6eccb6d45cdfc0fdaa19d3a716ce8d9e817978"],
  ["video/2027.01/en.mp4", "601f31b73b90c37fb44a14db27a00358f93d449f29ce3a1aea9b9d90fd41feea"],
]);
test("both intro videos stream, download at full size and fit the publishing limit", () => {
  const crypto = require("node:crypto");
  const { MAX_FILE_BYTES } = require("../../../../scripts/prepare-pages.cjs");
  const component = fs.readFileSync(path.join(__dirname, "../_components/VideoPreview.tsx"), "utf8");
  const sizes = component.match(/megabytes = \{ ko: (\d+), en: (\d+) \}/).slice(1).map(Number);
  for (const [file, expected] of videoFiles) {
    const film = fs.readFileSync(path.join(assets, file));
    assert.equal(crypto.createHash("sha256").update(film).digest("hex"), expected, file);
    assert.ok(film.length < MAX_FILE_BYTES, file);
    assert.equal(film.toString("ascii", 4, 8), "ftyp");
    // The index comes first so playback starts before the whole file arrives.
    assert.ok(film.indexOf("moov") > 0 && film.indexOf("moov") < film.indexOf("mdat"), file);
    // The visual sample entry stores width and height 24 bytes after its type.
    const at = film.indexOf("avc1", film.indexOf("stsd"));
    const size = [film.readUInt16BE(at + 28), film.readUInt16BE(at + 30)];
    assert.deepEqual(size, file.includes("DEULSO") ? [3840, 1646] : [1920, 824], file);
  }
  assert.deepEqual(["KO", "EN"].map(lang => Math.round(
    fs.statSync(path.join(assets, `video/2027.01/DEULSO_VIDEO_2027.01_${lang}.mp4`)).size / 1e6)), sizes);
  for (const lang of ["ko", "en"]) {
    const poster = fs.readFileSync(path.join(assets, `video/2027.01/${lang}.webp`));
    assert.equal(poster.toString("ascii", 8, 12), "WEBP");
    assert.equal(poster.readUInt32LE(4) + 8, poster.length);
  }
});
test("public assets contain no controller, CAD, archive or local paths", () => {
  const files = fs.readdirSync(assets, { recursive: true }).filter(x => fs.statSync(path.join(assets, x)).isFile());
  // The existing Seoul display tiles, map credits and gallery stills predate
  // v1.2.24. Pin the exact set and contents instead of allowing arbitrary
  // archives, images or HTML through the public asset guard.
  const crypto = require("node:crypto");
  const displays = files.filter(x =>
    /^journey\/launch-seoul-v090\/(?:[a-z0-9_]+\.dlsm\.gz|source\.html)$/.test(x) ||
    /^simulation-trials\/(?:isaac-gallery|f038)\/[a-z0-9-]+\.(?:jpg|png)$/.test(x));
  assert.equal(displays.length, 35);
  const manifest = crypto.createHash("sha256");
  for (const x of displays.sort()) {
    const src = fs.readFileSync(path.join(assets, x));
    const digest = crypto.createHash("sha256").update(src).digest("hex");
    manifest.update(x + " " + digest + "\n");
    if (x.endsWith(".gz")) assert.equal(require("node:zlib").gunzipSync(src).toString("ascii",0,4), "DS3D");
    if (x.endsWith(".png")) assert.equal(src.toString("hex",0,8), "89504e470d0a1a0a");
    if (x.endsWith(".jpg")) assert.equal(src.toString("hex",0,3), "ffd8ff");
  }
  assert.equal(manifest.digest("hex"), "9c75a94e01c4d35115d35f1488511b33b07823f0c721262b7673b9e6e0d6509b");
  // Pin the reviewed route, phase, fault and braking tables. Adding another table, even in the same
  // folder, must fail. v1225Publish checks every row against the study data.
  const tables = new Map([
    ["testing/measurement-log.csv", "b56e97e31fe662cdfbf7e3cc39b8778af96d4eb81e7fb2e4e1e8c063590f0c89"],
    ["testing/samples.csv", "5e5db77fa48621058eb791c331e1cd4ad5a4d9804c113811e36bd013514b0525"],
    ["field/validation/matrix.csv", "7c2a45f2e667bfba28fc0a694171137a0025946d17b0860a125b850fe3c2ccd6"],
    ["field/validation/loads.csv", "c0c7fdb93d27ce2ee17e1a0b0189ee08b9cdfc326e1de2c4e3546ac0eb3ad6dc"],
    ["field/validation/heavy.csv", "d1f122a709af3ae282496cdf6e56efb592d93eda70f9b854bef1056baecdb8a5"],
    ["trials-1233/a.csv", "28171fdd2231cc3c4b168d4a8f2b58867d359678dfde0471b1534b1f2529f631"],
    ["trials-1233/b-phases.csv", "431711074a86f3bba6c558069284986c6341be9d80879cb9e1a2f20ef2deebcf"],
    ["trials-1233/c-stops.csv", "8fb6ac39ca92a4fba8f9e623f2496cfe367fe00b4fb12c6539abc8cc649d121a"],
    ["trials-1233/d-braking.csv", "5c6054e38142d9f0811b4c437904a16e89e91ba7d267e8220755665cdf9c5d16"],
    ["trials-1233/d-incidents.csv", "44e7dce80b8098691e4046794b4a81cfc3a8164c221bf12ef7256817087bd2ae"],
    ["trials-1233/orders.csv", "823266cbd5a3e827060bcf626aa1363c508efc38376f880d472a0b55a509b77a"],
    ["trials-1233/screen.csv", "fc536707e62a2330b9d68fc4a17f9036b5612bf6989fc4d9290f4f147539b9ec"],
    ["journey/v1225/coverage.csv", "bb67fc6ec883e349054ca1a4fb0e86594b86233ea76df8e4e39f8d0af5f9d39d"],
    ["journey/v1225/orders.csv", "c5c8b44d4147dc32424d0921134d1392154ae371d081b9ca32bfa19bdfa90b50"],
  ]);
  for (const [key,expected] of tables) {
    const content = fs.readFileSync(path.join(assets,key));
    assert.equal(crypto.createHash("sha256").update(content).digest("hex"),expected,key);
    assert.doesNotMatch(content.toString("utf8"), /@|https?:|\.(?:npz|zip)|qvel|drive\.google|\/Volumes\//i);
  }
  // Pin the reviewed C replay bundle, including the order table and 3D data only.
  const bundle = files.filter(file => file.startsWith("study1232c/")).sort();
  const checksum = crypto.createHash("sha256");
  for (const file of bundle) {
    const digest = crypto.createHash("sha256").update(fs.readFileSync(path.join(assets,file))).digest("hex");
    checksum.update(file + " " + digest + "\n");
  }
  for(const name of ["index.html","orders.html"]){
    const html=fs.readFileSync(path.join(assets,"study1232c",name),"utf8");
    const brand=html.match(/<a class="brand"[^>]*>([\s\S]*?)<\/a>/)?.[1];
    assert.ok(brand && !/<svg|<img/i.test(brand),name);
  }
  assert.equal(bundle.length,227);
  assert.equal(checksum.digest("hex"),"934b32fac49adac9788b8c2349e28c0a048fe8152360637f1ac433b69bfc6845");
  // Browser-only simulator. Pin the complete upstream runtime and notices.
  // The adapter reads live MjData in the worker. No saved solver states or
  // hardware controller are included. A different binary needs new review.
  const simulator = new Map([
    ["field/engine/LICENSE", "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30"],
    ["field/engine/LICENSES_THIRD_PARTY.md", "aec5167579b94d6926340175b4f764b5159f4933657556d89bbfb8238d3b3eb8"],
    ["field/engine/mujoco.wasm", "b4b59d8129e7435b1f756cbdd58b8b20bb52f79026efbb84866a18dc6483d42b"],
    ["field/engine/mujoco.js", "34ac064deba9c3444404fe1d0515c5b03666a3465160faf4fe2169eb3caed4ce"],
    ["field/physics.js", "eac609a7406b13352b6c0620a9d4b6dd94041f907b10cba8cce265556a86413b"],
  ]);
  for(const [key,expected] of simulator) {
    assert.equal(crypto.createHash("sha256").update(fs.readFileSync(path.join(assets,key))).digest("hex"),expected,key);
  }
  assert.ok(files.filter(x=>x.startsWith("field/engine/")).every(x=>simulator.has(x)));
  const paper = "testing/nominal-speed.pdf";
  assert.equal(crypto.createHash("sha256").update(fs.readFileSync(path.join(assets, paper))).digest("hex"),
    "b0c89ea0d343601186ddd06dd364c2fdefca49c2f08dea3fed51048db47193ea");
  const rear="hardware-v1233/w1g-rear.png";
  assert.equal(crypto.createHash("sha256").update(fs.readFileSync(path.join(assets,rear))).digest("hex"),"020ef0ec2142840302dd96acb48c37fc76acf3fd60e780932e9f216ddbb355ae");
  assert.ok(files.every((x) => x === paper || x===rear || simulator.has(x) || bundle.includes(x) || displays.includes(x) || tables.has(x) || irFiles.has(x) || videoFiles.has(x) || x === "Deulso_IR_2026.12.pdf" ||
    x === path.join("journey", "sofa-35mm.mp4") ||
    x === path.join("journey", "v1219", "lift_measurement_sheet.csv") ||
    /^journey\/v128\/hardware\/(?:[a-z0-9_]+\.png|[A-Z0-9_]+\.wav)$/.test(x) ||
    x === path.join("journey", "v125", "renders", "onebailey.mp4") ||
    x === path.join("journey", "v124", "renders", "onebailey.mp4") ||
    /\.(webp|js|json|txt|svg|bin(?:\.gz)?)$/.test(x)));
  for (const file of files.filter((x) => /\.(json|js|txt|csv|html)$/.test(x))) {
    let text = fs.readFileSync(path.join(assets, file), "utf8");
    if (file === "field/physics.js") {
      // Only this hash-pinned module accesses the position vector dynamically.
      text = text.replace(/\.qpos\b/g, "");
    }
    if (bundle.includes(file)) {
      // The pinned C bundle includes field names, pass flags and SHA-256 strings, plus
      // base64 display buffers that can coincidentally contain these letters.
      if (file === "study1232c/data/study.json") text = text.replace(/"qpos":(?:true|false|"[a-f0-9]{64}")/g, "").replaceAll('"qpos","qvel","sample"', "");
      if (text.includes("qpos")) text = text.replace(/(?<=[a-zA-Z0-9+/]{16})qpos(?=[a-zA-Z0-9+/]{16})/g, "");
    }
    assert.equal(/\/Users\/|model_xml|qpos|PRIVATE KEY|secret_access_key/.test(text), false, file);
  }
  assert.ok(fs.statSync(path.join(assets, "scene.json")).size < 500000);
});
test("source evidence is still identical to read-only extraction inputs", () => {
  const crypto = require("node:crypto");
  const provenance = require("../_data/provenance.json");
  for (const src of provenance.sources) {
    const file = path.join(process.env.DEULSO_SOURCE||path.resolve(root, "../../modular-robot"), src.path);
    assert.equal(
      crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex"),
      src.sha256,
    );
  }
});
test("Pages preparation serves robot with and without a trailing slash", () => {
  const os = require("node:os");
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "robot-pages-"));
  try {
    const src = path.join(temp, "out");
    fs.mkdirSync(src);
    fs.writeFileSync(path.join(src, "index.html"), "home");
    fs.writeFileSync(path.join(src, "modular-robot.html"), "robot");
    fs.mkdirSync(path.join(src, "modular-robot"));
    fs.writeFileSync(path.join(src, "modular-robot/detail.html"), "detail");
    require(path.join(root, "scripts/prepare-pages.cjs")).preparePages({
      source: src,
      destination: path.join(temp, "publish"),
    });
    assert.equal(fs.readFileSync(path.join(temp, "publish/modular-robot/detail/index.html"), "utf8"), "detail");
    assert.equal(
      fs.readFileSync(
        path.join(temp, "publish/modular-robot/index.html"),
        "utf8",
      ),
      "robot",
    );
    assert.equal(
      fs.readFileSync(path.join(temp, "publish/modular-robot.html"), "utf8"),
      "robot",
    );
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
test('React controls use data attributes to avoid custom element property collisions',()=>{const view=fs.readFileSync(path.join(assets,'viewer.js'),'utf8');const controls=fs.readFileSync(path.join(__dirname,'../_components/Model.tsx'),'utf8');for(const name of ['pose','module','zoom']){assert.ok(controls.includes(`"data-${name}"`));assert.ok(view.includes(`getAttribute("data-${name}")`))}});
test("latest transport results remain separate from archived lifting trials", () => {
  const latest = require("../_data/latest.json");
  assert.equal(latest.version, "1.0.3");
  assert.equal(data.version, "1.0.2");
  assert.equal(latest.building.length, 3);
  assert.equal(latest.building.find(r => r.furniture === "fridge").start_stage, "entry");
  assert.equal(latest.bench.total, 12);
  assert.equal(latest.bench.passed, 8);
  assert.equal(latest.geometry.filter(r => r.design === "v103" && r.status === "GEOMETRIC_SCREEN_PASS").length, 3);
});
test("nine apartment environments preserve all 45 outcomes and only recorded replays", () => {
 const dir=path.join(assets,"apartments");const index=JSON.parse(fs.readFileSync(path.join(dir,"index.json")));
 assert.equal(index.sites.length,9);let total=0,runs=0;
 for(const site of index.sites){const data=JSON.parse(fs.readFileSync(path.join(dir,site.id+".json")));assert.equal(data.cases.length,5);assert.ok(data.boxes.length>0);assert.ok(data.bounds.every(Number.isFinite));
 for(const c of data.cases){total++;if(c.status==="PASS"){runs++;assert.ok(c.trajectory.length>1);assert.equal(c.result.contact_audit.status,"NO_FORBIDDEN_CONTACT_IN_SAVED_FRAMES");}else assert.equal(c.trajectory.length,0);
 for(let i=0;i<c.trajectory.length;i++){assert.ok(c.trajectory[i].every(Number.isFinite));if(i)assert.ok(c.trajectory[i][0]>c.trajectory[i-1][0]);}
 }assert.ok(!JSON.stringify(data).includes('/Users/'));}
 assert.equal(total,45);assert.equal(runs,21);
});
test("3D replays preserve actual world poses and contain no invented failed runs",()=>{
 const dir=path.join(assets,'apartments/3d');const files=fs.readdirSync(dir);assert.equal(files.length,21);
 for(const file of files){const d=JSON.parse(fs.readFileSync(path.join(dir,file)));assert.equal(d.units,'m');assert.equal(d.up,'Z');const moving=d.geoms.filter(g=>g.moving);assert.ok(moving.length>0);assert.equal(moving.at(-1).name,'cargo');assert.ok(d.frames.length>1&&d.frames.length<=300);
 for(const frame of d.frames){assert.equal(frame.poses.length,moving.length);for(const p of frame.poses){assert.equal(p.length,7);assert.ok(p.every(Number.isFinite));assert.ok(Math.abs(Math.hypot(...p.slice(3))-1)<.00001);}}
 for(const g of d.geoms){assert.ok([2,3,5,6,7].includes(g.type));if(g.type===7){assert.ok(g.vertices.length%3===0);assert.ok(g.faces.every(i=>i>=0&&i<g.vertices.length/3));}}
 }
});

test('v104 scenarios retain every recorded frame and explicit validation scopes',()=>{
 const v=require('../_data/v104.json');assert.equal(v.version,'1.0.4');assert.equal(v.cases.filter(c=>c.kind==='pickup').length,9);assert.equal(v.cases.filter(c=>c.result.status==='END_TO_END_PASS').length,1);
 for(const c of v.cases){const replay=JSON.parse(fs.readFileSync(path.join(assets,'v104',c.id+'.json')));assert.equal(replay.frames.length,c.frameCount);const moving=replay.geoms.filter(g=>g.moving);assert.equal(moving[replay.targetIndex].name,'bed_frame');assert.equal(replay.units,'m');assert.equal(replay.up,'Z');let t=-Infinity;for(const f of replay.frames){assert.ok(f.t>t);t=f.t;assert.equal(f.poses.length,moving.length);for(const p of f.poses){assert.equal(p.length,7);assert.ok(p.every(Number.isFinite));assert.ok(Math.abs(Math.hypot(...p.slice(3))-1)<.000001)}}assert.equal(t,c.duration);assert.match(replay.sourceSha256,/^[a-f0-9]{64}$/);assert.ok(!JSON.stringify(replay).includes('/Users/'));}
 const failed=v.cases.find(c=>c.id==='window_closed');assert.equal(failed.frameCount,1);assert.equal(failed.result.failure,'ENVIRONMENT_COLLISION');assert.equal(v.audit.status,'PASS');assert.equal(v.audit.forbidden_contacts.length,0);
});

test('evolution exposes all final conditions with complete binary pose records',()=>{
 const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../_data/evolution.json'),'utf8'));
 assert.equal(data.cases.length,data.requiredCases);assert.equal(data.versions.length,17);
 assert.equal(new Set(data.cases.map(c=>c.id)).size,data.cases.length);
 for(const c of data.cases){
  const root=path.join(assets,'evolution');
  const d=JSON.parse(fs.readFileSync(path.join(root,c.id+'.json'),'utf8'));
  const raw=fs.readFileSync(path.join(root,d.posesFile));
  const b=d.posesFile.endsWith('.gz')?require('node:zlib').gunzipSync(raw):raw;
  assert.equal(b.length,d.frames.length*d.poseCount*7*4);
  assert.equal(d.geoms.filter(g=>g.moving).length,d.poseCount);
  const target = {wardrobe:'wardrobe_solid',ladder_component:'wardrobe_ballast'}[c.mode] ?? 'bed_frame';
  assert.equal(d.geoms.filter(g=>g.moving)[d.targetIndex].name,target);
  assert.equal(d.units,'m');assert.equal(d.up,'Z');assert.equal(c.recorded,d.recorded);
  assert.equal(c.frameCount,c.recorded?d.frames.length:0);
  assert.equal(c.duration,d.frames.at(-1).t);
  for(let i=0;i<b.length;i+=28){for(let j=0;j<7;j++)assert.ok(Number.isFinite(b.readFloatLE(i+j*4)));assert.ok(Math.abs(Math.hypot(...[3,4,5,6].map(j=>b.readFloatLE(i+j*4)))-1)<1e-5)}
  d.frames.forEach((f,i)=>{if(i)assert.ok(f.t>d.frames[i-1].t)});
  assert.ok(!JSON.stringify(d).includes('/Users/'));
 }
});

test('v111 keeps the final 150kg outcomes separate from earlier 85kg trials',()=>{
 const index=require('../_data/evolution.json');assert.equal(index.version,'1.1.5');
 const rows=index.cases.filter(c=>c.version==='1.0.11');assert.equal(rows.length,37);
 for(const c of rows){assert.equal(c.result.mass_kg,150);assert.equal(c.recorded,!(c.mode==='window'&&['onebailey','towerpalace'].includes(c.site)));assert.ok(c.recorded?c.frameCount>=1:c.frameCount===0);}
 for(const mode of ['pickup','route','ground','window']){const selected=rows.filter(c=>c.mode===mode);assert.equal(selected.length,9);assert.equal(selected.filter(c=>c.result.status==='PASS'||c.result.status==='END_TO_END_PASS').length,mode==='pickup'?8:0);}
 const power=rows.find(c=>c.mode==='power_loss');assert.equal(power.site,'bench');assert.equal(power.result.failure,'POWER_LOSS_POSE_NOT_HELD');assert.ok(power.result.power_loss_lift_deviation_m>.011);
});


test('v112–115 final catalogs retain interference reviews and separate sensor trials',()=>{
 const data=require('../_data/evolution.json');
 for(const [version,count] of [['1.0.12',59],['1.0.13',60],['1.0.14',62],['1.0.15',67]])assert.equal(data.cases.filter(c=>c.version===version).length,count);
 const v13=data.cases.filter(c=>c.version==='1.0.13'&&c.mode==='pickup');assert.ok(v13.every(c=>c.result.status==='PASS'&&c.initialContactCount>0));
 const v15=data.cases.filter(c=>c.version==='1.0.15');
 assert.equal(v15.filter(c=>c.mode==='pickup'&&c.site!=='bench'&&c.result.status==='PASS').length,9);
 assert.equal(v15.find(c=>c.mode==='power_loss').result.status,'FAIL');
 assert.ok(v15.find(c=>c.mode==='power_loss').result.power_loss_base_translation_m>.03);
 for(const mode of ['sensor_route','sensor_route_seed42','sensor_route_seed321']){const c=v15.find(c=>c.site==='bench'&&c.mode===mode);assert.equal(c.result.status,'PASS');assert.ok(c.result.actual_goal_error_m<=c.result.goal_tolerance_m);}
 assert.equal(v15.filter(c=>c.site!=='bench'&&c.mode==='route'&&c.result.status==='PASS').length,0);
});


test('v1.1.0 keeps the three window preparations and retains failed trials', () => {
 const index = require('../_data/evolution.json');
 const trials = index.cases.filter(c => c.version === '1.1.0');
 assert.equal(trials.length, 94);
 for (const mode of ['window', 'window_original', 'window_glazing_only']) {
  const rows = trials.filter(c => c.mode === mode);
  assert.equal(rows.length, 9);
  assert.equal(rows.filter(c => c.recorded).length, 7);
  assert.ok(rows.every(c => c.result.status !== 'PASS'));
 }
 assert.equal(trials.filter(c => c.mode === 'pickup' && c.site !== 'bench' && c.result.status === 'PASS').length, 9);
 assert.equal(trials.filter(c => c.mode === 'power_loss' && c.result.status === 'FAIL').length, 10);
});
test("hardware status exposes no delivery address, supplier drafts or seller links", () => {
 const raw = fs.readFileSync(path.join(__dirname, "../_data/engineering.json"), "utf8");
 const eng = JSON.parse(raw);
 for (const banned of ["06703", "postcode", "RFQ", "http://", "https://", "motorbank", "devicemart"]) assert.ok(!raw.includes(banned), banned);
 assert.equal(eng.cost.quoteKrw, null);
 assert.equal(eng.cost.rfqSent, false);
 assert.equal(eng.pcb.erc + eng.pcb.drc + eng.pcb.unconnected, 0);
 assert.equal(eng.pcb.parity, 0);
 assert.equal(eng.exterior.version, "1.1.5");
 assert.equal(eng.exterior.fabricationQualified, false);
 assert.ok(eng.materials.foldedHeadroomN < 0, "drive limitation stays visible");
 const files = fs.readdirSync(path.join(assets, "engineering")).sort();
 assert.deepEqual(files, ["enclosure-module.webp", "enclosure-v115-folded.webp", "enclosure-v115-lifted.webp", "enclosure-v115-service.webp", "sensor-board-v111.webp", "sensor-schematic-v111.webp"]);
 assert.ok(!fs.readdirSync(assets, { recursive: true }).some(f => /\.(kicad_\w+|gbr|g[tb][lso]|drl|step|stl|blend)$/i.test(String(f))), "no CAD or fabrication source in public assets");
});

test('200 kg retests distinguish motion, clearance diagnostics and unrun conditions', () => {
 const {cases} = require('../_data/evolution.json');
 for (const [version, count] of [['1.1.1', 110], ['1.1.2', 111]]) {
  const rows = cases.filter(c => c.version === version);
  assert.equal(rows.length, count);
  assert.equal(rows.filter(c => !c.recorded).length, 6);
  assert.equal(rows.filter(c => c.mode === 'wardrobe').length, 9);
  assert.equal(rows.filter(c => c.mode === 'ladder_component').length, 9);
  const lifts = rows.filter(c => c.mode === 'pickup');
  assert.equal(lifts.length, 10);
  assert.ok(lifts.every(c => c.result.mass_kg === 200 && c.result.status === 'FAIL' &&
    c.result.failure === (version === '1.1.2' && c.site === 'olympic' ? 'ENVIRONMENT_COLLISION' : 'SELF_COLLISION') && c.frameCount === 1));
 }
});

test('200 kg v1.1.3–1.1.5 retain diagnostic trials and separate ladder motion from equipment reach', () => {
 const { cases, versions } = require('../_data/evolution.json');
 const summary = require('../_data/hardware-trials.json');
 for (const [version, exported] of [['1.1.3', 110], ['1.1.4', 109], ['1.1.5', 114]]) {
  const rows = cases.filter(c => c.version === version);
  assert.equal(rows.length, exported);
  assert.equal(versions.find(v => v.version === version).passCounts.pickup, summary[version].bed_pickup_pass);
  assert.equal(rows.filter(c => c.mode === 'ladder_component').length, 9);
 }
 const tower = cases.find(c => c.id === '1.1.5-towerpalace-ladder_component');
 assert.equal(tower.result.status, 'COMPONENT_PASS');
 assert.equal(tower.result.selected_equipment_reach_feasible, false);
 assert.ok(tower.frameCount > 1);
 assert.equal(summary['1.1.5'].full_route_pass, 0);
});

test("v1.2.0 journey keeps all recorded conditions and compact model assets", () => {
  const dir = path.join(assets, "journey");
  const read = (file) => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
  const catalog = read("catalog.json");
  assert.equal(new Set(catalog.map(item => item.id)).size, 100);
  const { sites } = JSON.parse(fs.readFileSync(path.join(assets, "apartments/index.json"), "utf8"));
  assert.equal(sites.length, 9);
  for (const item of catalog) {
    const mesh = fs.readFileSync(path.join(dir, `furniture-${item.id}.bin`));
    const vertices = mesh.readUInt32LE(0);
    const indices = mesh.readUInt32LE(4);
    assert.ok(vertices >= 3 && indices >= 3 && indices % 3 === 0);
    assert.equal(mesh.length, 8 + vertices * 12 + indices * 4);
    assert.ok(fs.existsSync(path.join(dir, `furniture-${item.id}.webp`)));
  }
  for (const {id} of sites) {
    const site = read(id + ".json");
    assert.equal(site.doors.length, 3);
    assert.equal(site.trials.length, 3);
    for (const condition of site.trials) for (const item of catalog) {
      assert.equal(condition[item.id].length, 2);
      for (const {first_block} of condition[item.id]) {
        assert.ok(first_block.segment >= 0 && first_block.segment < site.route.length - 1);
        assert.equal(first_block.position_m.length, 3);
        assert.ok(first_block.position_m.every(Number.isFinite));
      }
    }
  }
  const replay = read("sofa-bench.json");
  const moving = replay.geoms.filter(geom => geom.moving).length;
  assert.ok(replay.frames.length > 1 && moving > 10);
  assert.ok(replay.frames.every(frame => frame.poses.length === moving));
  assert.equal(replay.frames.at(-1).t, read("bench-summary.json").duration);
});
