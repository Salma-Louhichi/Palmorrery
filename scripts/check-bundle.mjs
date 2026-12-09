// Fails the build if what a visitor downloads before seeing anything grows past its budget.
// Everything else (MediaPipe, TensorFlow, PeerJS, the trainer and classroom panels) is
// loaded only when used, and only checked against a looser per-chunk limit.
import { readdirSync, readFileSync } from 'node:fs';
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
const initial = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.(?:js|css))"/g)].map(
  (m) => m[1],
);
const gz = (file) => gzipSync(readFileSync(join(DIST, file))).length;
const fmt = (n) => `${(n / KB).toFixed(1)} KB`;

let failed = false;
const initialSize = initial.reduce((sum, f) => sum + gz(f), 0);
console.log(`Initial load (${initial.join(', ')}): ${fmt(initialSize)} of ${fmt(BUDGET.initial)}`);
if (initialSize > BUDGET.initial) failed = true;

for (const f of readdirSync(join(DIST, 'assets'))) {
  if (!f.endsWith('.js') || initial.includes(`assets/${f}`)) continue;
  const size = gz(`assets/${f}`);
  const over = size > BUDGET.chunk;
  if (over) failed = true;
  console.log(`  lazy ${f}: ${fmt(size)}${over ? `  OVER ${fmt(BUDGET.chunk)}` : ''}`);
}

if (failed) {
  console.error('Bundle budget exceeded.');
  process.exit(1);
}
