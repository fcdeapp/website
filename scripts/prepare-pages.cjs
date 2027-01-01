/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require('node:fs');
const path = require('node:path');
const { gzipSync } = require('node:zlib');

// Authoring inputs remain in public/ and Git LFS. The web client reads runtime/.
const SOURCE_ONLY = ['daewanggorae/bodyparts3d', 'daewanggorae/medicine'];
const SUPERSEDED_SITE = /^modular-robot\/journey\/v126\/site-(apgujeong|bangbae_grand_xi|jamsil|mokdong|olympic|onebailey|towerpalace)\.bin$/;
const MAX_FILE_BYTES = 100 * 1024 * 1024;
// Internal project safeguard, independent from GitHub Pages platform limits.
const MAX_SITE_BYTES = 5 * 1024 ** 3;

function excluded(relative) {
  return relative.split('/').some(part => part === '.DS_Store' || part === '.git') ||
    SOURCE_ONLY.some(dir => relative === dir || relative.startsWith(`${dir}/`));
}

function isWithin(parent, child) {
  const relative = path.relative(parent, child);
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function preparePages({ source, destination, maxFileBytes = MAX_FILE_BYTES, maxSiteBytes = MAX_SITE_BYTES }) {
  source = fs.realpathSync(source);
  destination = path.resolve(destination);
  if (fs.existsSync(destination) && fs.lstatSync(destination).isSymbolicLink()) {
    throw new Error('Publishing destination must not be a symlink.');
  }
  // Resolve aliases such as macOS /var -> /private/var before overlap checks.
  destination = fs.existsSync(destination) ? fs.realpathSync(destination) :
    path.join(fs.realpathSync(path.dirname(destination)), path.basename(destination));
  if (isWithin(source, destination) || isWithin(destination, source)) {
    throw new Error('Publishing source and destination must be separate directories.');
  }
  if (!fs.statSync(path.join(source, 'index.html')).isFile()) {
    throw new Error('Missing index.html. Run npm run build first.');
  }

  const files = [];
  const skipped = [];
  let totalBytes = 0;
  function scan(relative = '') {
    for (const entry of fs.readdirSync(path.join(source, relative), { withFileTypes: true })) {
      const name = relative ? `${relative}/${entry.name}` : entry.name;
      if (excluded(name)) { skipped.push(name); continue; }
      if (entry.isSymbolicLink()) throw new Error(`Unexpected publishing symlink: ${name}`);
      if (entry.isDirectory()) { scan(name); continue; }
      if (!entry.isFile()) throw new Error(`Unexpected publishing entry: ${name}`);
      const upgraded = SUPERSEDED_SITE.exec(name);
      if (upgraded && fs.existsSync(path.join(source, `modular-robot/journey/sites057/site-v057-${upgraded[1]}.bin`))) {
        skipped.push(name);
        continue;
      }
      const file = path.join(source, name);
      const size = fs.statSync(file).size;
      if (size >= maxFileBytes) {
        throw new Error(`GitHub file limit exceeded: ${name} (${(size / 1024 / 1024).toFixed(2)} MiB). Supply a web asset below 100 MiB or host it separately.`);
      }
      // An unhydrated LFS pointer must never replace a downloadable asset.
      if (size <= 1024 && fs.readFileSync(file, 'utf8').startsWith('version https://git-lfs.github.com/spec/v1')) {
        throw new Error(`Unresolved Git LFS pointer: ${name}. Fetch this asset before publishing.`);
      }
      totalBytes += size;
      files.push(name);
    }
  }
  scan();
  // Keep the raw replay files for local development and source verification.
  const transformed = new Map();
  const fileNames = new Set(files);
  for (const name of files) {
    if (!/^modular-robot\/evolution\/[^/]+\.json$/.test(name)) continue;
    const metadataPath = path.join(source, name);
    const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf8'));
    if (typeof metadata.posesFile !== 'string' || !/^[\w.-]+\.bin$/.test(metadata.posesFile)) continue;
    const binary = path.posix.join(path.posix.dirname(name), metadata.posesFile);
    if (!fileNames.has(binary)) continue;
    if (!transformed.has(binary)) {
      const raw = fs.readFileSync(path.join(source, binary));
      const packed = gzipSync(raw);
      if (packed.length >= raw.length) continue;
      const packedName = binary + '.gz';
      if (fileNames.has(packedName)) throw new Error(`Duplicate publishing asset: ${packedName}`);
      transformed.set(binary, { name: packedName, data: packed });
      totalBytes += packed.length - raw.length;
    }
    const updatedMetadata = Buffer.from(JSON.stringify({ ...metadata, posesFile: metadata.posesFile + '.gz' }));
    transformed.set(name, { name, data: updatedMetadata });
    totalBytes += updatedMetadata.length - fs.statSync(metadataPath).size;
  }
  // Next exports support.html; a directory index also serves /support/ on Pages.
  const aliases = [];
  for (const [page, index] of [
    ['daewanggorae/support.html', 'daewanggorae/support/index.html'],
    ['modular-robot.html', 'modular-robot/index.html'],
    ['modular-robot/detail.html', 'modular-robot/detail/index.html'],
    ['modular-robot/research.html', 'modular-robot/research/index.html'],
    ['modular-robot/app.html', 'modular-robot/app/index.html'],
    ['modular-robot/lab.html', 'modular-robot/lab/index.html'],
    ['modular-robot/testing.html', 'modular-robot/testing/index.html'],
  ]) {
    if (files.includes(page) && !files.includes(index)) {
      aliases.push([page, index]);
      totalBytes += fs.statSync(path.join(source, page)).size;
    }
  }
  if (totalBytes > maxSiteBytes) {
    throw new Error(`Publishing site limit exceeded: ${(totalBytes / 1024 ** 3).toFixed(2)} GiB (project maximum ${(maxSiteBytes / 1024 ** 3).toFixed(2)} GiB; hosting limits still apply).`);
  }

  // Only the disposable publishing directory is rebuilt; source/out are untouched.
  fs.rmSync(destination, { recursive: true, force: true });
  fs.mkdirSync(destination, { recursive: true });
  for (const name of files) {
    const replacement = transformed.get(name);
    const target = path.join(destination, replacement?.name ?? name);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    if (replacement) {
      fs.writeFileSync(target, replacement.data);
    } else {
      fs.copyFileSync(path.join(source, name), target, fs.constants.COPYFILE_FICLONE);
    }
  }
  for (const [original, alias] of aliases) {
    const target = path.join(destination, alias);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.copyFileSync(path.join(source, original), target);
  }
  return { files: files.length + aliases.length, totalBytes, skipped };
}

module.exports = { preparePages, excluded, MAX_FILE_BYTES, MAX_SITE_BYTES };

if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  try {
    if (!fs.existsSync(path.join(root, 'out/daewanggorae/support.html')) &&
        !fs.existsSync(path.join(root, 'out/daewanggorae/support/index.html'))) {
      throw new Error('Missing Daewanggorae support page. Complete the Next.js build before publishing.');
    }
    const result = preparePages({ source: path.join(root, 'out'), destination: path.join(root, 'out-pages') });
    console.log(`Publishing ${result.files} files, ${(result.totalBytes / 1024 / 1024).toFixed(2)} MiB.`);
    console.log(`Publishing size: ${result.totalBytes} bytes. Project limit: ${MAX_SITE_BYTES} bytes (5 GiB); hosting limits are separate.`);
    console.log(`Excluded source-only / metadata paths: ${result.skipped.join(', ') || '(none)'}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
