import type { Gesture } from '@palmorrery/gesture-engine';
import type { CursorMode } from '../controller/GestureController';
import type { Model, Part } from '../scene/models/types';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const GESTURE_NAMES: Record<Gesture, string> = {
  none: 'None',
  open: 'Open',
  fist: 'Fist',
  point: 'Point',
  pinch: 'Pinch',
  peace: 'Peace',
};

/** All DOM writes for the panel, dock and cursor. Skips writes when nothing changed. */
export class Hud {
  readonly explodeInput = $<HTMLInputElement>('explode');
  readonly speedInput = $<HTMLInputElement>('speed');
  readonly playButton = $<HTMLButtonElement>('play');
  readonly prevButton = $<HTMLButtonElement>('prev');
  readonly nextButton = $<HTMLButtonElement>('next');
  readonly tourButton = $<HTMLButtonElement>('tour');
  readonly soundButton = $<HTMLButtonElement>('sound');

  private readonly title = $('title');
  private readonly subtitle = $('subtitle');
  private readonly timeControls = $('time-controls');
  private readonly gesture = $('gesture');
  private readonly opennessBar = $('openness-bar');
  private readonly opennessValue = $('openness-value');
  private readonly explodeBar = $('explode-bar');
  private readonly explodeValue = $('explode-value');
  private readonly info = $('info');
  private readonly perf = $('perf');
  private readonly date = $<HTMLTimeElement>('date');
  private readonly cursor = $('cursor');
  private readonly tourText = $('tour-text');

  private last: Record<string, string> = {};

  private set(key: string, value: string, apply: () => void): void {
    if (this.last[key] === value) return;
    this.last[key] = value;
    apply();
  }

  setModel(model: Model): void {
    // Last word in the accent colour: "Solar System" → "Solar <System>".
    const words = model.title.split(' ');
    const accent = words.pop() ?? '';
    const span = document.createElement('span');
    span.className = 'accent';
    span.textContent = accent;
    this.title.replaceChildren(words.length ? `${words.join(' ')} ` : '', span);
    this.subtitle.textContent = model.subtitle;
    this.timeControls.hidden = !model.usesTime;
    document.title = `${model.title} · Palmorrery`;
  }

  setGesture(g: Gesture): void {
    this.set('gesture', g, () => (this.gesture.textContent = GESTURE_NAMES[g]));
  }

  setOpenness(v: number): void {
    const pct = `${Math.round(v * 100)}%`;
    this.set('openness', pct, () => {
      this.opennessBar.style.width = pct;
      this.opennessValue.textContent = pct;
    });
  }

  setExplode(v: number): void {
    const pct = `${Math.round(v * 100)}%`;
    this.set('explode', pct, () => {
      this.explodeBar.style.width = pct;
      this.explodeValue.textContent = pct;
    });
    if (document.activeElement !== this.explodeInput) this.explodeInput.value = v.toFixed(2);
  }

  setPlaying(playing: boolean): void {
    this.set('playing', String(playing), () => {
      this.playButton.textContent = playing ? 'Pause' : 'Play';
      this.playButton.setAttribute('aria-pressed', String(playing));
    });
  }

  setSound(on: boolean): void {
    this.soundButton.textContent = on ? 'Sound on' : 'Sound off';
    this.soundButton.setAttribute('aria-pressed', String(on));
  }

  setTour(active: boolean, step: number, total: number): void {
    this.tourButton.classList.toggle('active', active);
    this.tourText.textContent = active ? `Stop tour · ${step + 1}/${total}` : 'Guided tour (T)';
  }

  setDate(date: Date): void {
    const text = dateFormat.format(date);
    this.set('date', text, () => {
      this.date.textContent = text;
      this.date.dateTime = date.toISOString().slice(0, 10);
    });
  }

  setPerf(fps: number, inferenceMs: number | null, delegate: string | null): void {
    const text =
      inferenceMs === null
        ? `${fps.toFixed(0)} fps`
        : `${fps.toFixed(0)} fps · hand tracking ${inferenceMs.toFixed(1)} ms (${delegate})`;
    this.set('perf', text, () => (this.perf.textContent = text));
  }

  setCursor(mode: CursorMode, x: number, y: number): void {
    this.cursor.hidden = mode === 'hidden';
    if (mode === 'hidden') return;
    this.cursor.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    this.cursor.classList.toggle('pinch', mode === 'pinch');
  }

  showPart(part: Part | null, cameraOn: boolean): void {
    this.info.replaceChildren();
    if (!part) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = cameraOn
        ? 'Point at a part to learn about it. Pinch it to pull it out.'
        : 'Click a part to learn about it and pull it out.';
      this.info.append(p);
      return;
    }
    const h = document.createElement('h3');
    h.textContent = part.name;
    const p = document.createElement('p');
    p.textContent = part.info.summary;
    this.info.append(h, p);
    if (part.info.stats?.length) {
      const dl = document.createElement('dl');
      dl.className = 'stats';
      for (const [k, v] of part.info.stats) {
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        dl.append(dt, dd);
      }
      this.info.append(dl);
    }
  }
}
