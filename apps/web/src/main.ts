import '@fontsource-variable/fraunces/wght.css';
import '@fontsource-variable/fraunces/wght-italic.css';
import '@fontsource-variable/space-grotesk/wght.css';
import '@fontsource/amiri-quran/arabic-400.css';
import './style.css';
import { GestureEngine, type GestureState } from '@palmorrery/gesture-engine';
import { Recitation } from './audio/Recitation';
import { GestureController } from './controller/GestureController';
import {
  detectCountry,
  detectedNotice,
  isCaptionLang,
  langForCountry,
  type CaptionLang,
} from './i18n/locale';
import { changeLanguage, isRtl, startLanguage, t, uiLang, type UiLang } from './i18n';
import { daysSinceJ2000 } from './scene/bodies';
import { createGalaxy } from './scene/models/galaxy';
import { createEarthInterior, createSunInterior } from './scene/models/layered';
import { createSolarSystem } from './scene/models/solarSystem';
import type { ModelEntry } from './scene/models/types';
import { Stage } from './scene/Stage';
import { clampDate, EventWatcher, FIRST_DATE, LAST_DATE, presetEvents } from './scene/timeline';
import { coverMap } from './tracking/coverMap';
import { HandOverlay } from './tracking/HandOverlay';
import type { HandTracker } from './tracking/HandTracker';
import type { RecorderPanel } from './tracking/Recorder';
import { HandDemos } from './ui/HandDemos';
import { Hud } from './ui/Hud';
import { showLanguageNotice } from './ui/LanguageNotice';
import { addLanguagePickers } from './ui/LanguagePicker';
import { Tour } from './ui/Tour';
import { CustomGestures } from './training/CustomGestures';
import { loadTraining } from './training/store';
import type { ActionId } from './training/Trainer';
import type { TrainerPanel } from './training/TrainerPanel';
import type { ClassroomPanel } from './multiplayer/ClassroomPanel';
import { AdaptiveQuality } from './perf/Quality';
import { RollingStats } from './perf/Stats';
import { benchRow, perfLine, type BenchReport, type TrackingPerf } from './perf/report';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const J2000_MS = Date.UTC(2000, 0, 1, 12);
const DAY_MS = 86_400_000;
const STORE_LANG = 'palmorrery.captions.lang';
const STORE_CC = 'palmorrery.captions.on';
/** Where the visitor was when they changed the language, to bring them back there. */
const RESUME = 'palmorrery.resume';

const store = {
  get: (key: string) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Private mode: the choice just isn't remembered.
    }
  },
};

// Before anything is put on screen, so it is all built in the visitor's language.
const language = await startLanguage();

// ---- State ----------------------------------------------------------------

const reducedMotionQuery = matchMedia('(prefers-reduced-motion: reduce)');
/** Time runs on its own only if the visitor hasn't asked for reduced motion. */
let playing = !reducedMotionQuery.matches;
/** Days per second while a fist twist moves through time, else null. */
let scrubRate: number | null = null;
let simDays = daysSinceJ2000(new Date());
let tracker: HandTracker | null = null;
let gestureState: GestureState | null = null;
let tour: Tour | null = null;
let recitationPlaying = false;
/** Set when the caption language came from location detection, for the one-time notice. */
let detected: { country: string; lang: CaptionLang } | null = null;

// Reveal the page once the styles (already applied by the imports above) and the fonts are
// ready, so it never flashes unstyled or swaps fonts in front of the user. Never wait long.
void Promise.race([
  Promise.all(
    [
      '330 1em "Fraunces Variable"',
      'italic 300 1em "Fraunces Variable"',
      '1em "Space Grotesk Variable"',
      ...(isRtl() ? ['1em "Readex Pro Variable"', '1em "Amiri"'] : []),
    ].map((font) => document.fonts.load(font, isRtl() ? 'aأ' : undefined)),
  ),
  new Promise((resolve) => setTimeout(resolve, 1500)),
])
  .catch(() => undefined)
  .then(() => document.body.classList.add('ready'));

const hud = new Hud();
new HandDemos();
const engine = new GestureEngine();
const handOverlay = new HandOverlay($('hand'));
const video = $<HTMLVideoElement>('video');

const storedLang = store.get(STORE_LANG);
let captionLang: CaptionLang = isCaptionLang(storedLang) ? storedLang : uiLang();

const recitation = new Recitation(
  new Audio(),
  {
    onVerse: (verse) => hud.setVerse(verse),
    onPlaying: (on) => {
      recitationPlaying = on;
      hud.setRecitation(recitation.enabled, on);
    },
    onError: (message) => {
      hud.setRecitation(false, false);
      hud.showNotice(message);
    },
  },
  captionLang,
);

const models: ModelEntry[] = [
  { id: 'solar-system', title: 'Solar System', build: createSolarSystem },
  { id: 'milky-way', title: 'Milky Way', build: createGalaxy },
  { id: 'earth', title: 'Earth Interior', build: createEarthInterior },
  { id: 'sun', title: 'The Sun', build: createSunInterior },
];
hud.setModels(models, (i) => stage.setModel(i));

const createStage = () =>
  new Stage($('scene'), $('labels'), models, {
    onSelect(part) {
      hud.showPart(part, tracker !== null);
    },
    onModelChange(model, index) {
      tour?.stop();
      hud.setModel(model, index);
      recitation.setModel(model.id);
    },
  });

/** The scene needs WebGL. Without it, say so plainly instead of leaving dead buttons. */
const stage: Stage = (() => {
  try {
    return createStage();
  } catch (err) {
    $('unsupported').hidden = false;
    $('intro-main').hidden = true;
    throw err;
  }
})();
tour = new Tour(stage, (active, step, total) => hud.setTour(active, step, total));
stage.reducedMotion = reducedMotionQuery.matches;
reducedMotionQuery.addEventListener('change', (e) => {
  stage.reducedMotion = e.matches;
  if (e.matches && playing) togglePlay();
});

const togglePlay = () => {
  playing = !playing;
  hud.setPlaying(playing);
};

// ---- Recitation and captions ----------------------------------------------

const setCaptionLang = (lang: CaptionLang) => {
  captionLang = lang;
  hud.setCaptionLang(lang);
  recitation.setLang(lang);
};

const toggleRecitation = async () => {
  hud.setRecitation(!recitation.enabled, recitationPlaying);
  const on = await recitation.toggle();
  hud.setRecitation(on, on && recitationPlaying);
};

const toggleCaptions = () => {
  const on = hud.ccButton.getAttribute('aria-pressed') !== 'true';
  hud.setCaptionsOn(on);
  store.set(STORE_CC, String(on));
  if (on && detected) {
    hud.showNotice(detectedNotice(detected.lang, detected.country));
    detected = null;
  }
};

hud.setCaptionLang(captionLang);
hud.setCaptionsOn(store.get(STORE_CC) !== 'false');
hud.setRecitation(false, false);

// The visitor's own choice wins; `?country=` (for testing) overrides it on purpose.
const countryParam = new URLSearchParams(location.search).has('country');
// Captions follow the interface if it was chosen, or is in French or Arabic; for the others,
// guess from the country (captions have more languages than the interface).
const followsInterface = language.chosen || uiLang() !== 'en';
if ((!isCaptionLang(storedLang) && !followsInterface) || countryParam) {
  void detectCountry({
    search: location.search,
    // A country lookup service, if this deploy has one (VITE_GEO_URL, returning
    // {"country":"TN"}); GitHub Pages has none, so the browser's hints are used.
    fetchGeo: async () => {
      const url = import.meta.env.VITE_GEO_URL;
      if (!url) return null;
      const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
      if (!res.ok || !res.headers.get('content-type')?.includes('json')) return null;
      return res.json();
    },
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    languages: navigator.languages,
  }).then((found) => {
    if (!found) return;
    const lang = langForCountry(found.code);
    setCaptionLang(lang);
    if (lang !== 'en' && lang !== uiLang()) detected = { country: found.code, lang };
  });
}

hud.soundButton.addEventListener('click', () => void toggleRecitation());
hud.ccButton.addEventListener('click', toggleCaptions);
hud.ccLang.addEventListener('change', () => {
  const lang = hud.ccLang.value;
  if (!isCaptionLang(lang)) return;
  store.set(STORE_LANG, lang);
  detected = null;
  setCaptionLang(lang);
});

// ---- Gesture controller ---------------------------------------------------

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
  scrubTime: (rate) => {
    // Only models that follow the date (the Solar System) have time to move through.
    scrubRate = rate !== null && stage.model.usesTime ? rate : null;
    hud.setScrub(scrubRate);
  },
});

// ---- Dates and events ------------------------------------------------------

const MIN_DAYS = daysSinceJ2000(FIRST_DATE);
const MAX_DAYS = daysSinceJ2000(LAST_DATE);
const simDate = () => new Date(J2000_MS + simDays * DAY_MS);

const events = presetEvents(new Date());
const watcher = new EventWatcher(events);

/** Goes to a date and stops there, optionally flying to a part (the Moon for an eclipse). */
const jumpTo = (date: Date, focus: string | null = null) => {
  simDays = daysSinceJ2000(clampDate(date));
  playing = false;
  hud.setPlaying(false);
  if (focus && stage.model.usesTime) {
    stage.select(focus);
    stage.focusOn(focus, 22);
  }
};

hud.setEvents(
  events.map((e) => e.label),
  (i) => {
    const e = events[i];
    if (e) jumpTo(e.date, e.focus);
  },
);
hud.dateInput.addEventListener('change', () => {
  const picked = new Date(`${hud.dateInput.value}T12:00:00Z`);
  if (!Number.isNaN(picked.getTime())) jumpTo(picked);
});
const goToNow = () => (simDays = daysSinceJ2000(new Date()));
hud.nowButton.addEventListener('click', goToNow);

/** Speed slider is logarithmic: 0 → 1 day/s, 4 → 10,000 days/s. */
const daysPerSecond = () => 10 ** Number(hud.speedInput.value);

// ---- Intro ----------------------------------------------------------------

const intro = $('intro');
const startCamera = $<HTMLButtonElement>('start-camera');
const introError = $('intro-error');

const cameraToggle = $<HTMLButtonElement>('camera-toggle');
const helpGestures = $<HTMLDetailsElement>('help-gestures');
const helpPointer = $<HTMLDetailsElement>('help-pointer');

/** Opens the help for the way the visitor is steering now, and closes the other. */
const showHelp = (way: 'hand' | 'pointer') => {
  helpGestures.open = way === 'hand';
  helpPointer.open = way === 'pointer';
};

/** Every camera button on the page (intro, view controls) shows the same state. */
const showCameraState = (state: 'off' | 'starting' | 'on') => {
  startCamera.disabled = state !== 'off';
  startCamera.textContent = state === 'starting' ? t('Loading hand tracking…') : t('Start camera');
  cameraToggle.disabled = state === 'starting';
  cameraToggle.classList.toggle('busy', state === 'starting');
  cameraToggle.setAttribute('aria-pressed', String(state === 'on'));
  const label =
    state === 'on'
      ? t('Turn off the camera')
      : state === 'starting'
        ? t('Starting the camera…')
        : t('Use the camera');
  cameraToggle.setAttribute('aria-label', label);
  cameraToggle.title = label;
  document.body.classList.toggle('camera-on', state === 'on');
};

/** Starts steering by hand, from the intro, the view controls or the gesture trainer. */
async function turnOnCamera(): Promise<void> {
  if (tracker || cameraToggle.disabled) return;
  showCameraState('starting');
  introError.hidden = true;
  try {
    // Loaded on demand so mouse-only visitors never download MediaPipe.
    const { HandTracker } = await import('./tracking/HandTracker');
    // `?tracking=main` runs the model on the main thread, to compare with the worker.
    tracker = await HandTracker.create(
      video,
      params.get('tracking') === 'main' ? 'main' : 'worker',
    );
    tracker.onLost = () => {
      turnOffCamera();
      hud.showNotice(t('The camera stopped. You can keep exploring, or turn it on again.'));
    };
    video.hidden = false;
    intro.hidden = true;
    showCameraState('on');
    showHelp('hand');
    if (params.has('bench')) runBench();
    hud.showPart(stage.part(stage.selected), true);
  } catch (err) {
    console.error(err);
    const message =
      err instanceof Error && err.name === 'CameraError'
        ? err.message
        : t('Hand tracking could not be loaded. Check your connection and try again.');
    showCameraState('off');
    // In the intro's card if it is still up, otherwise where the visitor is looking.
    if (intro.hidden) hud.showNotice(message);
    else {
      introError.textContent = message;
      introError.hidden = false;
      startCamera.textContent = t('Try again');
    }
  }
}

/** Back to the mouse: the camera and its light go off, and nothing is left half-grabbed. */
function turnOffCamera(): void {
  if (!tracker) return;
  tracker.stop();
  tracker = null;
  gestureState = null;
  engine.update([], performance.now());
  controller.update(null, 0, (p) => p);
  handOverlay.clear();
  handPointer = null;
  hud.setCursor('hidden', 0, 0);
  hud.setGesture('none');
  hud.setOpenness(0);
  video.hidden = true;
  showCameraState('off');
  showHelp('pointer');
  hud.showPart(stage.part(stage.selected), false);
}

startCamera.addEventListener('click', () => void turnOnCamera());
cameraToggle.addEventListener('click', () => (tracker ? turnOffCamera() : void turnOnCamera()));

const startMouse = $<HTMLButtonElement>('start-mouse');
if (matchMedia('(pointer: coarse)').matches) startMouse.textContent = t('Explore by touch');
startMouse.addEventListener('click', () => {
  intro.hidden = true;
  showHelp('pointer');
});

const privacy = $<HTMLDialogElement>('privacy');
for (const b of document.querySelectorAll('[data-privacy]'))
  b.addEventListener('click', () => privacy.showModal());

// Phones stack the readout sheet on top of the bottom bar, whose height changes with what it
// shows (the time controls only appear for the Solar System).
const bottomBar = document.querySelector<HTMLElement>('.bottom-bar');
if (bottomBar) {
  new ResizeObserver(() =>
    document.documentElement.style.setProperty('--bar-h', `${bottomBar.offsetHeight}px`),
  ).observe(bottomBar);
}

// Deep links: `?mode=mouse` skips the intro, `?model=1..4` opens a model, `?explode=0..1`.
const params = new URLSearchParams(location.search);
if (params.get('mode') === 'mouse') {
  intro.hidden = true;
  showHelp('pointer');
}
const modelParam = Number(params.get('model'));
if (Number.isInteger(modelParam) && modelParam >= 1) stage.setModel(modelParam - 1);
const explodeParam = params.get('explode');
if (explodeParam !== null) stage.setExplodeTarget(Number(explodeParam));

// `?record` adds the guided recorder for replay-test sessions (loaded only then).
let recorder: RecorderPanel | null = null;
if (params.has('record')) {
  void import('./tracking/Recorder').then((m) => (recorder = new m.RecorderPanel()));
}

// ---- Gestures the visitor teaches the app ----------------------------------

const custom = new CustomGestures();
void loadTraining().then((t) => custom.use(t));
let trainer: TrainerPanel | null = null;

const runAction = (action: ActionId) => {
  switch (action) {
    case 'next-model':
      return stage.nextModel(1);
    case 'previous-model':
      return stage.nextModel(-1);
    case 'play-pause':
      return togglePlay();
    case 'now':
      return goToNow();
    case 'labels':
      return void stage.toggleLabels();
    case 'tour':
      return tour?.toggle();
    case 'reset-view':
      return stage.resetView();
    case 'recitation':
      return void toggleRecitation();
  }
};

const openTrainer = async () => {
  if (trainer) return;
  const [{ TrainerPanel }, saved] = await Promise.all([
    import('./training/TrainerPanel'),
    // Read again each time: it changes whenever a gesture is saved or deleted.
    loadTraining(),
  ]);
  if (trainer) return;
  trainer = new TrainerPanel(custom, saved, {
    video,
    hasCamera: () => tracker !== null,
    startCamera: () => void turnOnCamera(),
    onClose: () => (trainer = null),
  });
};
$('teach').addEventListener('click', () => void openTrainer());
if (params.has('train')) void openTrainer();

// ---- Classroom: share the view with other screens -------------------------

let classroom: ClassroomPanel | null = null;
/** This screen's pointer for the classroom: the hand cursor when there is one, else the mouse. */
let mousePointer: { x: number; y: number } | null = null;
let handPointer: { x: number; y: number } | null = null;
addEventListener('pointermove', (e) => {
  mousePointer = { x: e.clientX / innerWidth, y: e.clientY / innerHeight };
});
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const openClassroom = async (): Promise<ClassroomPanel> => {
  if (classroom) return classroom;
  const { ClassroomPanel } = await import('./multiplayer/ClassroomPanel');
  classroom ??= new ClassroomPanel(
    {
      view: () => ({
        ...stage.shareView(),
        simDays,
        playing,
        speed: Number(hud.speedInput.value),
      }),
      follow: (s) => {
        intro.hidden = true;
        stage.followView(s);
        simDays = s.simDays;
        if (s.playing !== playing) togglePlay();
        hud.speedInput.value = String(s.speed);
      },
      stopFollowing: () => stage.stopFollowing(),
      notice: (text) => hud.showNotice(text),
      pointer: () => {
        const p = handPointer ?? mousePointer;
        return p && { x: clamp01(p.x), y: clamp01(p.y) };
      },
    },
    () => (classroom = null),
  );
  return classroom;
};
$('classroom').addEventListener('click', () => void openClassroom().then((c) => c.show()));
// A shared link: ?join=CODE opens the class straight away.
const joinCode = params.get('join');
if (joinCode) {
  void import('@palmorrery/protocol').then(async ({ normalizeCode }) => {
    const code = normalizeCode(joinCode);
    if (code) await (await openClassroom()).join(code, 'Student');
  });
}

// ---- Language -------------------------------------------------------------

const pickLanguage = (lang: UiLang) => {
  // The page opens again in the new language, which would end a class or lose a recording.
  if (trainer || classroom?.inClass) {
    hud.showNotice(
      t('Leave the class or close “Teach a gesture” first, then change the language.'),
    );
    return;
  }
  if (intro.hidden) {
    const here = { model: stage.modelIndex, camera: tracker !== null };
    try {
      sessionStorage.setItem(RESUME, JSON.stringify(here));
    } catch {
      // Storage is off: the visitor starts from the intro again.
    }
  }
  changeLanguage(lang);
};
addLanguagePickers(pickLanguage);

/** After a change of language: back to the same model, steering the same way. */
const resume = () => {
  try {
    const saved = sessionStorage.getItem(RESUME);
    if (!saved) return;
    sessionStorage.removeItem(RESUME);
    const here = JSON.parse(saved) as { model?: unknown; camera?: unknown };
    intro.hidden = true;
    showHelp('pointer');
    if (typeof here.model === 'number') stage.setModel(here.model);
    if (here.camera === true) void turnOnCamera();
  } catch {
    // Nothing to go back to.
  }
};
resume();
// After the links above have opened or skipped the welcome card.
if (language.country) showLanguageNotice(language.country, pickLanguage);

// ---- Mouse, touch and keyboard (map-style) --------------------------------

hud.explodeInput.addEventListener('input', () => {
  stage.setExplodeTarget(Number(hud.explodeInput.value));
});
hud.playButton.addEventListener('click', togglePlay);
hud.tourButton.addEventListener('click', () => tour?.toggle());
hud.zoomIn.addEventListener('click', () => stage.zoomBy(0.7));
hud.zoomOut.addEventListener('click', () => stage.zoomBy(1 / 0.7));
hud.resetView.addEventListener('click', () => stage.resetView());

const canvas = $<HTMLCanvasElement>('scene');
let downAt: { x: number; y: number } | null = null;
let clickTimer: ReturnType<typeof setTimeout> | null = null;

canvas.addEventListener('pointerdown', (e) => (downAt = { x: e.clientX, y: e.clientY }));
canvas.addEventListener('pointerup', (e) => {
  const isClick =
    e.button === 0 && downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5;
  downAt = null;
  if (!isClick) return;
  // Wait a moment so a double-click zooms instead of pulling a part out twice.
  const { clientX: x, clientY: y } = e;
  if (clickTimer) clearTimeout(clickTimer);
  clickTimer = setTimeout(() => {
    clickTimer = null;
    const id = stage.partAt(x, y);
    if (id) stage.togglePull(id, x, y);
    else {
      stage.release();
      stage.select(null);
    }
  }, 240);
});
canvas.addEventListener('dblclick', (e) => {
  if (clickTimer) clearTimeout(clickTimer);
  clickTimer = null;
  // Double-click zooms in on that point; Shift + double-click zooms out.
  stage.zoomAt(e.clientX, e.clientY, e.shiftKey ? 2 : 0.5);
});

const PAN_STEP = 80;
const ROTATE_STEP = 0.18;

addEventListener('keydown', (e) => {
  const t = e.target;
  if (t instanceof HTMLInputElement || t instanceof HTMLSelectElement || privacy.open) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  // By position too: on French keyboards 1–4 need Shift, and Arabic ones type Arabic letters.
  const digit = e.shiftKey ? undefined : /^Digit(\d)$/.exec(e.code)?.[1];
  const n = Number(e.key) || Number(digit);
  if (Number.isInteger(n) && n >= 1 && n <= stage.modelCount) {
    stage.setModel(n - 1);
    return;
  }
  const latin = /^[\x20-\x7e]+$/.test(e.key);
  switch (latin ? e.key : (/^Key([A-Z])$/.exec(e.code)?.[1] ?? e.key)) {
    case 'ArrowLeft':
      if (e.shiftKey) stage.rotateBy(-ROTATE_STEP, 0);
      else stage.panBy(-PAN_STEP, 0);
      break;
    case 'ArrowRight':
      if (e.shiftKey) stage.rotateBy(ROTATE_STEP, 0);
      else stage.panBy(PAN_STEP, 0);
      break;
    case 'ArrowUp':
      if (e.shiftKey) stage.rotateBy(0, -ROTATE_STEP);
      else stage.panBy(0, -PAN_STEP);
      break;
    case 'ArrowDown':
      if (e.shiftKey) stage.rotateBy(0, ROTATE_STEP);
      else stage.panBy(0, PAN_STEP);
      break;
    case '+':
    case '=':
      stage.zoomBy(0.7);
      break;
    case '-':
    case '_':
      stage.zoomBy(1 / 0.7);
      break;
    case '[':
      stage.nextModel(-1);
      break;
    case ']':
      stage.nextModel(1);
      break;
    case ' ':
      if (t instanceof HTMLButtonElement) return;
      togglePlay();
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
      void toggleRecitation();
      break;
    case 'c':
    case 'C':
      toggleCaptions();
      break;
    case 'l':
    case 'L':
      stage.toggleLabels();
      break;
    case 'r':
    case 'R':
      stage.resetView();
      break;
    case 'n':
    case 'N':
      goToNow();
      break;
    default:
      return;
  }
  e.preventDefault();
});

addEventListener('resize', () => {
  stage.resize();
  handOverlay.resize();
});

// ---- Frame loop -----------------------------------------------------------

let last = performance.now();
// Not while measuring (`?bench`, `?stress=`): those ask what full quality costs.
const quality =
  params.has('bench') || params.has('stress')
    ? null
    : new AdaptiveQuality((scale) => stage.setQuality(scale));
// Loading, and coming back to the tab, are slow for a moment on any device.
quality?.pause(8);
addEventListener('visibilitychange', () => quality?.pause(4));

let fpsFrames = 0;
let fpsSince = last;
let fps = 0;
const frameMs = new RollingStats();

const trackingPerf = (): TrackingPerf | null =>
  tracker && {
    mode: tracker.mode,
    delegate: tracker.delegate,
    inference: tracker.inference.summary(),
    latency: tracker.latency.summary(),
  };

// `?bench`: measure for 10 s after a 3 s warm-up, then show a report to paste into
// docs/benchmarks.md (also left in window.palmorreryBench for scripts). Starting the camera
// restarts it, so the model's start-up never counts.
let benchRun = 0;
function runBench(): void {
  const run = ++benchRun;
  hud.showNotice('Benchmark: measuring for 13 s. Keep this tab in front.');
  setTimeout(() => {
    if (run !== benchRun) return;
    frameMs.clear();
    tracker?.inference.clear();
    tracker?.latency.clear();
    let frames = 0;
    const count = () => {
      frames++;
      if (run === benchRun) requestAnimationFrame(count);
    };
    const t0 = performance.now();
    requestAnimationFrame(count);
    setTimeout(() => {
      if (run !== benchRun) return;
      benchRun++;
      const seconds = (performance.now() - t0) / 1000;
      const report: BenchReport = {
        userAgent: navigator.userAgent,
        gpu: stage.gpuName,
        devicePixelRatio: Math.min(devicePixelRatio, 2),
        viewport: `${innerWidth}×${innerHeight}`,
        particles: stage.particleCount,
        seconds,
        fps: frames / seconds,
        frameMs: frameMs.summary(),
        tracking: trackingPerf(),
      };
      Object.assign(window, { palmorreryBench: report });
      console.info('Palmorrery benchmark', report, `\n${benchRow(report)}`);
      hud.showNotice(benchRow(report));
    }, 10_000);
  }, 3_000);
}
// `?stress=200000` adds that many extra particles, to measure how many the page can carry.
const stress = Math.min(Number(params.get('stress')) || 0, 2_000_000);
if (stress > 0) stage.addStressCloud(stress);
if (params.has('bench')) runBench();

function frame(now: number): void {
  // rAF timestamps can be earlier than the performance.now() taken at load: never go negative.
  const elapsed = now - last;
  if (elapsed > 0 && elapsed < 1000) frameMs.add(elapsed);
  const dt = Math.min(Math.max(elapsed / 1000, 0), 0.1);
  last = now;

  if (tracker) {
    const toScreen = coverMap(
      { width: video.videoWidth, height: video.videoHeight },
      { width: innerWidth, height: innerHeight },
    );
    const hands = tracker.detect(now);
    recorder?.update(now, true, hands);
    trainer?.update(hands, now);
    // While examples are being recorded, the hand teaches instead of steering.
    const learned = trainer?.capturing
      ? null
      : custom.update(hands, now, gestureState?.primary?.gesture);
    if (learned) runAction(learned);
    if (hands) {
      gestureState = engine.update(hands, now);
      handOverlay.draw(hands, toScreen);
    }
    const cursor = controller.update(trainer?.capturing ? null : gestureState, dt, toScreen);
    hud.setCursor(cursor.mode, cursor.x, cursor.y);
    handPointer =
      cursor.mode === 'hidden' ? null : { x: cursor.x / innerWidth, y: cursor.y / innerHeight };
    hud.setGesture(gestureState?.primary?.gesture ?? 'none');
    hud.setOpenness(gestureState?.primary?.openness ?? 0);
  }

  if (!tracker) {
    recorder?.update(now, false, null);
    trainer?.update(null, now);
  }
  tour?.update(dt);
  classroom?.update(now);
  if (scrubRate !== null) simDays += dt * scrubRate;
  else if (playing) simDays += dt * daysPerSecond();
  // The orbital elements are fitted to 1800–2050: stop at either end.
  simDays = Math.min(MAX_DAYS, Math.max(MIN_DAYS, simDays));
  stage.update(dt, now / 1000, simDays);

  hud.setExplode(stage.explodeAmount);
  const date = simDate();
  hud.setDate(date);
  hud.setEventCaption(stage.model.usesTime ? watcher.captionAt(date) : null);

  fpsFrames++;
  if (now - fpsSince >= 500) {
    fps = (fpsFrames * 1000) / (now - fpsSince);
    fpsFrames = 0;
    fpsSince = now;
    if (!document.hidden) quality?.sample(fps);
    hud.setPerf(perfLine(fps, frameMs.summary(), trackingPerf()));
  }

  requestAnimationFrame(frame);
}

hud.setPlaying(playing);
hud.showPart(null, false);
requestAnimationFrame(frame);
// Build the other models once the page has settled, so switching to them is instant.
setTimeout(() => stage.prebuild(), 6000);

// Installable, and works offline after the first visit (the service worker is built by pwa.ts).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const register = () =>
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((err) => console.warn('No offline mode', err));
  // Loading a language can take longer than the page's own load event.
  if (document.readyState === 'complete') register();
  else addEventListener('load', register);
}
