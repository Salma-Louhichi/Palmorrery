import type { Gesture } from '@palmorrery/gesture-engine';
import type { Verse } from '../audio/Recitation';
import type { CursorMode } from '../controller/GestureController';
import { languageTag, t, type Message } from '../i18n';
import { CAPTION_LANGUAGES, type CaptionLang } from '../i18n/locale';
import type { Model, ModelEntry, Part } from '../scene/models/types';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing #${id}`);
  return el as T;
};

const GESTURE_NAMES: Record<Gesture, Message> = {
  none: 'None',
  open: 'Open',
  fist: 'Fist',
  point: 'Point',
  pinch: 'Pinch',
  peace: 'Peace',
};

/** "▶▶ 2.4 years/s" or "◀◀ 12 days/s" for a time speed in days per second. */
export function formatRate(daysPerSecond: number): string {
  const arrow = daysPerSecond < 0 ? '◀◀' : '▶▶';
  const d = Math.abs(daysPerSecond);
  const [value, unit]: [number, Message] =
    d >= 365.25
      ? [d / 365.25, '{n} years/s']
      : d >= 30.44
        ? [d / 30.44, '{n} months/s']
        : [d, '{n} days/s'];
  const digits = value < 10 ? 1 : 0;
  const n = value.toLocaleString(languageTag(), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  });
  return `${arrow} ${t(unit, { n })}`;
}

/** Short names for the model tabs. */
const TAB_NAMES: Record<string, Message> = {
  'solar-system': 'Solar System',
  'milky-way': 'Milky Way',
  earth: 'Earth',
  sun: 'Sun',
};

/** All DOM writes for the masthead, readout, docks and cursor. Skips writes when nothing changed. */
export class Hud {
  readonly explodeInput = $<HTMLInputElement>('explode');
  readonly speedInput = $<HTMLInputElement>('speed');
  readonly playButton = $<HTMLButtonElement>('play');
  readonly tourButton = $<HTMLButtonElement>('tour');
  readonly soundButton = $<HTMLButtonElement>('sound');
  readonly ccButton = $<HTMLButtonElement>('cc');
  readonly ccLang = $<HTMLSelectElement>('cc-lang');
  readonly zoomIn = $<HTMLButtonElement>('zoom-in');
  readonly zoomOut = $<HTMLButtonElement>('zoom-out');
  readonly resetView = $<HTMLButtonElement>('reset-view');
  readonly dateInput = $<HTMLInputElement>('date');
  readonly nowButton = $<HTMLButtonElement>('now');
  readonly eventsSelect = $<HTMLSelectElement>('events');

  private readonly title = $('title');
  private readonly subtitle = $('subtitle');
  private readonly modelIndex = $('model-index');
  private readonly modelTotal = $('model-total');
  private readonly tabs = $('model-tabs');
  private readonly timeControls = $('time-controls');
  private readonly gesture = $('gesture');
  private readonly opennessDial = $('openness-dial');
  private readonly opennessValue = $('openness-value');
  private readonly explodeDial = $('explode-dial');
  private readonly explodeValue = $('explode-value');
  private readonly info = $('info');
  private readonly perf = $('perf');
  private readonly eventCaption = $('event-caption');
  private readonly panel = $('panel');
  private readonly sheetToggle = $<HTMLButtonElement>('sheet-toggle');
  private readonly sheetTitle = $('sheet-title');
  /** Phones and tablets: say "tap", and make room for fingers. */
  private readonly touch = matchMedia('(pointer: coarse)').matches;
  private readonly scrub = $('scrub');
  private readonly cursor = $('cursor');
  private readonly tourText = $('tour-text');
  private readonly soundState = $('sound-state');
  private readonly captions = $('captions');
  private readonly captionAr = $('caption-ar');
  private readonly captionTr = $('caption-tr');
  private readonly captionRef = $('caption-ref');
  private readonly notice = $('notice');
  private readonly noticeText = $('notice-text');

  private last: Record<string, string> = {};
  private captionsOn = false;
  private verse: Verse | null = null;
  private captionLang: CaptionLang = 'en';

  constructor() {
    for (const [code, { label }] of Object.entries(CAPTION_LANGUAGES)) {
      const option = document.createElement('option');
      option.value = code;
      option.textContent = label;
      this.ccLang.append(option);
    }
    $('notice-close').addEventListener('click', () => (this.notice.hidden = true));
    this.sheetToggle.addEventListener('click', () =>
      this.setSheetOpen(!this.panel.classList.contains('open')),
    );
  }

  private set(key: string, value: string, apply: () => void): void {
    if (this.last[key] === value) return;
    this.last[key] = value;
    apply();
  }

  /** Builds the model tabs; `onPick` gets the model index. */
  setModels(
    models: readonly Pick<ModelEntry, 'id' | 'title'>[],
    onPick: (index: number) => void,
  ): void {
    this.modelTotal.textContent = String(models.length).padStart(2, '0');
    this.tabs.replaceChildren(
      ...models.map((model, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        const key = document.createElement('kbd');
        key.textContent = String(i + 1);
        b.append(key, t(TAB_NAMES[model.id] ?? model.title));
        b.addEventListener('click', () => onPick(i));
        return b;
      }),
    );
  }

  setModel(model: Model, index: number): void {
    // Last word in italics: "Solar System" → "Solar <em>System</em>".
    const words = model.title.split(' ');
    const last = words.pop() ?? '';
    const em = document.createElement('em');
    em.textContent = last;
    this.title.replaceChildren(words.length ? `${words.join(' ')} ` : '', em);
    this.subtitle.textContent = model.subtitle;
    this.modelIndex.textContent = String(index + 1).padStart(2, '0');
    this.tabs.querySelectorAll('button').forEach((b, i) => {
      b.setAttribute('aria-current', String(i === index));
    });
    this.timeControls.hidden = !model.usesTime;
    document.title = `${model.title} · Palmorrery`;
  }

  setGesture(g: Gesture): void {
    this.set('gesture', g, () => (this.gesture.textContent = t(GESTURE_NAMES[g])));
  }

  private dial(key: string, el: HTMLElement, label: HTMLElement, v: number): void {
    const pct = Math.round(v * 100);
    this.set(key, String(pct), () => {
      el.style.setProperty('--v', String(pct / 100));
      label.textContent = String(pct);
    });
  }

  setOpenness(v: number): void {
    this.dial('openness', this.opennessDial, this.opennessValue, v);
  }

  setExplode(v: number): void {
    this.dial('explode', this.explodeDial, this.explodeValue, v);
    if (document.activeElement !== this.explodeInput) this.explodeInput.value = v.toFixed(2);
  }

  setPlaying(playing: boolean): void {
    this.set('playing', String(playing), () => {
      this.playButton.textContent = playing ? t('Pause') : t('Play');
      this.playButton.setAttribute('aria-pressed', String(playing));
    });
  }

  /** Recitation button: off, loading (on but nothing playing yet) or on. */
  setRecitation(on: boolean, playing: boolean): void {
    this.soundButton.setAttribute('aria-pressed', String(on));
    this.soundButton.classList.toggle('loading', on && !playing);
    this.soundState.textContent = on ? (playing ? t('On') : t('Loading…')) : t('Off');
  }

  setCaptionsOn(on: boolean): void {
    this.captionsOn = on;
    this.ccButton.setAttribute('aria-pressed', String(on));
    this.renderCaptions();
  }

  setCaptionLang(lang: CaptionLang): void {
    this.captionLang = lang;
    this.ccLang.value = lang;
  }

  setVerse(verse: Verse | null): void {
    this.verse = verse;
    this.renderCaptions();
  }

  private renderCaptions(): void {
    const v = this.verse;
    this.captions.hidden = !this.captionsOn || !v;
    if (!v) return;
    this.captionAr.textContent = v.arabic;
    this.captionTr.textContent = v.translation ?? '';
    this.captionTr.dir = v.translationDir;
    this.captionTr.lang = this.captionLang;
    const surah = this.captionLang === 'ar' ? v.surahArabic : v.surahEnglish;
    this.captionRef.textContent = `${surah} · ${v.ref}`;
  }

  showNotice(text: string): void {
    this.noticeText.textContent = text;
    this.notice.hidden = false;
    setTimeout(() => (this.notice.hidden = true), 9000);
  }

  setTour(active: boolean, step: number, total: number): void {
    this.tourButton.classList.toggle('active', active);
    this.tourText.textContent = active
      ? t('Stop tour · {step} of {total}', { step: step + 1, total })
      : t('Guided tour');
  }

  /** Shows the date (UT) in the date field, unless the visitor is typing in it. */
  setDate(date: Date): void {
    if (Number.isNaN(date.getTime())) return;
    const value = date.toISOString().slice(0, 10);
    if (document.activeElement === this.dateInput) return;
    this.set('date', value, () => (this.dateInput.value = value));
  }

  /** Fills the events menu; `onPick` gets the chosen event's index. */
  setEvents(labels: readonly string[], onPick: (index: number) => void): void {
    const first = this.eventsSelect.options[0];
    this.eventsSelect.replaceChildren(
      ...(first ? [first] : []),
      ...labels.map((label, i) => {
        const option = document.createElement('option');
        option.value = String(i);
        option.textContent = label;
        return option;
      }),
    );
    this.eventsSelect.addEventListener('change', () => {
      const i = this.eventsSelect.value;
      this.eventsSelect.value = '';
      if (i !== '') onPick(Number(i));
    });
  }

  /** What is happening on the current date (an eclipse, a landing), or null. */
  setEventCaption(text: string | null): void {
    this.set('event', text ?? '', () => {
      this.eventCaption.hidden = text === null;
      this.eventCaption.textContent = text ?? '';
    });
  }

  /** Shows how fast a fist twist is moving time, or hides it with null. */
  setScrub(daysPerSecond: number | null): void {
    const text = daysPerSecond === null ? '' : formatRate(daysPerSecond);
    this.set('scrub', text, () => {
      this.scrub.hidden = daysPerSecond === null;
      this.scrub.textContent = text;
    });
  }

  setPerf(text: string): void {
    this.set('perf', text, () => (this.perf.textContent = text));
  }

  setCursor(mode: CursorMode, x: number, y: number): void {
    this.cursor.hidden = mode === 'hidden';
    if (mode === 'hidden') return;
    this.cursor.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    this.cursor.classList.toggle('pinch', mode === 'pinch');
  }

  /**
   * Opens or closes the readout. Only phones show it as a sheet (see style.css); on larger
   * screens the panel is always open and this changes nothing you can see.
   */
  setSheetOpen(open: boolean): void {
    this.panel.classList.toggle('open', open);
    this.sheetToggle.setAttribute('aria-expanded', String(open));
  }

  showPart(part: Part | null, cameraOn: boolean): void {
    this.info.replaceChildren();
    // On phones the sheet stays as it is: closed, it just names the part; open it to read more.
    this.sheetTitle.textContent = part ? part.name : t('About this model');
    if (!part) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = cameraOn
        ? t('Point at a part to learn about it. Pinch it to pull it out.')
        : this.touch
          ? t(
              'Tap a part to learn about it and pull it out. Drag to move, pinch to zoom, two fingers to turn.',
            )
          : t('Click a part to learn about it and pull it out.');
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
