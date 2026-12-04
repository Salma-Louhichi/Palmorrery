import './style.css';
import { GestureEngine, type GestureState } from '@palmorrery/gesture-engine';
import { GestureController } from './controller/GestureController';
import { BODIES, daysSinceJ2000 } from './scene/bodies';
import { SolarScene } from './scene/SolarScene';
import type { HandTracker } from './tracking/HandTracker';
import { SkeletonOverlay } from './tracking/SkeletonOverlay';
import { Hud } from './ui/Hud';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const J2000_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86_400_000;

// ---- State ----------------------------------------------------------------

let playing = true;
let simDays = daysSinceJ2000(new Date());
let tracker: HandTracker | null = null;
let gestureState: GestureState | null = null;

const hud = new Hud();
const scene = new SolarScene($('scene'), $('labels'), (id) => hud.showBody(id));
const engine = new GestureEngine();
const overlay = new SkeletonOverlay($('skeleton'));

const togglePlay = () => {
  playing = !playing;
  hud.setPlaying(playing);
};

const controller = new GestureController({
  setExplodeTarget: (v) => scene.setExplodeTarget(v),
  rotateBy: (y, t) => scene.rotateBy(y, t),
  get cameraDistance() {
    return scene.cameraDistance;
  },
  setCameraDistance: (d) => scene.setCameraDistance(d),
  nearestOnScreen: (x, y, r) => scene.nearestOnScreen(x, y, r),
  select: (id) => scene.select(id),
  togglePlay,
});

/** Speed slider is logarithmic: 0 → 1 day/s, 4 → 10,000 days/s. */
const daysPerSecond = () => 10 ** Number(hud.speedInput.value);

// ---- Intro ----------------------------------------------------------------

const intro = $('intro');
const startCamera = $<HTMLButtonElement>('start-camera');
const introError = $('intro-error');

startCamera.addEventListener('click', async () => {
  startCamera.disabled = true;
  startCamera.textContent = 'Loading hand tracking…';
  introError.hidden = true;
  try {
    // Loaded on demand so mouse-only visitors never download MediaPipe.
    const { HandTracker } = await import('./tracking/HandTracker');
    tracker = await HandTracker.create($('video'));
    $('camera').hidden = false;
    intro.hidden = true;
  } catch (err) {
    console.error(err);
    introError.textContent =
      err instanceof Error && err.name === 'CameraError'
        ? err.message
        : 'Hand tracking could not be loaded. Check your connection and try again.';
    introError.hidden = false;
    startCamera.disabled = false;
    startCamera.textContent = 'Try again';
  }
});

$('start-mouse').addEventListener('click', () => {
  intro.hidden = true;
});

// `?mode=mouse` skips the intro (shareable camera-free link; used by E2E tests).
if (new URLSearchParams(location.search).get('mode') === 'mouse') intro.hidden = true;

// ---- Mouse & keyboard -----------------------------------------------------

hud.explodeInput.addEventListener('input', () => {
  const v = Number(hud.explodeInput.value);
  scene.setExplodeTarget(v);
  hud.setExplode(v, true);
});
hud.playButton.addEventListener('click', togglePlay);
hud.prevButton.addEventListener('click', () => scene.selectRelative(-1));
hud.nextButton.addEventListener('click', () => scene.selectRelative(1));

const canvas = $<HTMLCanvasElement>('scene');
let downAt: { x: number; y: number } | null = null;
canvas.addEventListener('pointerdown', (e) => (downAt = { x: e.clientX, y: e.clientY }));
canvas.addEventListener('pointerup', (e) => {
  // A click (not a drag) selects the body under the pointer, or clears the selection.
  if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5) {
    scene.select(scene.pick(e.clientX, e.clientY));
  }
  downAt = null;
});

addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
  const n = Number(e.key);
  if (Number.isInteger(n) && n >= 1 && n <= BODIES.length) {
    scene.select(BODIES[n - 1]?.id ?? null);
    return;
  }
  switch (e.key) {
    case ' ':
      if (e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      togglePlay();
      break;
    case 'ArrowRight':
      scene.selectRelative(1);
      break;
    case 'ArrowLeft':
      scene.selectRelative(-1);
      break;
    case 'Escape':
      scene.select(null);
      break;
    case 'l':
    case 'L':
      scene.toggleLabels();
      break;
    case 'r':
    case 'R':
      scene.resetView();
      break;
  }
});

addEventListener('resize', () => scene.resize());

// ---- Frame loop -----------------------------------------------------------

let last = performance.now();
let fpsFrames = 0;
let fpsSince = last;
let fps = 0;

function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;

  if (tracker) {
    const hands = tracker.detect(now);
    if (hands) {
      gestureState = engine.update(hands, now);
      const { videoWidth, videoHeight } = tracker.video;
      overlay.draw(hands, videoWidth, videoHeight);
      hud.setTrackingStatus(
        hands.length
          ? `${hands.length} hand${hands.length > 1 ? 's' : ''}`
          : 'Looking for your hand…',
      );
    }
    const cursor = controller.update(gestureState, dt, { width: innerWidth, height: innerHeight });
    hud.setCursor(cursor.visible, cursor.x, cursor.y, cursor.pinching);
    hud.setGesture(gestureState?.primary?.gesture ?? 'none');
    hud.setOpenness(gestureState?.primary?.openness ?? 0);
  }

  if (playing) simDays += dt * daysPerSecond();
  scene.update(dt, simDays, now / 1000);

  hud.setExplode(scene.explodeAmount);
  hud.setDate(new Date(J2000_MS + simDays * DAY_MS));

  fpsFrames++;
  if (now - fpsSince >= 500) {
    fps = (fpsFrames * 1000) / (now - fpsSince);
    fpsFrames = 0;
    fpsSince = now;
    hud.setPerf(fps, tracker ? tracker.inferenceMs : null, tracker?.delegate ?? null);
  }

  requestAnimationFrame(frame);
}

hud.setPlaying(playing);
hud.showBody(null);
requestAnimationFrame(frame);
