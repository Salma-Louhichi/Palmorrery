// Copies the MediaPipe WASM runtime and downloads the hand model into public/,
// so the deployed app never depends on a third-party CDN at runtime.
import { copyFile, mkdir, stat, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'public', 'mediapipe');
const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve('@mediapipe/tasks-vision'));

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const exists = (p) =>
  stat(p).then(
    () => true,
    () => false,
  );

await mkdir(join(out, 'wasm'), { recursive: true });
for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  await copyFile(join(pkgDir, 'wasm', f), join(out, 'wasm', f));
}

const modelPath = join(out, 'hand_landmarker.task');
if (!(await exists(modelPath))) {
  console.log('Downloading hand landmarker model…');
  const res = await fetch(MODEL_URL);
  if (!res.ok) throw new Error(`Model download failed: ${res.status} ${res.statusText}`);
  await writeFile(modelPath, Buffer.from(await res.arrayBuffer()));
}
console.log('MediaPipe assets ready in public/mediapipe');
