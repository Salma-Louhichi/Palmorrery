import { t } from '../i18n';
import { CAPTION_LANGUAGES, type CaptionLang } from '../i18n/locale';
import { versesFor } from './verses';

const API = 'https://api.alquran.cloud/v1/ayah';
const RECITER = 'ar.alafasy';
const ARABIC_TEXT = 'quran-uthmani';

export interface Verse {
  /** `surah:ayah`. */
  ref: string;
  arabic: string;
  translation: string | null;
  translationDir: 'ltr' | 'rtl';
  surahArabic: string;
  surahEnglish: string;
  audio: string;
}

export type FetchJson = (url: string) => Promise<unknown>;

/** The parts of HTMLAudioElement the player uses, so it can be tested without a browser. */
export interface AudioLike {
  src: string;
  play(): Promise<void>;
  pause(): void;
  onended: ((ev: Event) => unknown) | null;
}

export interface RecitationEvents {
  onVerse(verse: Verse | null): void;
  onPlaying(playing: boolean): void;
  onError(message: string): void;
}

interface Edition {
  text: string;
  audio?: string;
  edition: { identifier: string };
  surah: { name: string; englishName: string };
}

const defaultFetchJson: FetchJson = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

/** Arabic text, recitation audio and (optionally) a translation for one verse. */
export async function fetchVerse(
  ref: string,
  lang: CaptionLang,
  fetchJson: FetchJson = defaultFetchJson,
): Promise<Verse> {
  const { edition, dir } = CAPTION_LANGUAGES[lang];
  const editions = [ARABIC_TEXT, RECITER, ...(edition ? [edition] : [])].join(',');
  const json = (await fetchJson(`${API}/${ref}/editions/${editions}`)) as { data?: Edition[] };
  const byId = new Map((json.data ?? []).map((e) => [e.edition.identifier, e]));
  const arabic = byId.get(ARABIC_TEXT);
  const audio = byId.get(RECITER)?.audio;
  if (!arabic || !audio) throw new Error(`Incomplete verse ${ref}`);
  return {
    ref,
    arabic: arabic.text,
    translation: edition ? (byId.get(edition)?.text ?? null) : null,
    translationDir: dir,
    surahArabic: arabic.surah.name,
    surahEnglish: arabic.surah.englishName,
    audio,
  };
}

/**
 * Recites the verses chosen for the current model, one after another, then starts again.
 * Changing the model moves to that model's verses. Everything is fetched on demand.
 */
export class Recitation {
  enabled = false;
  private modelId = '';
  private index = 0;
  /** Bumped to cancel async work that belongs to an earlier verse or model. */
  private token = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly cache = new Map<string, Promise<Verse>>();
  private current: Verse | null = null;

  constructor(
    private readonly audio: AudioLike,
    private readonly events: RecitationEvents,
    private lang: CaptionLang = 'en',
    private readonly fetchJson: FetchJson = defaultFetchJson,
    private readonly gapMs = 1200,
  ) {}

  get verse(): Verse | null {
    return this.current;
  }

  toggle(): Promise<boolean> {
    return this.setEnabled(!this.enabled);
  }

  async setEnabled(on: boolean): Promise<boolean> {
    if (on === this.enabled) return on;
    this.enabled = on;
    if (on) {
      this.index = 0;
      await this.playCurrent();
    } else {
      this.halt();
      this.events.onPlaying(false);
    }
    return this.enabled;
  }

  setModel(id: string): void {
    if (id === this.modelId) return;
    this.modelId = id;
    this.index = 0;
    if (this.enabled) void this.playCurrent();
  }

  /** Changes the caption language; the verse being recited gets its new translation at once. */
  setLang(lang: CaptionLang): void {
    if (lang === this.lang) return;
    this.lang = lang;
    const ref = this.current?.ref;
    if (!ref) return;
    const token = this.token;
    this.load(ref)
      .then((verse) => {
        if (token !== this.token) return;
        this.current = verse;
        this.events.onVerse(verse);
      })
      .catch(() => undefined);
  }

  private load(ref: string): Promise<Verse> {
    const key = `${ref}|${this.lang}`;
    let p = this.cache.get(key);
    if (!p) {
      p = fetchVerse(ref, this.lang, this.fetchJson);
      p.catch(() => this.cache.delete(key));
      this.cache.set(key, p);
    }
    return p;
  }

  private halt(): void {
    this.token++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.audio.onended = null;
    this.audio.pause();
    this.current = null;
    this.events.onVerse(null);
  }

  private async playCurrent(): Promise<void> {
    this.halt();
    const token = this.token;
    const refs = versesFor(this.modelId);
    const ref = refs[this.index % Math.max(refs.length, 1)];
    if (!ref) return;
    try {
      const verse = await this.load(ref);
      if (token !== this.token || !this.enabled) return;
      this.current = verse;
      this.events.onVerse(verse);
      this.audio.onended = () => {
        if (token !== this.token) return;
        this.index++;
        // A longer pause before the list starts again.
        const gap = this.index % refs.length === 0 ? this.gapMs * 4 : this.gapMs;
        this.timer = setTimeout(() => void this.playCurrent(), gap);
      };
      this.audio.src = verse.audio;
      await this.audio.play();
      if (token !== this.token) return;
      this.events.onPlaying(true);
      const next = refs[(this.index + 1) % refs.length];
      if (next) this.load(next).catch(() => undefined);
    } catch {
      if (token !== this.token) return;
      this.enabled = false;
      this.halt();
      this.events.onPlaying(false);
      this.events.onError(t('The recitation could not be loaded. Check your connection.'));
    }
  }
}
