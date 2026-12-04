import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchVerse, Recitation, type AudioLike } from '../src/audio/Recitation';
import { VERSES } from '../src/audio/verses';

/** Fake alquran.cloud: answers any `/ayah/{ref}/editions/{list}` request. */
function fakeApi() {
  const calls: string[] = [];
  const fetchJson = vi.fn(async (url: string) => {
    calls.push(url);
    const [, ref = '', list = ''] = /ayah\/([^/]+)\/editions\/(.+)$/.exec(url) ?? [];
    return {
      data: list.split(',').map((id) => ({
        text: `${id} ${ref}`,
        ...(id === 'ar.alafasy' ? { audio: `https://audio/${ref}.mp3` } : {}),
        edition: { identifier: id },
        surah: { name: 'سورة', englishName: 'Surah' },
      })),
    };
  });
  return { fetchJson, calls };
}

function fakeAudio() {
  const play = vi.fn(async () => undefined);
  const pause = vi.fn();
  const audio: AudioLike = { src: '', onended: null, play, pause };
  return Object.assign(audio, { play, pause });
}

describe('verses', () => {
  it('has well-formed references for all four models', () => {
    expect(Object.keys(VERSES).sort()).toEqual(['earth', 'milky-way', 'solar-system', 'sun']);
    for (const refs of Object.values(VERSES)) {
      expect(refs.length).toBeGreaterThan(0);
      for (const ref of refs) expect(ref).toMatch(/^\d{1,3}:\d{1,3}$/);
    }
  });
});

describe('fetchVerse', () => {
  it('asks for the Arabic text, the recitation and the translation', async () => {
    const { fetchJson, calls } = fakeApi();
    const v = await fetchVerse('21:33', 'fr', fetchJson);
    expect(calls[0]).toContain('/21:33/editions/quran-uthmani,ar.alafasy,fr.hamidullah');
    expect(v).toMatchObject({
      ref: '21:33',
      arabic: 'quran-uthmani 21:33',
      translation: 'fr.hamidullah 21:33',
      translationDir: 'ltr',
      audio: 'https://audio/21:33.mp3',
    });
  });

  it('asks for no translation in Arabic', async () => {
    const { fetchJson, calls } = fakeApi();
    const v = await fetchVerse('91:1', 'ar', fetchJson);
    expect(calls[0]).toMatch(/editions\/quran-uthmani,ar\.alafasy$/);
    expect(v.translation).toBeNull();
  });

  it('rejects incomplete answers', async () => {
    await expect(fetchVerse('1:1', 'en', async () => ({ data: [] }))).rejects.toThrow();
  });
});

describe('Recitation', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => vi.useRealTimers());

  it('recites the model verses in order and loops', async () => {
    const { fetchJson } = fakeApi();
    const audio = fakeAudio();
    const onVerse = vi.fn();
    const r = new Recitation(
      audio,
      { onVerse, onPlaying: vi.fn(), onError: vi.fn() },
      'en',
      fetchJson,
      100,
    );
    r.setModel('sun');
    await r.setEnabled(true);
    expect(audio.src).toBe('https://audio/91:1.mp3');
    expect(r.verse?.translation).toBe('en.sahih 91:1');

    const refs = VERSES.sun ?? [];
    for (let i = 1; i <= refs.length; i++) {
      audio.onended?.(new Event('ended'));
      await vi.runAllTimersAsync();
      expect(audio.src).toBe(`https://audio/${refs[i % refs.length]}.mp3`);
    }
    expect(audio.play).toHaveBeenCalledTimes(refs.length + 1);
  });

  it('switches to the new model verses and stops cleanly', async () => {
    const { fetchJson } = fakeApi();
    const audio = fakeAudio();
    const onPlaying = vi.fn();
    const onVerse = vi.fn();
    const r = new Recitation(audio, { onVerse, onPlaying, onError: vi.fn() }, 'en', fetchJson);
    r.setModel('sun');
    await r.setEnabled(true);
    r.setModel('earth');
    await vi.runAllTimersAsync();
    expect(audio.src).toBe('https://audio/78:6.mp3');

    await r.toggle();
    expect(r.enabled).toBe(false);
    expect(audio.pause).toHaveBeenCalled();
    expect(onVerse).toHaveBeenLastCalledWith(null);
    expect(onPlaying).toHaveBeenLastCalledWith(false);
  });

  it('updates the translation when the language changes', async () => {
    const { fetchJson } = fakeApi();
    const onVerse = vi.fn();
    const r = new Recitation(
      fakeAudio(),
      { onVerse, onPlaying: vi.fn(), onError: vi.fn() },
      'en',
      fetchJson,
    );
    r.setModel('solar-system');
    await r.setEnabled(true);
    r.setLang('de');
    await vi.runAllTimersAsync();
    expect(onVerse).toHaveBeenLastCalledWith(
      expect.objectContaining({ ref: '21:33', translation: 'de.aburida 21:33' }),
    );
  });

  it('turns itself off and reports when loading fails', async () => {
    const onError = vi.fn();
    const r = new Recitation(
      fakeAudio(),
      { onVerse: vi.fn(), onPlaying: vi.fn(), onError },
      'en',
      async () => {
        throw new Error('offline');
      },
    );
    r.setModel('sun');
    await r.setEnabled(true);
    expect(r.enabled).toBe(false);
    expect(onError).toHaveBeenCalledOnce();
  });
});
