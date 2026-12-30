// Builds dist/ — the exact folder that goes online.
// GitHub runs this by itself on every push (.github/workflows/publish.yml).
// By hand: node build.js
//
// Two jobs:
//   1. Copy only the app files (no docs, no tests, no .git) into dist/.
//   2. Stamp sw.js's cache name with a hash of those files, so every deploy
//      automatically replaces the phone's cached copy. Without this the service
//      worker serves the old version forever and the only fix is clearing the
//      browser cache by hand.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');

const FILES = [
  'index.html',
  'styles.css',
  'manifest.json',
  'sw.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'js/icons.js',
  'js/storage.js',
  'js/parser.js',
  'js/timeline.js',
  'js/sound.js',
  'js/stage.js',
  'js/safezone.js',
  'js/performance.js',
  'js/cast.js',
  'js/chats.js',
  'js/scripts.js',
  'js/settings.js',
  'js/app.js'
];

function fail(msg) {
  console.error('BUILD FAILED: ' + msg);
  process.exit(1);
}

// Every file index.html and sw.js actually ask for must be in FILES, or the app
// ships broken and we only find out on the phone.
function checkNothingMissing() {
  const listed = new Set(FILES);
  const missing = [];

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="(?!data:|https?:)([^"]+)"/g)].map(m => m[1]);
  refs.forEach(r => { if (!listed.has(r)) missing.push('index.html -> ' + r); });

  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const precached = [...sw.matchAll(/'\.\/([^']*)'/g)].map(m => m[1]).filter(Boolean);
  precached.forEach(r => { if (!listed.has(r)) missing.push('sw.js precache -> ' + r); });

  if (missing.length) fail('these files are referenced but not in build.js FILES:\n  ' + missing.join('\n  '));
}

checkNothingMissing();

fs.rmSync(DIST, { recursive: true, force: true });

const hash = crypto.createHash('sha256');
for (const rel of FILES) {
  const src = path.join(ROOT, rel);
  if (!fs.existsSync(src)) fail('missing source file: ' + rel);
  const dest = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  hash.update(rel).update(fs.readFileSync(src));
}
const version = hash.digest('hex').slice(0, 10);

const swPath = path.join(DIST, 'sw.js');
const swSrc = fs.readFileSync(swPath, 'utf8');
const swOut = swSrc.replace(/^const CACHE_NAME = '[^']*';$/m, "const CACHE_NAME = 'kanha-chat-" + version + "';");
if (swOut === swSrc) fail('could not stamp CACHE_NAME in sw.js — has that line changed?');
fs.writeFileSync(swPath, swOut);

const bytes = FILES.reduce((n, rel) => n + fs.statSync(path.join(DIST, rel)).size, 0);
console.log('Built dist/  —  ' + FILES.length + ' files, ' + (bytes / 1024).toFixed(0) + ' KB');
console.log('Cache version: kanha-chat-' + version);
console.log('Folder: ' + DIST);
