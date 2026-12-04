/**
 * Verses recited for each model, as `surah:ayah`. The text, translations and audio are
 * fetched from alquran.cloud when recitation is turned on, never typed in by hand.
 */
export const VERSES: Readonly<Record<string, readonly string[]>> = {
  // The Sun and the Moon, each swimming in an orbit.
  'solar-system': ['21:33', '36:38', '36:39', '36:40', '55:5'],
  // The heaven built with strength and still expanding; once smoke; adorned with lamps.
  'milky-way': ['51:47', '21:30', '41:11', '67:5', '86:1', '86:2', '86:3'],
  // The earth made a resting place, mountains as stakes, the earth that cracks open; iron.
  earth: ['78:6', '78:7', '86:11', '86:12', '99:1', '99:2', '57:25'],
  // The Sun, a burning lamp and a shining light.
  sun: ['91:1', '71:16', '78:13', '10:5', '81:1'],
};

export const versesFor = (modelId: string): readonly string[] => VERSES[modelId] ?? [];
