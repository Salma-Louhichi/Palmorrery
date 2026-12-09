import {
  evaluate,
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
      const name =
        this.capture.label === NONE ? 'anything but your gestures' : `“${this.capture.label}”`;
      this.status.textContent =
        phase === 'ready'
          ? `Get ready to show ${name}… ${Math.ceil(remainingMs / 1000)}`
          : phase === 'recording'
            ? `Recording ${name}: ${this.capture.samples.length} frames · ${Math.ceil(remainingMs / 1000)} s`
            : '';
      if (phase === 'done') {
        const { label, samples } = this.capture;
        this.samples = [...this.samples.filter((s) => s.label !== label), ...samples];
        this.capture = null;
        this.results = [];
        this.render();
        this.status.textContent = samples.length
          ? `Recorded ${samples.length} frames of ${label === NONE ? '“no gesture”' : `“${label}”`}.`
          : 'No hand was seen. Check the light and try again.';
      }
      return;
    }
    const p = this.runtime.last;
    this.preview.textContent =
      this.runtime.active && p
        ? `Seeing: ${p.label === NONE ? 'no gesture' : p.label} (${pct(p.confidence)})`
        : '';
  }

  private count(label: string): number {
    return this.samples.filter((s) => s.label === label).length;
  }

  private record(label: string): void {
    if (!this.hasCamera()) {
      this.status.textContent = 'Start the camera first: close this panel and press Start camera.';
      return;
    }
    this.capture = new Capture(label, performance.now());
  }

  private render(): void {
    const rows = this.classes.map((c, i) => {
      const name = el('input', {
        type: 'text',
        value: c.label,
        ariaLabel: 'Gesture name',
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
      action.addEventListener('change', () => (c.action = action.value as GestureClass['action']));
      const rec = el('button', { type: 'button', className: 'text-btn' }, 'Record 3 s');
      rec.addEventListener('click', () => this.record(c.label));
      const del = el(
        'button',
        { type: 'button', className: 'icon-btn', ariaLabel: `Delete ${c.label}` },
        '×',
      );
      del.addEventListener('click', () => {
        this.classes.splice(i, 1);
        this.samples = this.samples.filter((s) => s.label !== c.label);
        this.results = [];
        this.render();
      });
      return el('li', {}, name, action, rec, el('small', {}, `${this.count(c.label)} frames`), del);
    });

    const add = el('button', { type: 'button', className: 'text-btn' }, '+ Add a gesture');
    add.addEventListener('click', () => {
      let n = this.classes.length + 1;
      while (this.classes.some((c) => c.label === `gesture ${n}`)) n++;
      this.classes.push({ label: `gesture ${n}`, action: 'next-model' });
      this.render();
    });

    const noneRec = el('button', { type: 'button', className: 'text-btn' }, 'Record 3 s');
    noneRec.addEventListener('click', () => this.record(NONE));

    const ready =
      this.classes.length >= 1 &&
      this.classes.every((c) => this.count(c.label) >= 20) &&
      this.count(NONE) >= 20;
    const train = el(
      'button',
      { type: 'button', className: 'primary', disabled: !ready || this.busy },
      'Train',
    );
    train.addEventListener('click', () => void this.train());

    const closeBtn = el(
      'button',
      { type: 'button', className: 'icon-btn', ariaLabel: 'Close' },
      '×',
    );
    closeBtn.addEventListener('click', () => this.close());

    this.root.replaceChildren(
      el('header', {}, el('h2', {}, 'Teach a gesture'), closeBtn),
      el(
        'p',
        { className: 'muted' },
        'Name a gesture, choose what it does, and show it to the camera for 3 seconds, moving your hand a little. Then record your hand doing other things, so the app learns what isn’t a gesture.',
      ),
      el('ol', { className: 'trainer-classes' }, ...rows),
      add,
      el(
        'p',
        { className: 'trainer-none' },
        el('span', {}, 'No gesture'),
        noneRec,
        el('small', {}, `${this.count(NONE)} frames`),
      ),
      el('div', { className: 'trainer-actions' }, train, this.status),
      this.renderResults(),
      this.preview,
      this.renderFiles(),
    );
  }

  private renderResults(): HTMLElement {
    if (!this.results.length) return el('div');
    const table = el(
      'table',
      { className: 'trainer-results' },
      el(
        'thead',
        {},
        el(
          'tr',
          {},
          ...['', 'Model', 'Held-out accuracy', 'Training', 'Per frame'].map((h) =>
            el('th', {}, h),
          ),
        ),
      ),
      el(
        'tbody',
        {},
        ...this.results.map((r, i) => {
          const radio = el('input', {
            type: 'radio',
            name: 'model',
            checked: i === this.chosen,
            ariaLabel: `Use ${r.name}`,
          });
          radio.addEventListener('change', () => {
            this.chosen = i;
            this.render();
          });
          return el(
            'tr',
            {},
            el('td', {}, radio),
            el('td', {}, r.name),
            el('td', {}, pct(r.evaluation.accuracy)),
            el(
              'td',
              {},
              r.trainMs < 1000
                ? `${r.trainMs.toFixed(0)} ms`
                : `${(r.trainMs / 1000).toFixed(1)} s`,
            ),
            el('td', {}, `${r.predictMs.toFixed(2)} ms`),
          );
        }),
      ),
    );
    const e = this.results[this.chosen]?.evaluation;
    const matrix = e
      ? el(
          'table',
          { className: 'confusion' },
          el('caption', {}, 'Rows: what you showed · columns: what it saw'),
          el('tr', {}, el('th', {}), ...e.labels.map((l) => el('th', {}, l))),
          ...e.confusion.map((row, r) =>
            el(
              'tr',
              {},
              el('th', {}, e.labels[r] ?? ''),
              ...row.map((n, c) =>
                el('td', { className: r === c ? 'hit' : n ? 'miss' : '' }, String(n)),
              ),
            ),
          ),
        )
      : el('div');
    const use = el('button', { type: 'button', className: 'primary' }, 'Use and save');
    use.addEventListener('click', () => void this.save());
    return el('div', { className: 'trainer-report' }, table, matrix, use);
  }

  private renderFiles(): HTMLElement {
    const exp = el('button', { type: 'button', className: 'text-btn' }, 'Export');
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
        this.status.textContent = `Imported ${t.classes.length} gestures.`;
      } catch (err) {
        this.status.textContent =
          err instanceof Error ? err.message : 'Could not import that file.';
      }
    });
    const imp = el('button', { type: 'button', className: 'text-btn' }, 'Import');
    imp.addEventListener('click', () => file.click());
    const forget = el('button', { type: 'button', className: 'text-btn' }, 'Forget all');
    forget.addEventListener('click', async () => {
      this.classes = [];
      this.samples = [];
      this.results = [];
      await clearTraining();
      await this.runtime.use(null);
      this.render();
    });
    return el('p', { className: 'trainer-files' }, exp, imp, forget, file);
  }

  private snapshot(model: KnnModel | MlpModel | null = null): SavedTraining {
    return { version: 1, classes: this.classes, samples: this.samples, model };
  }

  /** Trains both models on 80 % of each gesture's frames and tests them on the rest. */
  private async train(): Promise<void> {
    this.busy = true;
    this.results = [];
    this.render();
    const { train, test } = splitByLabel(this.samples, 0.2);
    const truth = test.map((s) => s.label);
    const vectors = test.map(sampleVector);

    let t0 = performance.now();
    const knn = KnnClassifier.train(train);
    const knnTrain = performance.now() - t0;
    t0 = performance.now();
    const knnPred = vectors.map((v) => knn.predictVector(v).label);
    this.results.push({
      name: 'k-nearest neighbours',
      evaluation: evaluate(truth, knnPred),
      trainMs: knnTrain,
      predictMs: (performance.now() - t0) / Math.max(1, vectors.length),
      model: knn.toJSON(),
    });
    this.render();

    try {
      this.status.textContent = 'Loading TensorFlow.js…';
      const { MlpClassifier, pickBackend } = await import('./mlp');
      const backend = await pickBackend();
      const epochs = 40;
      t0 = performance.now();
      const mlp = await MlpClassifier.train(train, {
        epochs,
        onEpoch: (n, loss) =>
          (this.status.textContent = `Training the neural network (${backend}): epoch ${n} of ${epochs}, loss ${loss.toFixed(3)}`),
      });
      const mlpTrain = performance.now() - t0;
      t0 = performance.now();
      const mlpPred = vectors.map((v) => mlp.predictVector(v).label);
      this.results.push({
        name: `Neural network (${backend})`,
        evaluation: evaluate(truth, mlpPred),
        trainMs: mlpTrain,
        predictMs: (performance.now() - t0) / Math.max(1, vectors.length),
        model: mlp.toJSON(),
      });
      mlp.dispose();
      this.status.textContent = `Tested on ${test.length} frames the models never saw.`;
    } catch (err) {
      console.error(err);
      this.status.textContent = 'The neural network could not be trained here; k-NN is ready.';
    }
    this.chosen = this.results.reduce(
      (best, r, i) =>
        r.evaluation.accuracy > (this.results[best]?.evaluation.accuracy ?? -1) ? i : best,
      0,
    );
    this.busy = false;
    this.render();
  }

  private async save(): Promise<void> {
    const r = this.results[this.chosen];
    if (!r) return;
    const t = this.snapshot(r.model);
    await this.runtime.use(t);
    try {
      await saveTraining(t);
      this.status.textContent = `Saved. Your gestures now work (${r.name}).`;
    } catch {
      this.status.textContent = 'Working now, but this browser would not save them for next time.';
    }
  }
}
