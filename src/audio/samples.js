// Sampled-audio voice data: maps score sounds to recorded drum samples and
// loads/decodes the audio files into AudioBuffers. Kept separate from engine.js so
// the name→sample resolver stays a pure, unit-testable function.
import { getAudioContext } from './engine.js';
import { isKakegoe, baseSyllable } from '../data/kakegoe.js';

/** Builds an asset URL through BASE_URL so a future subpath deploy stays correct
 *  (no `base` is set today, so this resolves to `/assets/sounds/<file>`). */
const url = (file) => `${import.meta.env.BASE_URL}assets/sounds/${file}`;

/**
 * Kakegoe sample URLs keyed by call (see {@link isKakegoe}). One shared recording
 * per call, mixed into every taiko's set below so calls sound the same regardless
 * of the active drum.
 */
const KAKEGOE_SAMPLES = {
  HUP: url('HUP.m4a'),
  HA: url('HA.m4a'),
  SO: url('SO.m4a'),
  'SO-2': url('SO-2.m4a'), // shorter SO, used when the call's duration is reduced
  RE: url('RE.m4a'),
  'RE-1': url('RE-1.m4a'), // shorter RE, used when the call's duration is reduced
  sore: url('sore.m4a'),
};

/**
 * Per-taiko sample sets, keyed by taiko display name. Each set maps a sample key
 * to the audio file URL. Adding a taiko is one entry here plus a branch in {@link sampleKey}.
 * Every taiko includes the shared kakegoe calls. Okedo has no recordings of its own,
 * so it reuses Nagado's drum set (see {@link sampleKey}).
 */
// Nagado's drum recordings (one centre DON for both hands, rim KA L/R, the ki click). Shared with
// Okedo, which has no recordings of its own and borrows Nagado's voice.
const NAGADO_DRUMS = {
  'DON-L': url('Nagado-Low.m4a'),
  'DON-R': url('Nagado-Low.m4a'),
  'KA-L': url('KA-L.m4a'),
  'KA-R': url('KA-R.m4a'),
  KI: url('KI.m4a'),
};

const SAMPLE_SETS = {
  Nagado: {
    ...NAGADO_DRUMS,
    ...KAKEGOE_SAMPLES,
  },
  Shime: {
    Shime: url('Shime.m4a'),
    'Shime-zu': url('Shime-zu.m4a'),
    ...KAKEGOE_SAMPLES,
  },
  Katsugi: {
    'Katsugi-front': url('Katsugi-front.m4a'),
    'Katsugi-back': url('Katsugi-back.m4a'),
    'Katsugi-front-zu': url('Katsugi-front-zu.m4a'),
    'Katsugi-back-zu': url('Katsugi-back-zu.m4a'),
    ...KAKEGOE_SAMPLES,
  },
  Okedo: {
    ...NAGADO_DRUMS,
    ...KAKEGOE_SAMPLES,
  },
  Odaiko: {
    'Odaiko-L': url('Odaiko-L.m4a'),
    'Odaiko-R': url('Odaiko-R.m4a'),
    ...KAKEGOE_SAMPLES,
  },
};

/**
 * Resolves a sound to its sample key for the given taiko, or null when no recorded
 * sample applies (the caller then synthesizes, or stays silent for a call).
 *
 * Kakegoe calls (HUP/HA/SO/RE/sore) resolve first and are taiko-independent — they
 * have no hand. SO and RE switch to a shorter recording (`SO-2`, `RE-1`) once the
 * user trims the call's duration. Otherwise a hand is required (rests return null)
 * and resolution is per taiko:
 * - Shime: the buzz/press `zu` maps to `Shime-zu`; every other strike syllable maps
 *   to the single `Shime` recording.
 * - Katsugi: each skin has its own pair of recordings — a strike maps to
 *   `Katsugi-front` or `Katsugi-back` (`skin: 'back'`), and the buzz `zu` to
 *   `Katsugi-front-zu` / `Katsugi-back-zu`.
 * - Nagado / Okedo: family from the first syllable's vowel — `o` (do/don/ko/ron) →
 *   DON, `i` (ki) → the hand-less KI recording, else (ka/ra) → KA; hand picks L/R
 *   (`B`/missing → R). Okedo borrows Nagado's recordings.
 * - Odaiko: every strike maps to the L or R recording by hand (`B`/missing → R).
 * @param {{ name: string, hand?: string, skin?: string, duration?: number }} sound
 * @param {string} taiko - Taiko display name.
 * @returns {string|null}
 */
export function sampleKey(sound, taiko) {
  const name = sound.name || '';
  if (isKakegoe(name)) {
    // HUP/HA/SO/RE/sore, no hand needed. SO and RE have shorter recordings used
    // once the user trims the call's duration (full call is 4 straight / 3 swing).
    const call = baseSyllable(name);
    if (call === 'SO' && sound.duration <= 2) return 'SO-2';
    if (call === 'RE' && sound.duration <= 1) return 'RE-1';
    return call;
  }

  if (sound.hand == null) return null; // rest
  const syllable = baseSyllable(name);

  if (taiko === 'Shime') {
    if (syllable === 'zu') return 'Shime-zu'; // own buzz/press recording
    // Every other strike syllable shares the single recording — including
    // low-set syllables (DON/ka), which reach a Shime via custom jiuchis.
    return 'Shime';
  }
  if (taiko === 'Katsugi') {
    // Each skin has its own strike and buzz recording; hand makes no difference.
    const skin = sound.skin === 'back' ? 'back' : 'front';
    return syllable === 'zu' ? `Katsugi-${skin}-zu` : `Katsugi-${skin}`;
  }
  if (taiko === 'Nagado' || taiko === 'Okedo') {
    // Okedo has no recordings of its own and borrows Nagado's drum voice.
    const vowel = syllable.charAt(1).toLowerCase();
    if (vowel === 'i') return 'KI'; // ki — its own recording, no L/R variant
    const family = vowel === 'o' ? 'DON' : 'KA';
    return `${family}-${sound.hand === 'L' ? 'L' : 'R'}`;
  }
  if (taiko === 'Odaiko') return sound.hand === 'L' ? 'Odaiko-L' : 'Odaiko-R';
  return null;
}

// Decoded buffers, keyed by sample URL. Taikos share recordings - every set
// includes the same kakegoe calls, and Okedo borrows Nagado's drums - so keying
// by taiko would fetch and decode the same file once per taiko and hold a
// duplicate buffer for each. A null value marks a URL that failed to load, so we
// don't retry it every play (the strike falls back to synth).
const buffers = new Map();
// In-flight / completed load promise per URL, so a shared recording is fetched once
// however many taikos want it.
const urlLoads = new Map();
// In-flight / completed load promise per taiko, so loadSamples resolves only once
// that taiko's whole set is decoded.
const loads = new Map();

/**
 * Fetches and decodes one sample (once; memoised by URL). Failures are logged and
 * cached as null so the strike falls back to the synth without retrying.
 * @param {string} url
 * @returns {Promise<void>}
 */
function loadUrl(url) {
  if (urlLoads.has(url)) return urlLoads.get(url);
  const ctx = getAudioContext();
  const promise = (async () => {
    try {
      const res = await fetch(url);
      const data = await res.arrayBuffer();
      buffers.set(url, await ctx.decodeAudioData(data));
    } catch (err) {
      console.warn(`Failed to load sample ${url}:`, err);
      buffers.set(url, null);
    }
  })();
  urlLoads.set(url, promise);
  return promise;
}

/**
 * Fetches and decodes every sample for `taiko` (once; memoised). Resolves
 * immediately for taikos without a sample set. Recordings already decoded for
 * another taiko are reused rather than fetched again.
 * @param {string} taiko - Taiko display name.
 * @returns {Promise<void>}
 */
export function loadSamples(taiko) {
  const set = SAMPLE_SETS[taiko];
  if (!set) return Promise.resolve();
  if (loads.has(taiko)) return loads.get(taiko);

  const promise = Promise.all(Object.values(set).map(loadUrl)).then(() => {});
  loads.set(taiko, promise);
  return promise;
}

/**
 * Returns the decoded AudioBuffer for a taiko/sample key, or undefined when not
 * loaded (or it failed to load).
 * @param {string} taiko
 * @param {string} key - A sample key from {@link sampleKey}.
 * @returns {AudioBuffer|undefined}
 */
export function getBuffer(taiko, key) {
  const url = SAMPLE_SETS[taiko]?.[key];
  return (url ? buffers.get(url) : undefined) ?? undefined;
}
