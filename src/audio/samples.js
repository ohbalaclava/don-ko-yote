// Sampled-audio voice data: maps score sounds to recorded drum samples and
// loads/decodes the audio files into AudioBuffers. Kept separate from engine.js so
// the name→sample resolver stays a pure, unit-testable function.
import { getAudioContext } from './engine.js';
import { isKakegoe, baseSyllable } from '../data/kakegoe.js';
import { taikoInfo } from '../data/symbolSets.js';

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

// The only rim recordings (KA L/R) and the ki click. Every DON-notation drum with a
// rim — Nagado in both tunings and the low Okedo — shares them.
const RIM_DRUMS = {
  'KA-L': url('KA-L.m4a'),
  'KA-R': url('KA-R.m4a'),
  KI: url('KI.m4a'),
};

/** A centre DON recording, used for both hands. */
const centre = (file) => ({ 'DON-L': url(file), 'DON-R': url(file) });

const KATSUGI_DRUMS = {
  'Katsugi-front': url('Katsugi-front.m4a'),
  'Katsugi-back': url('Katsugi-back.m4a'),
  'Katsugi-front-zu': url('Katsugi-front-zu.m4a'),
  'Katsugi-back-zu': url('Katsugi-back-zu.m4a'),
};

/**
 * Per-taiko sample sets, keyed by stored taiko name. Each set maps a sample key
 * (from {@link sampleKey}, which keys on the taiko's drum) to the audio file URL, so
 * the two tunings of a drum share keys and differ only in files. Every taiko
 * includes the shared kakegoe calls.
 */
const SAMPLE_SETS = {
  Nagado: { ...centre('Nagado-Low.m4a'), ...RIM_DRUMS, ...KAKEGOE_SAMPLES },
  'Nagado High': { ...centre('Nagado-High.m4a'), ...RIM_DRUMS, ...KAKEGOE_SAMPLES },
  Shime: {
    Shime: url('Shime.m4a'),
    'Shime-zu': url('Shime-zu.m4a'),
    ...KAKEGOE_SAMPLES,
  },
  'Shime Low': {
    Shime: url('Shime-Low.m4a'),
    'Shime-zu': url('Shime-Low-zu.m4a'),
    ...KAKEGOE_SAMPLES,
  },
  Katsugi: { ...KATSUGI_DRUMS, ...KAKEGOE_SAMPLES },
  // No recordings of its own: the low Katsugi's, played faster (see SAMPLE_RATES).
  'Katsugi High': { ...KATSUGI_DRUMS, ...KAKEGOE_SAMPLES },
  // Okedo has its own centre strikes only; its rim borrows Nagado's, its buzz Katsugi's.
  Okedo: { ...centre('Okedo-Low.m4a'), ...RIM_DRUMS, ...KAKEGOE_SAMPLES },
  'Okedo High': {
    Okedo: url('Okedo-High.m4a'),
    'Katsugi-front-zu': KATSUGI_DRUMS['Katsugi-front-zu'],
    ...KAKEGOE_SAMPLES,
  },
  Odaiko: {
    'Odaiko-L': url('Odaiko-L.m4a'),
    'Odaiko-R': url('Odaiko-R.m4a'),
    ...KAKEGOE_SAMPLES,
  },
  Kane: { Kane: url('Kane-TEN.m4a'), ...KAKEGOE_SAMPLES },
  Atarigane: {
    'Atarigane-CHAN': url('Atarigane-CHAN.m4a'),
    'Atarigane-CHI': url('Atarigane-CHI.m4a'),
    'Atarigane-KI': url('Atarigane-KI.m4a'),
    ...KAKEGOE_SAMPLES,
  },
  Hyoshigi: { Hyoshigi: url('Hyoshigi-KI.m4a'), ...KAKEGOE_SAMPLES },
};

/**
 * Playback rate per taiko, for a tuning voiced by another tuning's recordings.
 * Rate shifts pitch (and shortens the decay with it): 2^(n/12) raises n semitones.
 */
const SAMPLE_RATES = {
  'Katsugi High': 2 ** (4 / 12),
};

/**
 * The playback rate to play `taiko`'s samples at (1 unless it borrows another
 * tuning's recordings).
 * @param {string} taiko - Stored taiko name.
 * @returns {number}
 */
export function sampleRate(taiko) {
  return SAMPLE_RATES[taiko] ?? 1;
}

/**
 * Resolves a sound to its sample key for the given taiko, or null when no recorded
 * sample applies (the caller then synthesizes, or stays silent for a call).
 *
 * Kakegoe calls (HUP/HA/SO/RE/sore) resolve first and are taiko-independent — they
 * have no hand. SO and RE switch to a shorter recording (`SO-2`, `RE-1`) once the
 * user trims the call's duration. Otherwise a hand is required (rests return null)
 * and resolution is per drum (the taiko's `drum`, so both tunings share a rule):
 * - Shime: the buzz/press `zu` maps to `Shime-zu`; every other strike syllable maps
 *   to the single `Shime` recording.
 * - Katsugi: each skin has its own pair of recordings — a strike maps to
 *   `Katsugi-front` or `Katsugi-back` (`skin: 'back'`), and the buzz `zu` to
 *   `Katsugi-front-zu` / `Katsugi-back-zu`.
 * - Nagado / low Okedo: family from the first syllable's vowel — `o` (do/don/ko/ron)
 *   → DON, `i` (ki) → the hand-less KI recording, else (ka/ra) → KA; hand picks L/R
 *   (`B`/missing → R).
 * - High Okedo: the buzz `zu` → `Katsugi-front-zu` (it has no buzz recording of
 *   its own); every other strike → its single `Okedo` recording.
 * - Odaiko: every strike maps to the L or R recording by hand (`B`/missing → R).
 * - Kane / Hyōshigi: one recording each, for every strike and either hand.
 * - Atarigane: CHI and KI their own recordings, every other strike CHAN.
 * @param {{ name: string, hand?: string, skin?: string, duration?: number }} sound
 * @param {string} taiko - Stored taiko name.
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
  const info = taikoInfo(taiko);
  const drum = info?.drum;

  if (drum === 'Okedo' && info.tuning === 'high') {
    return syllable === 'zu' ? 'Katsugi-front-zu' : 'Okedo';
  }
  if (drum === 'Shime') {
    if (syllable === 'zu') return 'Shime-zu'; // own buzz/press recording
    // Every other strike syllable shares the single recording — including
    // low-set syllables (DON/ka), which reach a Shime via custom jiuchis.
    return 'Shime';
  }
  if (drum === 'Katsugi') {
    // Each skin has its own strike and buzz recording; hand makes no difference.
    const skin = sound.skin === 'back' ? 'back' : 'front';
    return syllable === 'zu' ? `Katsugi-${skin}-zu` : `Katsugi-${skin}`;
  }
  if (drum === 'Nagado' || drum === 'Okedo') {
    const vowel = syllable.charAt(1).toLowerCase();
    if (vowel === 'i') return 'KI'; // ki — its own recording, no L/R variant
    const family = vowel === 'o' ? 'DON' : 'KA';
    return `${family}-${sound.hand === 'L' ? 'L' : 'R'}`;
  }
  if (drum === 'Odaiko') return sound.hand === 'L' ? 'Odaiko-L' : 'Odaiko-R';
  if (drum === 'Kane') return 'Kane';
  if (drum === 'Hyoshigi') return 'Hyoshigi';
  if (drum === 'Atarigane') {
    const stroke = syllable.toUpperCase();
    return `Atarigane-${stroke === 'CHI' || stroke === 'KI' ? stroke : 'CHAN'}`;
  }
  return null;
}

// Decoded buffers, keyed by sample URL. Taikos share recordings - every set
// includes the same kakegoe calls, and tunings share rim and Katsugi recordings - so keying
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
 * @param {string} taiko - Stored taiko name.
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
 * The recording a taiko plays for a sample key, or undefined when its set has none.
 * @param {string} taiko - Stored taiko name.
 * @param {string} key - A sample key from {@link sampleKey}.
 * @returns {string|undefined}
 */
export function sampleUrl(taiko, key) {
  return SAMPLE_SETS[taiko]?.[key];
}

/**
 * Returns the decoded AudioBuffer for a taiko/sample key, or undefined when not
 * loaded (or it failed to load).
 * @param {string} taiko
 * @param {string} key - A sample key from {@link sampleKey}.
 * @returns {AudioBuffer|undefined}
 */
export function getBuffer(taiko, key) {
  const url = sampleUrl(taiko, key);
  return (url ? buffers.get(url) : undefined) ?? undefined;
}
