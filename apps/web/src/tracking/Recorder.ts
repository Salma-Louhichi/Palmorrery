import {
  RECORDING_VERSION,
  recordFrame,
  type Gesture,
  type HandFrame,
  type RecordedFrame,
  type Recording,
} from '@palmorrery/gesture-engine';

/**
 * Guided recording of a real hand-tracking session, for the replay tests.
 *
 * Open the app with `?record`, start the camera and press "Record". The app asks for each
 * gesture in turn and saves what MediaPipe saw, with the time windows of each request as
 * labels. Put the downloaded file in packages/gesture-engine/test/recordings.
 */
export interface ScriptStep {
  gesture: Gesture;
  prompt: string;
  ms: number;
}

export const SCRIPT: readonly ScriptStep[] = [
  { gesture: 'none', prompt: 'Get ready: keep your hand out of view', ms: 2500 },
  { gesture: 'open', prompt: 'Open hand, palm to the camera', ms: 3500 },
  { gesture: 'fist', prompt: 'Make a fist', ms: 3500 },
  { gesture: 'point', prompt: 'Point with your index finger', ms: 3500 },
  { gesture: 'pinch', prompt: 'Pinch: thumb and index together', ms: 3500 },
  { gesture: 'peace', prompt: 'Peace sign: index and middle up', ms: 3500 },
  { gesture: 'open', prompt: 'Open hand, and slowly tilt it side to side', ms: 4000 },
  { gesture: 'fist', prompt: 'Fist again, moving it around', ms: 3500 },
  { gesture: 'none', prompt: 'Take your hand out of view', ms: 4000 },
];

export interface RecordingProgress {
  step: ScriptStep | null;
  index: number;
  /** Seconds left in this step. */
  remaining: number;
  done: boolean;
}

export class GuidedRecording {
  private readonly frames: RecordedFrame[] = [];
  readonly duration: number;

  constructor(
    private readonly start: number,
    private readonly script: readonly ScriptStep[] = SCRIPT,
  ) {
    this.duration = script.reduce((sum, s) => sum + s.ms, 0);
  }

  progress(now: number): RecordingProgress {
    let t = now - this.start;
    for (const [index, step] of this.script.entries()) {
      if (t < step.ms) return { step, index, remaining: (step.ms - t) / 1000, done: false };
      t -= step.ms;
    }
    return { step: null, index: this.script.length, remaining: 0, done: true };
  }

  /** Adds one video frame's hands (call for every frame, even with no hands). */
  add(hands: readonly HandFrame[], now: number): void {
    const t = now - this.start;
    if (t < 0 || t > this.duration) return;
    this.frames.push(recordFrame(hands, t));
  }

  get frameCount(): number {
    return this.frames.length;
  }

  toRecording(note: string, createdAt = new Date()): Recording {
    let from = 0;
    const labels = this.script.map((s) => {
      const label = { gesture: s.gesture, from, to: from + s.ms };
      from += s.ms;
      return label;
    });
    return {
      version: RECORDING_VERSION,
      createdAt: createdAt.toISOString(),
      note,
      labels,
      frames: [...this.frames],
    };
  }
}

/** The small panel that runs a guided recording and downloads the result. */
export class RecorderPanel {
  private readonly root = document.createElement('section');
  private readonly prompt = document.createElement('p');
  private readonly detail = document.createElement('p');
  private readonly button = document.createElement('button');
  private session: GuidedRecording | null = null;
  private pendingStart = false;
  private cameraOn = false;

  constructor() {
    this.root.className = 'recorder';
    this.root.setAttribute('aria-live', 'polite');
    const title = document.createElement('h2');
    title.textContent = 'Record a test session';
    this.prompt.className = 'recorder-prompt';
    this.detail.className = 'recorder-detail';
    this.button.type = 'button';
    this.button.addEventListener('click', () => {
      if (this.session) this.session = null;
      else this.pendingStart = true;
      this.render();
    });
    this.root.append(title, this.prompt, this.detail, this.button);
    document.body.append(this.root);
    this.render();
  }

  /** Call every frame with the hands MediaPipe saw (null when it did not run this frame). */
  update(now: number, cameraOn: boolean, hands: readonly HandFrame[] | null): void {
    this.cameraOn = cameraOn;
    if (this.pendingStart && cameraOn) {
      this.pendingStart = false;
      this.session = new GuidedRecording(now);
    }
    const session = this.session;
    if (!session) {
      this.render();
      return;
    }
    if (hands) session.add(hands, now);
    const p = session.progress(now);
    if (p.done) {
      this.download(session);
      this.session = null;
      this.render('Saved. Put the file in packages/gesture-engine/test/recordings.');
      return;
    }
    this.prompt.textContent = p.step?.prompt ?? '';
    // Showing what comes next shortens the person's reaction, so the labels fit better.
    const next = SCRIPT[p.index + 1];
    this.detail.textContent =
      next && p.remaining < 1.5
        ? `Next: ${next.prompt}`
        : `Step ${p.index + 1} of ${SCRIPT.length} · ${Math.ceil(p.remaining)} s · ${session.frameCount} frames`;
    this.button.textContent = 'Cancel';
  }

  private render(message?: string): void {
    if (this.session) return;
    this.prompt.textContent = this.cameraOn
      ? 'Follow the prompts for about 30 seconds. One hand, in good light.'
      : 'Start the camera first.';
    if (message) this.detail.textContent = message;
    else if (!this.detail.textContent) this.detail.textContent = '';
    this.button.textContent = this.pendingStart ? 'Waiting for the camera…' : 'Record';
    this.button.disabled = !this.cameraOn && !this.pendingStart;
  }

  private download(session: GuidedRecording): void {
    const note = `${navigator.userAgent.match(/(Chrome|Firefox|Safari)\/[\d.]+/)?.[0] ?? 'browser'}`;
    const blob = new Blob([JSON.stringify(session.toRecording(note))], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `session-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
}
