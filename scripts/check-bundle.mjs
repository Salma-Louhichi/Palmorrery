// Fails the build if what a visitor downloads before seeing anything grows past its budget.
// Everything else (MediaPipe, TensorFlow, PeerJS, the trainer and classroom panels) is
// loaded only when used, and only checked against a looser per-chunk limit.
// Also checks that every file the service worker saves for offline use is really there: one
// missing file and it never installs (the local preview hides this, answering 200 to anything).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'apps/web/dist';
const KB = 1024;
const BUDGET = {
  /** JavaScript and CSS the page needs to start, gzipped. */
  initial: 250 * KB,
  /** Any single lazy chunk, gzipped. */
  chunk: 200 * KB,
};

const html = readFileSync(join(DIST, 'index.html'), 'utf8');
const initial = [...html.matchAll(/(?:src|href)="[^"]*?\/(assets\/[^"]+\.(?:js|css))"/g)].map(
  (m) => m[1],
);
const gz = (file) => gzipSync(readFileSync(join(DIST, file))).length;
const fmt = (n) => `${(n / KB).toFixed(1)} KB`;

let failed = false;
const initialSize = initial.reduce((sum, f) => sum + gz(f), 0);
console.log(`Initial load (${initial.join(', ')}): ${fmt(initialSize)} of ${fmt(BUDGET.initial)}`);
if (!initial.length) {
  console.error('Found no start-up files in index.html: the check is measuring nothing.');
  failed = true;
}
if (initialSize > BUDGET.initial) failed = true;

for (const f of readdirSync(join(DIST, 'assets'))) {
  if (!f.endsWith('.js') || initial.includes(`assets/${f}`)) continue;
  const size = gz(`assets/${f}`);
  const over = size > BUDGET.chunk;
  if (over) failed = true;
  console.log(`  lazy ${f}: ${fmt(size)}${over ? `  OVER ${fmt(BUDGET.chunk)}` : ''}`);
}

const sw = readFileSync(join(DIST, 'sw.js'), 'utf8');
const constant = (name) => JSON.parse(new RegExp(`^const ${name} = (.+);$`, 'm').exec(sw)[1]);
const base = constant('BASE');
const offline = constant('PRECACHE').map((url) => url.slice(base.length) || 'index.html');
const missing = offline.filter((f) => !existsSync(join(DIST, f)));
console.log(`Offline: ${offline.length} files, ${missing.length} missing`);
if (missing.length) {
  console.error(`Listed for offline use but not in the build: ${missing.join(', ')}`);
  failed = true;
}

if (failed) {
  console.error('Bundle check failed.');
  process.exit(1);
}
