import {
  classify,
  evaluate,
  extractFeatures,
  handVector,
  HAND_CONNECTIONS,
  KnnClassifier,
  sampleVector,
  splitByLabel,
  toPoints,
  type Evaluation,
  type HandFrame,
  type KnnModel,
  type Prediction,
  type Sample,
} from '@palmorrery/gesture-engine';
import { languageTag, t, type Message } from '../i18n';
import type { CustomGestures } from './CustomGestures';
import type { MlpModel } from './mlp';
import { clearTraining, saveTraining } from './store';
import {
  ACTIONS,
  Capture,
  GestureFirer,
  NONE,
  parseTraining,
  type ActionId,
  type GestureClass,
  type SavedTraining,
} from './Trainer';

/**
 * "Teach a gesture": a short, hands-on flow instead of a form.
 *
 *   home → pick what it does → show your sign → show anything else → learning → try it → save
 *
 * The camera preview (with the hand skeleton) is in the panel itself, recording has a
 * countdown and a filling ring, and before saving the person tries the gesture and sees it
 * recognised. The numbers (held-out accuracy, the two methods, the mix-ups) are one tap away.
 */

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Array<Node | string>
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const SVG = 'http://www.w3.org/2000/svg';
function icon(paths: string, size = 24): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = paths;
  return svg;
}

/** An arrow that points the other way when the page reads right to left. */
function directional(svg: SVGSVGElement): SVGSVGElement {
  svg.classList.add('directional');
  return svg;
}

const actionIcon = (id: ActionId, size?: number): SVGSVGElement => {
  const svg = icon(ACTION_ICONS[id], size);
  return id === 'next-model' || id === 'previous-model' ? directional(svg) : svg;
};

/** A small picture for each action. */
const ACTION_ICONS: Record<ActionId, string> = {
  'next-model': '<circle cx="12" cy="12" r="9"/><path d="M10 8l4 4-4 4"/>',
  'previous-model': '<circle cx="12" cy="12" r="9"/><path d="M14 8l-4 4 4 4"/>',
  'play-pause': '<path d="M7 6v12l9-6z"/><path d="M18 6v12"/>',
  now: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  labels: '<path d="M4 12V5h7l9 9-7 7z"/><circle cx="8.5" cy="8.5" r="1.2"/>',
  tour: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  'reset-view': '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
  recitation:
    '<path d="M9 17V6l10-2v11"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="15" r="2"/>',
};

/** Below this, a recording didn't see the hand well enough to learn from. */
const MIN_FRAMES = 20;
const RECORD_MS = 3000;
const READY_MS = 1500;

type Screen = 'home' | 'action' | 'record' | 'other' | 'learning' | 'try';

interface Result {
  name: Message;
  evaluation: Evaluation;
  trainMs: number;
  predictMs: number;
  model: KnnModel | MlpModel;
}

interface Classifier {
  predictVector(v: Float32Array): Prediction;
}

const pct = (v: number) => v.toLocaleString(languageTag(), { style: 'percent' });

export interface TrainerHooks {
  /** The webcam video, drawn in the panel's preview. */
  video: HTMLVideoElement;
  hasCamera(): boolean;
  /** Starts the camera (same as the intro's Start camera button). */
  startCamera(): void;
  onClose(): void;
}

export class TrainerPanel {
  readonly root = el('section', { className: 'trainer tg' });
  private screen: Screen = 'home';
  /** Gestures in use (saved), and every recorded example, theirs included. */
  private classes: GestureClass[] = [];
  private samples: Sample[] = [];
  private active: SavedTraining | null = null;
  /** The gesture being taught. */
  private draft: GestureClass = { label: '', action: 'next-model' };
  private capture: Capture | null = null;
  private lastHands: readonly HandFrame[] | null = null;
  private results: Result[] = [];
  private chosen = 0;
  private tryModel: Classifier | null = null;
  private readonly firer = new GestureFirer(400, 0.75);
  private lookalikes: Array<{ label: string; like: Message }> = [];
  private toast = '';
  private learnProgress = 0;
  private cameraWasOn = false;

  /** Live elements, updated every frame without re-rendering. */
  private preview: HTMLCanvasElement | null = null;
  private ring: SVGCircleElement | null = null;
  private overlay: HTMLElement | null = null;
  private handChip: HTMLElement | null = null;
  private meters = new Map<string, HTMLElement>();
  private celebration: HTMLElement | null = null;

  constructor(
    private readonly runtime: CustomGestures,
    saved: SavedTraining | null,
    private readonly hooks: TrainerHooks,
  ) {
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', t('Teach a gesture'));
    if (saved) {
      this.classes = saved.classes;
      this.samples = saved.samples;
      if (saved.model) this.active = saved;
    }
    this.cameraWasOn = hooks.hasCamera();
    document.body.append(this.root);
    this.render();
  }

  /** True while examples are being recorded or tried (the app then ignores the hand). */
  get capturing(): boolean {
    return this.capture !== null || this.screen === 'try';
  }

  close(): void {
    this.root.remove();
    this.hooks.onClose();
  }

  // ---- Every frame ----------------------------------------------------------------------

  update(hands: readonly HandFrame[] | null, now: number): void {
    if (hands) this.lastHands = hands;
    // The camera just came on: show the live preview.
    const on = this.hooks.hasCamera();
    if (on !== this.cameraWasOn) {
      this.cameraWasOn = on;
      this.capture = null;
      this.lastHands = null;
      this.render();
    }
    this.drawPreview();
    const hand = this.lastHands?.[0];
    if (this.handChip) {
      this.handChip.classList.toggle('found', Boolean(hand));
      this.handChip.textContent = hand ? t('✋ Hand found') : t('Looking for your hand…');
    }

    if (this.capture) this.updateCapture(hands, now);
    else if (this.screen === 'try' && this.tryModel) this.updateTry(now);
  }

  private updateCapture(hands: readonly HandFrame[] | null, now: number): void {
    const capture = this.capture;
    if (!capture) return;
    const { phase, remainingMs } = capture.update(hands, now);
    if (phase === 'ready') {
      this.setOverlay(String(Math.ceil(remainingMs / (READY_MS / 3))), 'count');
      this.setRing(0);
    } else if (phase === 'recording') {
      this.setOverlay('', '');
      this.setRing(1 - remainingMs / RECORD_MS);
    } else {
      const { label, samples } = capture;
      this.capture = null;
      const ok = samples.length >= MIN_FRAMES;
      if (ok) this.samples = [...this.samples.filter((s) => s.label !== label), ...samples];
      this.render();
      this.setOverlay(
        ok ? '✓' : t('I couldn’t see your hand well. Try again in better light.'),
        ok ? 'done' : 'warn',
      );
    }
  }

  private updateTry(now: number): void {
    const hand = this.lastHands?.[0];
    const p = hand
      ? (this.tryModel?.predictVector(handVector(hand.landmarks, hand.handedness)) ?? null)
      : null;
    for (const [label, meter] of this.meters) {
      const value = p && p.label === label ? p.confidence : 0;
      meter.style.setProperty('--v', value.toFixed(3));
      meter.classList.toggle('lit', value >= 0.75);
    }
    const fired = this.firer.update(p, now);
    if (fired && this.celebration) {
      const c = this.classesInTraining().find((x) => x.label === fired);
      this.celebration.replaceChildren(
        el('b', {}, t('✓ Recognised!')),
        el(
          'span',
          {},
          c ? t('“{name}” → {action}', { name: fired, action: t(ACTIONS[c.action]) }) : fired,
        ),
      );
      this.celebration.classList.remove('pop');
      void this.celebration.offsetWidth; // restart the animation
      this.celebration.classList.add('pop');
    }
  }

  /** The webcam, mirrored like a mirror, with the hand's 21 points joined up. */
  private drawPreview(): void {
    const canvas = this.preview;
    const video = this.hooks.video;
    if (!canvas || video.readyState < 2 || !video.videoWidth) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    // Cover the canvas with the video, keeping its shape.
    const scale = Math.max(w / video.videoWidth, h / video.videoHeight);
    const dw = video.videoWidth * scale;
    const dh = video.videoHeight * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, dx, dy, dw, dh);
    ctx.restore();
    ctx.fillStyle = 'rgba(6, 9, 20, 0.35)';
    ctx.fillRect(0, 0, w, h);

    const hand = this.lastHands?.[0];
    if (!hand) return;
    const pt = (i: number): [number, number] => {
      const p = hand.landmarks[i];
      return p ? [w - (dx + p.x * dw), dy + p.y * dh] : [0, 0];
    };
    ctx.strokeStyle = '#f6b35c';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const [a, b] of HAND_CONNECTIONS) {
      const [x1, y1] = pt(a);
      const [x2, y2] = pt(b);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff1c4';
    for (let i = 0; i < hand.landmarks.length; i++) {
      const [x, y] = pt(i);
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private setRing(progress: number): void {
    if (this.ring) this.ring.style.strokeDashoffset = String(100 - Math.min(1, progress) * 100);
  }

  private setOverlay(text: string, kind: '' | 'count' | 'done' | 'warn'): void {
    if (!this.overlay) return;
    this.overlay.textContent = text;
    this.overlay.className = `tg-overlay ${kind}`;
  }

  // ---- Helpers ---------------------------------------------------------------------------

  private count(label: string): number {
    return this.samples.filter((s) => s.label === label).length;
  }

  private recorded(label: string): boolean {
    return this.count(label) >= MIN_FRAMES;
  }

  private go(screen: Screen): void {
    this.screen = screen;
    this.capture = null;
    this.render();
  }

  private button(
    content: string | Node,
    onClick: () => void,
    className = 'tg-btn',
    label?: string,
  ): HTMLButtonElement {
    const b = el('button', { type: 'button', className });
    b.append(content);
    if (label) b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }

  private header(title: string, back?: Screen): HTMLElement {
    const steps: Screen[] = ['action', 'record', 'other', 'learning', 'try'];
    const at = steps.indexOf(this.screen);
    return el(
      'header',
      { className: 'tg-header' },
      back
        ? this.button(
            directional(icon('<path d="M15 6l-6 6 6 6"/>', 18)),
            () => this.go(back),
            'tg-icon',
            t('Back'),
          )
        : el('span', { className: 'tg-spacer' }),
      el('h2', {}, title),
      this.button('×', () => this.close(), 'tg-icon', t('Close')),
      at >= 0
        ? el(
            'ol',
            { className: 'tg-steps' },
            ...steps.map((_, i) =>
              el('li', { className: i < at ? 'done' : i === at ? 'now' : '' }),
            ),
          )
        : '',
    );
  }

  /** The camera preview: video, skeleton, progress ring and the big countdown. */
  private stage(): HTMLElement {
    if (!this.hooks.hasCamera()) {
      this.preview = null;
      return el(
        'div',
        { className: 'tg-stage off' },
        icon('<path d="M3 7h12v10H3z"/><path d="M15 10l6-3v10l-6-3"/>', 40),
        el('p', {}, t('Your camera is off. The app needs to see your hand to learn it.')),
        this.button(t('Turn on the camera'), () => this.hooks.startCamera(), 'tg-btn primary'),
        el('small', {}, t('Your video stays on this device.')),
      );
    }
    const canvas = el('canvas', { className: 'tg-video', width: 480, height: 360 });
    this.preview = canvas;
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'tg-ring');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML =
      '<circle class="track" cx="50" cy="50" r="46"/><circle class="fill" cx="50" cy="50" r="46" pathLength="100"/>';
    this.ring = svg.querySelector('.fill');
    this.overlay = el('div', { className: 'tg-overlay' });
    this.overlay.setAttribute('aria-live', 'assertive');
    this.handChip = el('span', { className: 'tg-chip' }, t('Looking for your hand…'));
    return el('div', { className: 'tg-stage' }, canvas, svg, this.overlay, this.handChip);
  }

  private startRecording(label: string): void {
    this.capture = new Capture(label, performance.now(), READY_MS, RECORD_MS);
    this.render();
  }

  // ---- Screens ---------------------------------------------------------------------------

  private render(): void {
    this.preview = null;
    this.ring = null;
    this.overlay = null;
    this.handChip = null;
    this.celebration = null;
    this.meters.clear();
    const view =
      this.screen === 'home'
        ? this.homeScreen()
        : this.screen === 'action'
          ? this.actionScreen()
          : this.screen === 'record'
            ? this.recordScreen()
            : this.screen === 'other'
              ? this.otherScreen()
              : this.screen === 'learning'
                ? this.learningScreen()
                : this.tryScreen();
    this.root.replaceChildren(...view);
    this.root.dataset.screen = this.screen;
  }

  private homeScreen(): Array<Node | string> {
    const saved = this.active?.model ? this.active.classes : [];
    const cards = saved.map((c) => {
      const action = el('select', { className: 'tg-select' });
      action.setAttribute('aria-label', t('What “{name}” does', { name: c.label }));
      for (const [id, text] of Object.entries(ACTIONS))
        action.append(el('option', { value: id }, t(text)));
      action.value = c.action;
      action.addEventListener(
        'change',
        () => void this.changeAction(c.label, action.value as ActionId),
      );
      return el(
        'li',
        { className: 'tg-gesture' },
        el('span', { className: 'tg-gesture-icon' }, actionIcon(c.action)),
        el('div', {}, el('b', {}, c.label), action),
        this.button(
          icon('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12"/>', 18),
          () => void this.deleteGesture(c.label),
          'tg-icon danger',
          t('Delete {name}', { name: c.label }),
        ),
      );
    });
    const teach = this.button(
      el(
        'span',
        { className: 'tg-new' },
        el('span', { className: 'tg-plus' }, '+'),
        el(
          'span',
          {},
          el('b', {}, saved.length ? t('Teach a new gesture') : t('Teach your first gesture')),
          el('small', {}, t('About 20 seconds')),
        ),
      ),
      () => {
        this.draft = { label: '', action: 'next-model' };
        this.results = [];
        this.toast = '';
        this.go('action');
      },
      'tg-card-btn',
    );
    return [
      this.header(t('Your gestures')),
      saved.length
        ? el('ul', { className: 'tg-gestures' }, ...cards)
        : el(
            'div',
            { className: 'tg-hero' },
            el('div', { className: 'tg-hero-hand' }, '✋'),
            el(
              'p',
              {},
              t(
                'Make up your own hand sign and choose what it does. The app learns it from a few seconds of video, right here in your browser.',
              ),
            ),
          ),
      teach,
      this.toast ? el('p', { className: 'tg-toast', role: 'status' }, this.toast) : '',
      this.filesMenu(),
    ];
  }

  private actionScreen(): Array<Node | string> {
    const grid = Object.entries(ACTIONS).map(([id, text]) =>
      this.button(
        el(
          'span',
          { className: 'tg-action' },
          actionIcon(id as ActionId, 28),
          el('span', {}, t(text)),
        ),
        () => {
          this.draft.action = id as ActionId;
          this.go('record');
        },
        `tg-card-btn${this.draft.action === id ? ' chosen' : ''}`,
      ),
    );
    return [
      this.header(t('What should it do?'), 'home'),
      el('p', { className: 'tg-lede' }, t('Pick what happens when you show your sign.')),
      el('div', { className: 'tg-actions' }, ...grid),
    ];
  }

  private recordScreen(): Array<Node | string> {
    if (!this.draft.label) this.draft.label = this.freeName();
    const name = el('input', {
      className: 'tg-name',
      type: 'text',
      value: this.draft.label,
      maxLength: 24,
      placeholder: t('Name it, e.g. Thumbs up'),
    });
    name.setAttribute('aria-label', t('Name of your gesture'));
    name.addEventListener('change', () => {
      const label = name.value.trim();
      const taken = label === NONE || this.classes.some((c) => c.label === label);
      if (!label || taken) {
        name.value = this.draft.label;
        return;
      }
      this.samples = this.samples.map((s) => (s.label === this.draft.label ? { ...s, label } : s));
      this.draft.label = label;
    });
    const done = this.recorded(this.draft.label);
    return [
      this.header(t('Show your sign'), 'action'),
      el(
        'div',
        { className: 'tg-what' },
        el('span', { className: 'tg-gesture-icon' }, actionIcon(this.draft.action)),
        name,
        el('small', {}, t(ACTIONS[this.draft.action])),
      ),
      this.stage(),
      el(
        'p',
        { className: 'tg-lede' },
        this.capture
          ? t('Hold it, and turn your hand a little so it learns every angle.')
          : done
            ? t('Got it. Record again if you like, or go on.')
            : t('Hold your sign where the camera can see it, then press Record.'),
      ),
      this.recordControls(this.draft.label, 'other'),
    ];
  }

  private otherScreen(): Array<Node | string> {
    return [
      this.header(t('Now do anything else'), 'record'),
      el(
        'p',
        { className: 'tg-lede' },
        t(
          'Move your hand naturally for 3 seconds: wave, relax, show other signs. This teaches the app what to ignore.',
        ),
      ),
      this.stage(),
      this.recordControls(NONE, 'learning'),
    ];
  }

  private recordControls(label: string, next: Screen): HTMLElement {
    const done = this.recorded(label);
    if (this.capture) {
      return el(
        'div',
        { className: 'tg-controls' },
        el('span', { className: 'tg-recording' }, t('● Recording')),
      );
    }
    const record = this.button(
      el('span', {}, el('span', { className: 'tg-dot' }), done ? t('Record again') : t('Record')),
      () => this.startRecording(label),
      done ? 'tg-btn' : 'tg-btn record',
    );
    record.disabled = !this.hooks.hasCamera();
    const go = this.button(
      t('Next'),
      () => (next === 'learning' ? void this.learn() : this.go(next)),
      'tg-btn primary',
    );
    go.disabled = !done;
    return el('div', { className: 'tg-controls' }, record, go);
  }

  private learningScreen(): Array<Node | string> {
    const ring = document.createElementNS(SVG, 'svg');
    ring.setAttribute('class', 'tg-learn-ring');
    ring.setAttribute('viewBox', '0 0 100 100');
    ring.setAttribute('aria-hidden', 'true');
    ring.innerHTML =
      '<circle class="track" cx="50" cy="50" r="44"/><circle class="fill" cx="50" cy="50" r="44" pathLength="100"/>';
    const fill = ring.querySelector<SVGCircleElement>('.fill');
    if (fill) fill.style.strokeDashoffset = String(100 - this.learnProgress * 100);
    const words =
      this.learnProgress < 0.3
        ? t('Looking at the shape of your hand…')
        : this.learnProgress < 0.7
          ? t('Comparing it with your other movements…')
          : t('Testing itself on moments it hasn’t seen…');
    return [
      this.header(t('Learning your sign')),
      el(
        'div',
        { className: 'tg-learning', role: 'status' },
        ring,
        el('b', { className: 'tg-learn-pct' }, `${Math.round(this.learnProgress * 100)}%`),
        el('p', {}, words),
      ),
    ];
  }

  private tryScreen(): Array<Node | string> {
    const e = this.results[this.chosen]?.evaluation;
    const meters = this.classesInTraining().map((c) => {
      const bar = el('div', { className: 'tg-meter' }, el('span', {}));
      this.meters.set(c.label, bar);
      return el(
        'li',
        {},
        el('span', { className: 'tg-gesture-icon small' }, actionIcon(c.action, 18)),
        el('b', {}, c.label),
        bar,
      );
    });
    this.celebration = el('div', { className: 'tg-celebrate', role: 'status' });

    let score: HTMLElement | string = '';
    if (e) {
      const total = e.confusion.flat().reduce((a, b) => a + b, 0);
      const right = Math.round(e.accuracy * total);
      const good = e.accuracy >= 0.9;
      score = el(
        'details',
        { className: `tg-score ${good ? 'good' : 'meh'}` },
        el(
          'summary',
          {},
          good
            ? t('✓ Passed its test: {right} out of {total}', { right, total })
            : t('It got {right} out of {total} in its test. Record again, moving your hand more.', {
                right,
                total,
              }),
        ),
        this.details(),
      );
    }
    const warnings = this.lookalikes.map((w) =>
      el(
        'p',
        { className: 'tg-warn' },
        t(
          '“{name}” looks like the app’s own {like}. Both may react: a more different sign works better.',
          { name: w.label, like: t(w.like) },
        ),
      ),
    );

    return [
      this.header(t('Try it!'), 'other'),
      el(
        'p',
        { className: 'tg-lede' },
        t('Show your sign. The bar fills when the app recognises it.'),
      ),
      el('div', { className: 'tg-try' }, this.stage(), this.celebration),
      el('ul', { className: 'tg-meters' }, ...meters),
      score,
      ...warnings,
      el(
        'div',
        { className: 'tg-controls' },
        this.button(t('Record again'), () => this.go('record'), 'tg-btn'),
        this.button(t('Save'), () => void this.save(), 'tg-btn primary'),
      ),
    ];
  }

  /** For the curious: the two methods side by side and what was mixed up with what. */
  private details(): HTMLElement {
    const e = this.results[this.chosen]?.evaluation;
    const rows = this.results.map((m, i) => {
      const radio = el('input', { type: 'radio', name: 'tg-model', checked: i === this.chosen });
      radio.setAttribute('aria-label', t('Use {name}', { name: t(m.name) }));
      radio.addEventListener('change', () => {
        this.chosen = i;
        void this.prepareTry().then(() => this.render());
      });
      return el(
        'tr',
        {},
        el('td', {}, radio),
        el('td', {}, t(m.name)),
        el('td', {}, pct(m.evaluation.accuracy)),
        el(
          'td',
          {},
          m.trainMs < 1000 ? `${m.trainMs.toFixed(0)} ms` : `${(m.trainMs / 1000).toFixed(1)} s`,
        ),
        el('td', {}, `${m.predictMs.toFixed(2)} ms`),
      );
    });
    const name = (l: string) => (l === NONE ? t('other') : l);
    return el(
      'div',
      { className: 'tg-details' },
      el(
        'p',
        {},
        t(
          'It learned from most of your recording and was tested on the last part, which it had never seen. Two methods learned side by side; the better one was picked.',
        ),
      ),
      el(
        'table',
        { className: 'trainer-results' },
        el(
          'thead',
          {},
          el(
            'tr',
            {},
            ...['', t('Method'), t('Correct'), t('Learning'), t('Per check')].map((h) =>
              el('th', {}, h),
            ),
          ),
        ),
        el('tbody', {}, ...rows),
      ),
      e
        ? el(
            'table',
            { className: 'confusion' },
            el('caption', {}, t('What you showed (rows) and what it saw (columns)')),
            el('tr', {}, el('th', {}), ...e.labels.map((l) => el('th', {}, name(l)))),
            ...e.confusion.map((row, ri) =>
              el(
                'tr',
                {},
                el('th', {}, name(e.labels[ri] ?? '')),
                ...row.map((n, c) =>
                  el('td', { className: ri === c ? 'hit' : n ? 'miss' : '' }, String(n)),
                ),
              ),
            ),
          )
        : '',
    );
  }

  private filesMenu(): HTMLElement {
    const file = el('input', { type: 'file', accept: 'application/json', hidden: true });
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        const loaded = parseTraining(JSON.parse(await f.text()));
        this.classes = loaded.classes;
        this.samples = loaded.samples;
        this.draft = { label: '', action: 'next-model' };
        if (loaded.model) {
          this.active = loaded;
          await this.runtime.use(loaded);
          await saveTraining(loaded).catch(() => undefined);
          this.toast = t('Gestures loaded: {n}', { n: loaded.classes.length });
          this.go('home');
        } else {
          // Examples without a learned model: learn them now.
          await this.learn();
        }
      } catch {
        this.toast = t('That file isn’t a Palmorrery gesture file.');
        this.go('home');
      }
    });
    const exp = this.button(
      t('Save to a file'),
      () => {
        const data = JSON.stringify(this.active ?? this.snapshot(null));
        const blob = new Blob([data], { type: 'application/json' });
        const a = el('a', {
          href: URL.createObjectURL(blob),
          download: 'palmorrery-gestures.json',
        });
        a.click();
        URL.revokeObjectURL(a.href);
      },
      'tg-link',
    );
    const imp = this.button(t('Load from a file'), () => file.click(), 'tg-link');
    const all = this.button(
      t('Delete all'),
      async () => {
        if (!confirm(t('Delete all the gestures you taught the app?'))) return;
        this.classes = [];
        this.samples = [];
        this.active = null;
        await clearTraining().catch(() => undefined);
        await this.runtime.use(null);
        this.toast = t('All your gestures were deleted.');
        this.render();
      },
      'tg-link danger',
    );
    // What each one does: a bubble on hover or keyboard focus, plain text on touch screens.
    const explained = (button: HTMLButtonElement, id: string, text: string) => {
      button.setAttribute('aria-describedby', id);
      return el(
        'div',
        { className: 'tg-file' },
        button,
        el('span', { id, className: 'tg-tip' }, text),
      );
    };
    return el(
      'div',
      { className: 'tg-files trainer-files' },
      explained(
        exp,
        'tip-save',
        t(
          'Downloads your gestures as a small file (.json), to keep a copy or use them on another device. It holds hand positions, never pictures.',
        ),
      ),
      explained(
        imp,
        'tip-load',
        t(
          'Opens a gesture file you saved from Palmorrery (palmorrery-gestures.json). It replaces the gestures you have now.',
        ),
      ),
      explained(
        all,
        'tip-delete',
        t(
          'Removes every gesture you taught, from this browser. To keep a copy, save them to a file first.',
        ),
      ),
      file,
    );
  }

  // ---- Learning, saving, deleting ---------------------------------------------------------

  private freeName(): string {
    let n = this.classes.length + 1;
    const name = () => t('My sign {n}', { n });
    while (this.classes.some((c) => c.label === name())) n++;
    return name();
  }

  /** The gestures this round learns: those already saved plus the one being taught. */
  private classesInTraining(): GestureClass[] {
    const list = [...this.classes];
    if (this.draft.label && !list.some((c) => c.label === this.draft.label)) list.push(this.draft);
    return list.filter((c) => this.recorded(c.label));
  }

  private snapshot(model: KnnModel | MlpModel | null): SavedTraining {
    return { version: 1, classes: this.classesInTraining(), samples: this.samples, model };
  }

  /** Learns with both methods on 80 % of each gesture's frames, tests on the rest. */
  private async learn(): Promise<void> {
    this.learnProgress = 0;
    this.go('learning');
    const classes = this.classesInTraining();
    const keep = new Set([...classes.map((c) => c.label), NONE]);
    const data = this.samples.filter((s) => keep.has(s.label));
    this.lookalikes = this.findLookalikes(classes);
    const { train, test } = splitByLabel(data, 0.2);
    const truth = test.map((s) => s.label);
    const vectors = test.map(sampleVector);
    this.results = [];

    let t0 = performance.now();
    const knn = KnnClassifier.train(train);
    const knnTrain = performance.now() - t0;
    t0 = performance.now();
    const knnPred = vectors.map((v) => knn.predictVector(v).label);
    this.results.push({
      name: 'Quick match (k-nearest neighbours)',
      evaluation: evaluate(truth, knnPred),
      trainMs: knnTrain,
      predictMs: (performance.now() - t0) / Math.max(1, vectors.length),
      model: knn.toJSON(),
    });
    this.learnProgress = 0.1;
    this.render();

    try {
      const { MlpClassifier, pickBackend } = await import('./mlp');
      await pickBackend();
      const epochs = 40;
      t0 = performance.now();
      const mlp = await MlpClassifier.train(train, {
        epochs,
        onEpoch: (n) => {
          this.learnProgress = 0.1 + 0.85 * (n / epochs);
          if (this.screen === 'learning') this.render();
        },
      });
      const mlpTrain = performance.now() - t0;
      t0 = performance.now();
      const mlpPred = vectors.map((v) => mlp.predictVector(v).label);
      this.results.push({
        name: 'Neural network',
        evaluation: evaluate(truth, mlpPred),
        trainMs: mlpTrain,
        predictMs: (performance.now() - t0) / Math.max(1, vectors.length),
        model: mlp.toJSON(),
      });
      mlp.dispose();
    } catch (err) {
      // The quick match is ready anyway.
      console.error(err);
    }
    // The best one; on a tie, the quick match (simpler, and instant to use).
    this.chosen = this.results.reduce(
      (best, r, i) =>
        r.evaluation.accuracy > (this.results[best]?.evaluation.accuracy ?? -1) ? i : best,
      0,
    );
    await this.prepareTry();
    this.learnProgress = 1;
    this.go('try');
  }

  /** The chosen model, ready to recognise the live camera on the Try screen. */
  private async prepareTry(): Promise<void> {
    const m = this.results[this.chosen]?.model;
    this.firer.reset();
    if (!m) this.tryModel = null;
    else if (m.kind === 'knn') this.tryModel = KnnClassifier.load(m);
    else {
      const { MlpClassifier } = await import('./mlp');
      this.tryModel = MlpClassifier.load(m);
    }
  }

  /**
   * Taught gestures the app's own recogniser mostly reads as one of its signs (peace switches
   * model, fist assembles, pinch grabs...): those would make one sign do two things.
   */
  private findLookalikes(classes: GestureClass[]): Array<{ label: string; like: Message }> {
    const names: Record<string, Message> = {
      open: 'open hand (spreads the model apart)',
      fist: 'fist (puts the model together)',
      point: 'pointing finger (shows a part)',
      pinch: 'pinch (grabs a part)',
      peace: 'peace sign (next model)',
    };
    return classes.flatMap((c) => {
      const mine = this.samples.filter((s) => s.label === c.label);
      if (!mine.length) return [];
      const counts = new Map<string, number>();
      for (const s of mine) {
        const g = classify(extractFeatures(toPoints(s.landmarks))).gesture;
        counts.set(g, (counts.get(g) ?? 0) + 1);
      }
      const [top, n] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ['none', 0];
      const like = names[top];
      return like && n / mine.length > 0.6 ? [{ label: c.label, like }] : [];
    });
  }

  private async save(): Promise<void> {
    const r = this.results[this.chosen];
    if (!r) return;
    const taught = this.snapshot(r.model);
    this.classes = taught.classes;
    this.active = taught;
    await this.runtime.use(taught);
    const latest = taught.classes.find((c) => c.label === this.draft.label) ?? taught.classes[0];
    try {
      await saveTraining(taught);
      this.toast = latest
        ? t('“{name}” is ready. Hold it for half a second: {action}.', {
            name: latest.label,
            action: t(ACTIONS[latest.action]),
          })
        : t('Saved.');
    } catch {
      this.toast = t('It works now, but this browser couldn’t keep it for next time.');
    }
    this.go('home');
  }

  private async changeAction(label: string, action: ActionId): Promise<void> {
    if (!this.active) return;
    const classes = this.active.classes.map((c) => (c.label === label ? { ...c, action } : c));
    this.active = { ...this.active, classes };
    this.classes = classes;
    await this.runtime.use(this.active);
    await saveTraining(this.active).catch(() => undefined);
    this.toast = t('“{name}” now does: {action}.', { name: label, action: t(ACTIONS[action]) });
    this.render();
  }

  /** Removes one taught gesture at once: the rest are relearned (instantly) and kept. */
  private async deleteGesture(label: string): Promise<void> {
    this.classes = this.classes.filter((c) => c.label !== label);
    this.samples = this.samples.filter((s) => s.label !== label);
    const left = this.classes.filter((c) => this.recorded(c.label));
    if (left.length && this.recorded(NONE)) {
      const keep = new Set([...left.map((c) => c.label), NONE]);
      const model = KnnClassifier.train(this.samples.filter((s) => keep.has(s.label))).toJSON();
      const rest: SavedTraining = { version: 1, classes: left, samples: this.samples, model };
      this.active = rest;
      await this.runtime.use(rest);
      await saveTraining(rest).catch(() => undefined);
    } else {
      this.active = null;
      await this.runtime.use(null);
      await clearTraining().catch(() => undefined);
    }
    this.toast = t('“{name}” was deleted: it does nothing any more.', { name: label });
    this.render();
  }
}
