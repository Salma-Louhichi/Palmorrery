import {
  classify,
  evaluate,
  extractFeatures,
  toPoints,
  KnnClassifier,
  sampleVector,
  splitByLabel,
  type Evaluation,
  type HandFrame,
  type KnnModel,
  type Sample,
} from '@palmorrery/gesture-engine';
import type { CustomGestures } from './CustomGestures';
import type { MlpModel } from './mlp';
import { clearTraining, saveTraining } from './store';
import {
  ACTIONS,
  Capture,
  NONE,
  parseTraining,
  type GestureClass,
  type SavedTraining,
} from './Trainer';

const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: Array<Node | string>
): HTMLElementTagNameMap[K] => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

interface Result {
  name: string;
  evaluation: Evaluation;
  trainMs: number;
  predictMs: number;
  model: KnnModel | MlpModel;
}

const pct = (v: number) => `${Math.round(v * 100)} %`;

/** Below this, a recording didn't see the hand well enough to learn from. */
const MIN_FRAMES = 20;

/**
 * "Teach a gesture": name a gesture, pick what it does, show it to the camera for three
 * seconds, and train. Shows held-out accuracy and a confusion matrix for a k-NN and a small
 * neural network side by side, then saves the chosen one in this browser.
 */
export class TrainerPanel {
  readonly root = el('section', { className: 'trainer', ariaLabel: 'Teach a gesture' });
  private classes: GestureClass[] = [];
  private samples: Sample[] = [];
  private capture: Capture | null = null;
  private results: Result[] = [];
  private chosen = 0;
  private busy = false;
  /** True once the current result has been saved (the button then says so). */
  private saved = false;
  /** The gestures in use right now (saved in this browser). */
  private active: SavedTraining | null = null;
  /** Gestures that look like one of the app's own signs, with that sign's name. */
  private lookalikes: Array<{ label: string; like: string }> = [];
  private readonly status = el('p', { className: 'trainer-status' });
  private readonly preview = el('p', { className: 'trainer-preview' });

  constructor(
    private readonly runtime: CustomGestures,
    saved: SavedTraining | null,
    private readonly hasCamera: () => boolean,
    private readonly onClose: () => void,
  ) {
    if (saved) {
      this.classes = saved.classes;
      this.samples = saved.samples;
      if (saved.model) this.active = saved;
    }
    document.body.append(this.root);
    this.render();
  }

  /** True while examples are being recorded (the app then ignores the hand). */
  get capturing(): boolean {
    return this.capture !== null;
  }

  close(): void {
    this.root.remove();
    this.onClose();
  }

  /** Called every frame with the hands (or null when there is no new camera frame). */
  update(hands: readonly HandFrame[] | null, now: number): void {
    if (this.capture) {
      const { phase, remainingMs } = this.capture.update(hands, now);
      const what =
        this.capture.label === NONE ? 'your hand doing other things' : `“${this.capture.label}”`;
      const secs = Math.ceil(remainingMs / 1000);
      this.status.className = 'trainer-status big';
      this.status.textContent =
        phase === 'ready'
          ? `Get ready to show ${what}… ${secs}`
          : phase === 'recording'
            ? `Hold it and move your hand a little… ${secs}`
            : '';
      if (phase === 'done') {
        const { label, samples } = this.capture;
        this.samples = [...this.samples.filter((s) => s.label !== label), ...samples];
        this.capture = null;
        this.results = [];
        this.saved = false;
        this.render();
        this.status.className = 'trainer-status';
        this.status.textContent =
          samples.length >= MIN_FRAMES
            ? 'Recorded ✓'
            : 'Your hand wasn’t seen well. Check the light, keep your hand in view, and try again.';
      }
      return;
    }
    const p = this.runtime.last;
    this.preview.textContent =
      this.runtime.active && p && p.label !== NONE && p.confidence >= 0.75
        ? `Right now I see “${p.label}”`
        : this.runtime.active
          ? 'Right now I see no gesture'
          : '';
  }

  private count(label: string): number {
    return this.samples.filter((s) => s.label === label).length;
  }

  private recorded(label: string): boolean {
    return this.count(label) >= MIN_FRAMES;
  }

  private record(label: string): void {
    if (!this.hasCamera()) {
      this.status.textContent = 'The camera is off. Close this panel and press “Start camera”.';
      return;
    }
    this.capture = new Capture(label, performance.now());
  }

  private recordButton(label: string, text: string): HTMLElement {
    const done = this.recorded(label);
    const b = el(
      'button',
      { type: 'button', className: done ? 'record-btn done' : 'record-btn' },
      done ? '✓ Recorded · record again' : text,
    );
    b.addEventListener('click', () => this.record(label));
    return b;
  }

  private render(): void {
    if (this.classes.length === 0) this.classes.push({ label: 'Gesture 1', action: 'next-model' });

    const cards = this.classes.map((c, i) => {
      const name = el('input', {
        type: 'text',
        value: c.label,
        ariaLabel: 'Gesture name',
        placeholder: 'e.g. Thumbs up',
        maxLength: 24,
      });
      name.addEventListener('change', () => {
        const label = name.value.trim() || c.label;
        if (label === NONE || this.classes.some((o, j) => j !== i && o.label === label)) {
          name.value = c.label;
          return;
        }
        this.samples = this.samples.map((s) => (s.label === c.label ? { ...s, label } : s));
        c.label = label;
        this.results = [];
        this.render();
      });
      const action = el('select', { ariaLabel: 'What it does' });
      for (const [id, text] of Object.entries(ACTIONS))
        action.append(el('option', { value: id }, text));
      action.value = c.action;
      action.addEventListener('change', () => {
        c.action = action.value as GestureClass['action'];
        this.saved = false;
      });
      const del = el('button', { type: 'button', className: 'icon-btn' }, '×');
      del.setAttribute('aria-label', `Remove ${c.label}`);
      del.addEventListener('click', () => {
        this.classes.splice(i, 1);
        this.samples = this.samples.filter((s) => s.label !== c.label);
        this.results = [];
        this.render();
      });
      return el(
        'li',
        { className: 'gesture-card' },
        el(
          'div',
          { className: 'gesture-card-top' },
          name,
          el('span', { className: 'muted' }, 'does'),
          action,
          del,
        ),
        this.recordButton(c.label, `✋ Show it to the camera (3 s)`),
      );
    });

    const add = el('button', { type: 'button', className: 'link-btn' }, '+ Add another gesture');
    add.addEventListener('click', () => {
      let n = this.classes.length + 1;
      while (this.classes.some((c) => c.label === `Gesture ${n}`)) n++;
      this.classes.push({ label: `Gesture ${n}`, action: 'next-model' });
      this.render();
    });

    const ready = this.classes.every((c) => this.recorded(c.label)) && this.recorded(NONE);
    const teach = el(
      'button',
      { type: 'button', className: 'primary', disabled: !ready || this.busy },
      'Teach the app',
    );
    teach.addEventListener('click', () => void this.train());

    const closeBtn = el('button', { type: 'button', className: 'icon-btn' }, '×');
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.addEventListener('click', () => this.close());

    const step = (n: number, title: string, ...body: Array<Node | string>) =>
      el(
        'section',
        { className: 'trainer-step' },
        el('h3', {}, el('span', { className: 'step-n' }, String(n)), title),
        ...body,
      );

    this.root.replaceChildren(
      el('header', {}, el('h2', {}, 'Teach a gesture'), closeBtn),
      el(
        'p',
        { className: 'muted' },
        'Make up your own hand sign and choose what it does. The app learns it from a few seconds of video, right here in your browser.',
      ),
      this.hasCamera()
        ? ''
        : el(
            'p',
            { className: 'trainer-warning' },
            'The camera is off. Close this panel and press “Start camera” first.',
          ),
      this.renderActive(),
      step(
        1,
        this.active
          ? 'Teach another gesture, or change these'
          : 'Name it, choose what it does, and show it',
        el('ol', { className: 'trainer-classes' }, ...cards),
        add,
      ),
      step(
        2,
        'Show your hand doing something else',
        el(
          'p',
          { className: 'muted' },
          'Move your hand naturally for 3 seconds, so the app learns what to ignore.',
        ),
        this.recordButton(NONE, '✋ Record other movements (3 s)'),
      ),
      step(
        3,
        'Let the app learn',
        el('div', { className: 'trainer-actions' }, teach),
        ready || this.busy
          ? ''
          : el('p', { className: 'muted small' }, 'Record steps 1 and 2 first.'),
      ),
      this.status,
      this.renderResults(),
      this.preview,
      this.renderFiles(),
    );
  }

  /** The result in plain words; the comparison of models only for the curious. */
  private renderResults(): HTMLElement {
    // Nothing to show until both methods have finished learning.
    const r = this.results[this.chosen];
    if (!r || this.busy) return el('div');
    const e = r.evaluation;
    const total = e.confusion.flat().reduce((a, b) => a + b, 0);
    const right = Math.round(e.accuracy * total);
    const verdict =
      e.accuracy >= 0.9
        ? {
            cls: 'good',
            text: `✓ Ready! In a quick test it recognised your gestures ${right} out of ${total} times.`,
          }
        : e.accuracy >= 0.7
          ? {
              cls: 'ok',
              text: `It got ${right} out of ${total} right. Good, but it sometimes mixes things up: record again and move your hand a little more.`,
            }
          : {
              cls: 'bad',
              text: `It only got ${right} out of ${total} right. Try gestures that look more different from each other, and record again.`,
            };

    // Your gestures first, then the other movements.
    const order = e.labels
      .map((label, i) => ({ label, i }))
      .sort((a, b) => Number(a.label === NONE) - Number(b.label === NONE));
    const lines = order.map(({ label, i }) => {
      const row = e.confusion[i] ?? [];
      const n = row.reduce((a, b) => a + b, 0);
      const hit = row[i] ?? 0;
      return el(
        'li',
        {},
        label === NONE
          ? `Other movements: ignored ${hit} of ${n} times`
          : `“${label}”: recognised ${hit} of ${n} times`,
      );
    });

    const warnings = this.lookalikes.map((w) =>
      el(
        'p',
        { className: 'trainer-verdict bad lookalike' },
        `“${w.label}” looks a lot like the app’s own ${w.like}. Both may react when you show it, so try a sign that looks more different.`,
      ),
    );
    const use = el(
      'button',
      { type: 'button', className: 'primary' },
      this.saved ? 'Saved ✓' : this.classes.length > 1 ? 'Use these gestures' : 'Use this gesture',
    );
    use.disabled = this.saved;
    use.addEventListener('click', () => void this.save());

    // For the curious: both models, how they did, and what was confused with what.
    const table = el(
      'table',
      { className: 'trainer-results' },
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          ...['', 'Method', 'Correct', 'Learning time', 'Time per check'].map((h) =>
            el('th', {}, h),
          ),
        ),
      ),
      el(
        'tbody',
        {},
        ...this.results.map((m, i) => {
          const radio = el('input', { type: 'radio', name: 'model', checked: i === this.chosen });
          radio.setAttribute('aria-label', `Use ${m.name}`);
          radio.addEventListener('change', () => {
            this.chosen = i;
            this.saved = false;
            this.render();
          });
          return el(
            'tr',
            {},
            el('td', {}, radio),
            el('td', {}, m.name),
            el('td', {}, pct(m.evaluation.accuracy)),
            el(
              'td',
              {},
              m.trainMs < 1000
                ? `${m.trainMs.toFixed(0)} ms`
                : `${(m.trainMs / 1000).toFixed(1)} s`,
            ),
            el('td', {}, `${m.predictMs.toFixed(2)} ms`),
          );
        }),
      ),
    );
    const matrix = el(
      'table',
      { className: 'confusion' },
      el('caption', {}, 'What you showed (rows) and what it saw (columns)'),
      el('tr', {}, el('th', {}), ...e.labels.map((l) => el('th', {}, l === NONE ? 'other' : l))),
      ...e.confusion.map((row, ri) =>
        el(
          'tr',
          {},
          el('th', {}, e.labels[ri] === NONE ? 'other' : (e.labels[ri] ?? '')),
          ...row.map((n, c) =>
            el('td', { className: ri === c ? 'hit' : n ? 'miss' : '' }, String(n)),
          ),
        ),
      ),
    );
    const details = el(
      'details',
      { className: 'trainer-details' },
      el('summary', {}, 'How it was tested'),
      el(
        'p',
        { className: 'muted small' },
        `The app learned from most of your recording and was tested on the last part, which it had never seen (${total} video frames). Two methods learned side by side; the better one is picked for you.`,
      ),
      table,
      matrix,
    );

    return el(
      'div',
      { className: 'trainer-report' },
      el('p', { className: `trainer-verdict ${verdict.cls}` }, verdict.text),
      el('ul', { className: 'trainer-lines' }, ...lines),
      ...warnings,
      use,
      details,
    );
  }

  private renderFiles(): HTMLElement {
    const exp = el('button', { type: 'button', className: 'text-btn' }, 'Save to a file');
    exp.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(this.snapshot())], { type: 'application/json' });
      const a = el('a', { href: URL.createObjectURL(blob), download: 'palmorrery-gestures.json' });
      a.click();
      URL.revokeObjectURL(a.href);
    });
    const file = el('input', { type: 'file', accept: 'application/json', hidden: true });
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        const t = parseTraining(JSON.parse(await f.text()));
        this.classes = t.classes;
        this.samples = t.samples;
        this.results = [];
        await saveTraining(t);
        await this.runtime.use(t);
        this.render();
        this.status.textContent = `Loaded ${t.classes.length} gesture${t.classes.length === 1 ? '' : 's'}.`;
      } catch {
        this.status.textContent = 'That file isn’t a Palmorrery gesture file.';
      }
    });
    const imp = el('button', { type: 'button', className: 'text-btn' }, 'Load from a file');
    imp.addEventListener('click', () => file.click());
    const forget = el(
      'button',
      { type: 'button', className: 'text-btn danger' },
      'Delete all my gestures',
    );
    forget.addEventListener('click', async () => {
      if (!confirm('Delete all the gestures you taught the app?')) return;
      this.classes = [];
      this.samples = [];
      this.results = [];
      await clearTraining();
      await this.runtime.use(null);
      this.render();
      this.status.textContent = 'All your gestures were deleted.';
    });
    return el(
      'details',
      { className: 'trainer-more' },
      el('summary', {}, 'More options'),
      el('p', { className: 'trainer-files' }, exp, imp, forget, file),
    );
  }

  /**
   * Learned gestures that the app's own recogniser mostly reads as one of its signs (peace
   * switches model, fist assembles, pinch grabs...): those would make one sign do two things.
   */
  private findLookalikes(): Array<{ label: string; like: string }> {
    const names: Record<string, string> = {
      open: 'open hand (spreads the model apart)',
      fist: 'fist (puts the model together)',
      point: 'pointing finger (shows a part)',
      pinch: 'pinch (grabs a part)',
      peace: 'peace sign (next model)',
    };
    return this.classes.flatMap((c) => {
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

  /** "Your gestures": what is in use now, each with Delete. */
  private renderActive(): HTMLElement | string {
    const t = this.active;
    if (!t?.model || t.classes.length === 0) return '';
    return el(
      'section',
      { className: 'trainer-active' },
      el('h3', {}, 'Your gestures'),
      el(
        'ul',
        {},
        ...t.classes.map((c) => {
          const del = el('button', { type: 'button', className: 'text-btn danger' }, 'Delete');
          del.setAttribute('aria-label', `Delete ${c.label}`);
          del.addEventListener('click', () => void this.deleteGesture(c.label));
          return el(
            'li',
            {},
            el('span', {}, el('b', {}, `“${c.label}”`), ` → ${ACTIONS[c.action]}`),
            del,
          );
        }),
      ),
    );
  }

  /** Removes one learned gesture at once: the rest are relearned (instantly) and kept. */
  private async deleteGesture(label: string): Promise<void> {
    this.classes = this.classes.filter((c) => c.label !== label);
    this.samples = this.samples.filter((s) => s.label !== label);
    this.results = [];
    const left = this.classes.filter((c) => this.recorded(c.label));
    if (left.length && this.recorded(NONE)) {
      const keep = new Set([...left.map((c) => c.label), NONE]);
      const model = KnnClassifier.train(this.samples.filter((s) => keep.has(s.label))).toJSON();
      const t: SavedTraining = { version: 1, classes: left, samples: this.samples, model };
      this.active = t;
      await this.runtime.use(t);
      await saveTraining(t).catch(() => undefined);
    } else {
      this.active = null;
      await this.runtime.use(null);
      await clearTraining().catch(() => undefined);
    }
    this.render();
    this.status.textContent = `“${label}” was deleted: it does nothing any more.`;
  }

  private snapshot(model: KnnModel | MlpModel | null = null): SavedTraining {
    return { version: 1, classes: this.classes, samples: this.samples, model };
  }

  /** Trains both models on 80 % of each gesture's frames and tests them on the rest. */
  private async train(): Promise<void> {
    this.busy = true;
    this.results = [];
    this.render();
    this.lookalikes = this.findLookalikes();
    const { train, test } = splitByLabel(this.samples, 0.2);
    const truth = test.map((s) => s.label);
    const vectors = test.map(sampleVector);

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
    this.render();

    try {
      this.status.textContent = 'Learning… 0 %';
      const { MlpClassifier, pickBackend } = await import('./mlp');
      await pickBackend();
      const epochs = 40;
      t0 = performance.now();
      const mlp = await MlpClassifier.train(train, {
        epochs,
        onEpoch: (n) => (this.status.textContent = `Learning… ${Math.round((n / epochs) * 100)} %`),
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
      this.status.textContent = '';
    } catch (err) {
      // The quick method is ready anyway.
      console.error(err);
      this.status.textContent = '';
    }
    // The best one; on a tie, the quick match (simpler, and ready to use straight away).
    this.chosen = this.results.reduce(
      (best, r, i) =>
        r.evaluation.accuracy > (this.results[best]?.evaluation.accuracy ?? -1) ? i : best,
      0,
    );
    this.saved = false;
    this.busy = false;
    this.render();
  }

  private async save(): Promise<void> {
    const r = this.results[this.chosen];
    if (!r) return;
    const t = this.snapshot(r.model);
    await this.runtime.use(t);
    this.active = t;
    try {
      await saveTraining(t);
      this.saved = true;
      const first = this.classes[0];
      this.status.textContent = first
        ? `Done! Now hold “${first.label}” for half a second: ${ACTIONS[first.action]}.`
        : 'Done!';
    } catch {
      this.status.textContent = 'It works now, but this browser couldn’t keep it for next time.';
    }
    this.render();
  }
}
