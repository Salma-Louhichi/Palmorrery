import '@fontsource-variable/nunito';
import './style.css';
import { GestureEngine, type GestureState } from '@palmorrery/gesture-engine';
import { Sound } from './audio/Sound';
import { GestureController } from './controller/GestureController';
import { daysSinceJ2000 } from './scene/bodies';
import { createGalaxy } from './scene/models/galaxy';
import { createEarthInterior, createSunInterior } from './scene/models/layered';
import { createSolarSystem } from './scene/models/solarSystem';
import { Stage } from './scene/Stage';
import { coverMap } from './tracking/coverMap';
import { HandOverlay } from './tracking/HandOverlay';
import type { HandTracker } from './tracking/HandTracker';
import { Hud } from './ui/Hud';
import { Tour } from './ui/Tour';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const J2000_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86_400_000;

// ---- State ----------------------------------------------------------------

let playing = true;
let simDays = daysSinceJ2000(new Date());
let tracker: HandTracker | null = null;
let gestureState: GestureState | null = null;
let tour: Tour | null = null;

const hud = new Hud();
const sound = new Sound();
const engine = new GestureEngine();
const handOverlay = new HandOverlay($('hand'));
const video = $<HTMLVideoElement>('video');

const stage = new Stage(
  $('scene'),
  $('labels'),
  [createSolarSystem(), createGalaxy(), createEarthInterior(), createSunInterior()],
  {
    onSelect(part) {
      hud.showPart(part, tracker !== null);
      if (part) sound.chime(stage.model.parts.indexOf(part));
    },
    onModelChange(model) {
      tour?.stop();
      hud.setModel(model);
      sound.whoosh();
    },
  },
);
tour = new Tour(stage, (active, step, total) => hud.setTour(active, step, total));

const togglePlay = () => {
  playing = !playing;
  hud.setPlaying(playing);
};

const toggleSound = async () => hud.setSound(await sound.toggle());

const controller = new GestureController({
  setExplodeTarget: (v) => stage.setExplodeTarget(v),
  rotateBy: (y, t) => stage.rotateBy(y, t),
  get cameraDistance() {
    return stage.cameraDistance;
  },
  setCameraDistance: (d) => stage.setCameraDistance(d),
  partAt: (x, y) => stage.partAt(x, y),
  select: (id) => stage.select(id),
  pullOut: (id, x, y) => stage.pullOut(id, x, y),
  release: () => stage.release(),
  nextModel: () => stage.nextModel(1),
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
  void sound.setEnabled(true).then((on) => hud.setSound(on));
  try {
    // Loaded on demand so mouse-only visitors never download MediaPipe.
    const { HandTracker } = await import('./tracking/HandTracker');
    tracker = await HandTracker.create(video);
    video.hidden = false;
    intro.hidden = true;
    hud.showPart(stage.part(stage.selected), true);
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
  void sound.setEnabled(true).then((on) => hud.setSound(on));
});

// Deep links: `?mode=mouse` skips the intro, `?model=1..4` opens a model, `?explode=0..1`.
const params = new URLSearchParams(location.search);
if (params.get('mode') === 'mouse') intro.hidden = true;
const modelParam = Number(params.get('model'));
if (Number.isInteger(modelParam) && modelParam >= 1) stage.setModel(modelParam - 1);
const explodeParam = params.get('explode');
if (explodeParam !== null) stage.setExplodeTarget(Number(explodeParam));

// ---- Mouse & keyboard -----------------------------------------------------

hud.explodeInput.addEventListener('input', () => {
  stage.setExplodeTarget(Number(hud.explodeInput.value));
});
hud.playButton.addEventListener('click', togglePlay);
hud.prevButton.addEventListener('click', () => stage.nextModel(-1));
hud.nextButton.addEventListener('click', () => stage.nextModel(1));
hud.tourButton.addEventListener('click', () => tour?.toggle());
hud.soundButton.addEventListener('click', () => void toggleSound());

const canvas = $<HTMLCanvasElement>('scene');
let downAt: { x: number; y: number } | null = null;
canvas.addEventListener('pointerdown', (e) => (downAt = { x: e.clientX, y: e.clientY }));
canvas.addEventListener('pointerup', (e) => {
  // A click (not a drag) pulls out the part under the pointer, or puts everything back.
  if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5) {
    const id = stage.partAt(e.clientX, e.clientY);
    if (id) stage.togglePull(id, e.clientX, e.clientY);
    else {
      stage.release();
      stage.select(null);
    }
  }
  downAt = null;
});

addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
  const n = Number(e.key);
  if (Number.isInteger(n) && n >= 1 && n <= stage.models.length) {
    stage.setModel(n - 1);
    return;
  }
  switch (e.key) {
    case ' ':
      if (e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      togglePlay();
      break;
    case 'ArrowRight':
      stage.nextModel(1);
      break;
    case 'ArrowLeft':
      stage.nextModel(-1);
      break;
    case 'Escape':
      tour?.stop();
      stage.release();
      stage.select(null);
      break;
    case 't':
    case 'T':
      tour?.toggle();
      break;
    case 'm':
    case 'M':
      void toggleSound();
      break;
    case 'l':
    case 'L':
      stage.toggleLabels();
      break;
    case 'r':
    case 'R':
      stage.resetView();
      break;
  }
});

addEventListener('resize', () => {
  stage.resize();
  handOverlay.resize();
});

// ---- Frame loop -----------------------------------------------------------

let last = performance.now();
let fpsFrames = 0;
let fpsSince = last;

function frame(now: number): void {
  // rAF timestamps can be earlier than the performance.now() taken at load: never go negative.
  const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
  last = now;

  if (tracker) {
    const toScreen = coverMap(
      { width: video.videoWidth, height: video.videoHeight },
      { width: innerWidth, height: innerHeight },
    );
    const hands = tracker.detect(now);
    if (hands) {
      gestureState = engine.update(hands, now);
      handOverlay.draw(hands, toScreen);
    }
    const cursor = controller.update(gestureState, dt, toScreen);
    hud.setCursor(cursor.mode, cursor.x, cursor.y);
    hud.setGesture(gestureState?.primary?.gesture ?? 'none');
    hud.setOpenness(gestureState?.primary?.openness ?? 0);
  }

  tour?.update(dt);
  if (playing) simDays += dt * daysPerSecond();
  stage.update(dt, now / 1000, simDays);

  hud.setExplode(stage.explodeAmount);
  hud.setDate(new Date(J2000_MS + simDays * DAY_MS));

  fpsFrames++;
  if (now - fpsSince >= 500) {
    const fps = (fpsFrames * 1000) / (now - fpsSince);
    fpsFrames = 0;
    fpsSince = now;
    hud.setPerf(fps, tracker ? tracker.inferenceMs : null, tracker?.delegate ?? null);
  }

  requestAnimationFrame(frame);
}

hud.setPlaying(playing);
hud.setSound(false);
hud.showPart(null, false);
requestAnimationFrame(frame);
