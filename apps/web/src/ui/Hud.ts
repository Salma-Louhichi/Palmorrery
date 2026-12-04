import type { Gesture } from '@palmorrery/gesture-engine';
import { BODIES } from '../scene/bodies';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

const numberFormat = new Intl.NumberFormat('en-US');
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** All DOM writes for the side panel, dock and cursor. Skips writes when nothing changed. */
export class Hud {
  readonly explodeInput = $<HTMLInputElement>('explode');
  readonly speedInput = $<HTMLInputElement>('speed');
  readonly playButton = $<HTMLButtonElement>('play');
  readonly prevButton = $<HTMLButtonElement>('prev');
  readonly nextButton = $<HTMLButtonElement>('next');

  private readonly gesture = $('gesture');
  private readonly opennessBar = $('openness-bar');
  private readonly opennessValue = $('openness-value');
  private readonly explodeBar = $('explode-bar');
  private readonly explodeValue = $('explode-value');
  private readonly info = $('info');
  private readonly perf = $('perf');
  private readonly date = $<HTMLTimeElement>('date');
  private readonly cursor = $('cursor');
  private readonly trackingStatus = $('tracking-status');

  private last: Record<string, string> = {};

  private set(key: string, value: string, apply: () => void): void {
    if (this.last[key] === value) return;
    this.last[key] = value;
    apply();
  }

  setGesture(g: Gesture): void {
    this.set('gesture', g, () => (this.gesture.textContent = g));
  }

  setOpenness(v: number): void {
    const pct = `${Math.round(v * 100)}%`;
    this.set('openness', pct, () => {
      this.opennessBar.style.width = pct;
      this.opennessValue.textContent = pct;
    });
  }

  /** @param fromUser true when the slider itself caused the change (don't fight the user's drag). */
  setExplode(v: number, fromUser = false): void {
    const pct = `${Math.round(v * 100)}%`;
    this.set('explode', pct, () => {
      this.explodeBar.style.width = pct;
      this.explodeValue.textContent = pct;
    });
    if (!fromUser && document.activeElement !== this.explodeInput) {
      this.explodeInput.value = v.toFixed(2);
    }
  }

  setPlaying(playing: boolean): void {
    this.set('playing', String(playing), () => {
      this.playButton.textContent = playing ? 'Pause' : 'Play';
      this.playButton.setAttribute('aria-pressed', String(playing));
    });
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
        : `${fps.toFixed(0)} fps · tracking ${inferenceMs.toFixed(1)} ms (${delegate})`;
    this.set('perf', text, () => (this.perf.textContent = text));
  }

  setTrackingStatus(text: string): void {
    this.set('status', text, () => (this.trackingStatus.textContent = text));
  }

  setCursor(visible: boolean, x: number, y: number, pinching: boolean): void {
    this.cursor.hidden = !visible;
    if (!visible) return;
    this.cursor.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    this.cursor.classList.toggle('pinching', pinching);
  }

  showBody(id: string | null): void {
    const body = BODIES.find((b) => b.id === id);
    this.info.replaceChildren();
    if (!body) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'Point at a planet, or click one, to learn about it.';
      this.info.append(p);
      return;
    }
    const h = document.createElement('h3');
    h.textContent = body.name;
    const p = document.createElement('p');
    p.textContent = body.facts.summary;
    const dl = document.createElement('dl');
    dl.className = 'stats';
    const rows: Array<[string, string]> = [
      ['Diameter', `${numberFormat.format(body.facts.diameterKm)} km`],
      ['From the Sun', body.facts.distance],
      ['Year', body.facts.year],
      ['Day', body.facts.day],
    ];
    for (const [k, v] of rows) {
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      dl.append(dt, dd);
    }
    this.info.append(h, p, dl);
  }
}
