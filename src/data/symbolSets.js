import { HIGH_STRAIGHT } from './symbols-high-straight.js';
import { HIGH_SWING } from './symbols-high-swing.js';
import { LOW_STRAIGHT } from './symbols-low-straight.js';
import { LOW_SWING } from './symbols-low-swing.js';
import {
  ATARIGANE_STRAIGHT,
  ATARIGANE_SWING,
  HYOSHIGI_STRAIGHT,
  HYOSHIGI_SWING,
  KANE_STRAIGHT,
  KANE_SWING,
} from './symbols-percussion.js';
import { hasVariant } from './variant.js';

export const SYMBOL_SETS = [
  HIGH_STRAIGHT,
  HIGH_SWING,
  LOW_STRAIGHT,
  LOW_SWING,
  KANE_STRAIGHT,
  KANE_SWING,
  ATARIGANE_STRAIGHT,
  ATARIGANE_SWING,
  HYOSHIGI_STRAIGHT,
  HYOSHIGI_SWING,
];

/** A symbol set's notation family: its id's first segment ('high', 'kane', …). */
const familyOf = (set) => set.id.split('-')[0];

/**
 * The taiko picker's groups, in display order: the two drum notation families,
 * then the hand percussion (one family per instrument) under one heading.
 * `label` is the group key, `heading` the display name.
 */
const PICKER_GROUPS = [
  { label: 'High', heading: 'TEN / KEN', families: ['high'] },
  { label: 'Low', heading: 'DON / KON', families: ['low'] },
  { label: 'Percussion', heading: 'Kane & Hyōshigi', families: ['kane', 'atarigane', 'hyoshigi'] },
];

/**
 * Finds the symbol set whose taikos include `taiko` and whose jiuchis include `jiuchi`.
 * Returns null when no set matches the combination.
 * @param {string} taiko - Taiko display name (e.g. 'Shime').
 * @param {string} jiuchi - Jiuchi display name (e.g. 'Gobu Gobu').
 */
export function getSymbolSet(taiko, jiuchi) {
  return (
    SYMBOL_SETS.find((s) => s.taiko.some((t) => t.name === taiko) && s.jiuchis.includes(jiuchi)) ??
    null
  );
}

/**
 * Finds a symbol set by taiko and beat division (straight=4, swing=3), ignoring
 * the jiuchi. Used for jiuchi sections, which choose a taiko but inherit the
 * score's straight/swing feel rather than naming a jiuchi.
 * @param {string} taiko - Taiko display name.
 * @param {number} time - Divisions per beat.
 * @returns {object|null} The matching symbol set, or null.
 */
export function symbolSetForTaiko(taiko, time) {
  return SYMBOL_SETS.find((s) => s.time === time && s.taiko.some((t) => t.name === taiko)) ?? null;
}

/**
 * Returns the distinct taikos usable at the given beat division, grouped for
 * picker UI. A taiko qualifies when some symbol set with that `time` lists it, so
 * a jiuchi section's taiko choices are constrained to the score's straight/swing
 * feel. A group holds taikos of one or more notation families; a picker narrows
 * by family per taiko ({@link familyOfTaiko}, {@link familiesForSounds}), since
 * the percussion group spans several.
 * @param {number} time - Divisions per beat.
 * @returns {Array<{ label: string, heading: string, taikos: Array<{ name: string, skins: number }> }>}
 */
export function taikoGroupsForTime(time) {
  const sets = SYMBOL_SETS.filter((s) => s.time === time);
  return PICKER_GROUPS.map(({ label, heading, families }) => {
    const seen = new Set();
    const taikos = [];
    for (const s of sets) {
      if (!families.includes(familyOf(s))) continue;
      for (const t of s.taiko) {
        if (seen.has(t.name)) continue;
        seen.add(t.name);
        taikos.push(t);
      }
    }
    return { label, heading, taikos };
  }).filter((g) => g.taikos.length);
}

/**
 * A jiuchi's native beat division: the `time` of the first symbol set that lists
 * it (Shichisan is swing-only → 3; the straight jiuchis → 4). Used by the
 * standalone practice metronome, which has no score grid to align with and so
 * plays each jiuchi in its own feel.
 * @param {string} jiuchi - Jiuchi display name.
 * @returns {number|null} Divisions per beat, or null for an unknown name.
 */
export function timeForJiuchi(jiuchi) {
  return SYMBOL_SETS.find((s) => s.jiuchis.includes(jiuchi))?.time ?? null;
}

/** Each family's vocabulary (every symbol name across its straight and swing
 *  sets), computed lazily. */
let familyNames = null;
function getFamilyNames() {
  if (!familyNames) {
    familyNames = new Map();
    for (const s of SYMBOL_SETS) {
      const f = familyOf(s);
      if (!familyNames.has(f)) familyNames.set(f, new Set());
      for (const sym of s.symbols) familyNames.get(f).add(sym.name);
    }
  }
  return familyNames;
}

/**
 * The notation families that can play a set of authored sounds: those whose
 * vocabulary holds every name. Families share some syllables (TEN on Shime and
 * Kane, KI on Nagado, Atarigane and Hyōshigi; rests and kakegoe everywhere), so
 * this is a list, not a verdict. Names in no family's vocabulary are ignored:
 * the `—` rest, numbered beat rests (`implicit`) and silent text tiles are
 * playable on any drum, so they must not stop the narrowing. Null — no
 * constraint — for no known names, or when no family holds them all (a part
 * stranded across families picks freely).
 * @param {string[]} names - Sound names, in any order.
 * @returns {string[]|null} Family ids ('high', 'low', 'kane', …), or null.
 */
export function familiesForSounds(names) {
  const vocabs = [...getFamilyNames()];
  const known = names.filter((n) => vocabs.some(([, v]) => v.has(n)));
  if (!known.length) return null;
  const out = [];
  for (const [family, vocab] of vocabs) {
    if (known.every((n) => vocab.has(n))) out.push(family);
  }
  return out.length ? out : null;
}

/**
 * {@link taikoGroupsForTime}, narrowed to the taikos whose family can play the
 * authored sounds ({@link familiesForSounds}); groups left empty are dropped. The
 * family comes from the names, not the current taiko, so a part stranded on the
 * wrong family still offers the way back.
 * @param {number} time - Divisions per beat.
 * @param {string[]} names - Sound names already authored.
 * @returns {{ groups: ReturnType<typeof taikoGroupsForTime>, narrowed: boolean }}
 *   `narrowed` is true when some taiko was filtered out, so a picker can say why.
 */
export function taikoGroupsForSounds(time, names) {
  const all = taikoGroupsForTime(time);
  const families = familiesForSounds(names);
  if (!families) return { groups: all, narrowed: false };
  const groups = all
    .map((g) => ({
      ...g,
      taikos: g.taikos.filter((t) => families.includes(familyOfTaiko(t.name))),
    }))
    .filter((g) => g.taikos.length);
  const count = (gs) => gs.reduce((n, g) => n + g.taikos.length, 0);
  return { groups, narrowed: count(groups) < count(all) };
}

/**
 * A taiko's notation family: the family of the first symbol set listing it.
 * @param {string} name - Stored taiko name.
 * @returns {string|null}
 */
export function familyOfTaiko(name) {
  const set = SYMBOL_SETS.find((s) => s.taiko.some((t) => t.name === name));
  return set ? familyOf(set) : null;
}

/**
 * A taiko's primary strike: the first symbol of its set at the given beat
 * division — the big hit by convention (TEN for high drums, DON for low).
 * Used by the practice metronome to voice tick patterns as drum strikes.
 * @param {string} taiko - Taiko display name.
 * @param {number} time - Divisions per beat.
 * @returns {object|null} The symbol ({ name, hand, duration, volume }), or null
 *   when the taiko has no set at that time.
 */
export function primaryStrike(taiko, time) {
  return symbolSetForTaiko(taiko, time)?.symbols[0] ?? null;
}

/** Taikos grouped for picker UI: the two drum notation families, labelled by
 *  their headline syllables rather than "high" / "low" (choosing the taiko is what
 *  swaps the whole symbol vocabulary, and each family holds drums of both
 *  tunings), then the hand percussion. Display only — nothing matches a family
 *  against these labels. */
export const TAIKO_GROUPS = [
  { label: 'TEN / KEN', taikos: HIGH_STRAIGHT.taiko },
  { label: 'DON / KON', taikos: LOW_STRAIGHT.taiko },
  {
    label: 'Kane & Hyōshigi',
    taikos: [...KANE_STRAIGHT.taiko, ...ATARIGANE_STRAIGHT.taiko, ...HYOSHIGI_STRAIGHT.taiko],
  },
];

/**
 * A taiko's entry ({ name, drum, tuning?, skins }) from whichever symbol set lists
 * it, or null for an unknown name.
 * @param {string} name - Stored taiko name.
 * @returns {object|null}
 */
export function taikoInfo(name) {
  for (const s of SYMBOL_SETS) {
    const t = s.taiko.find((x) => x.name === name);
    if (t) return t;
  }
  return null;
}

/**
 * True for an instrument that takes both of the player's hands (`twoHanded` on
 * its taiko entry), which therefore cannot share a taiko set with another drum.
 * @param {string} name - Stored taiko name.
 * @returns {boolean}
 */
export function isTwoHanded(name) {
  return !!taikoInfo(name)?.twoHanded;
}

const TUNING_LABEL = { high: 'High', low: 'Low' };

/**
 * A taiko's display name: the drum with its tuning ('Nagado (High)') where it comes
 * in more than one, else its `label` ('Hyōshigi') or the stored name. Stored names stay as they are — the bare
 * name is whichever tuning existed first — so anything shown to the user goes
 * through this.
 * @param {string} name - Stored taiko name.
 * @returns {string}
 */
export function taikoLabel(name) {
  const t = taikoInfo(name);
  if (t?.tuning) return `${t.drum} (${TUNING_LABEL[t.tuning]})`;
  return t?.label ?? name ?? '';
}

/**
 * A two-letter badge for a taiko, unique across the taiko list: drum initial plus
 * tuning initial ('NH', 'SL') where the drum comes in two tunings, else the name's
 * first two letters ('Od').
 * @param {string} name - Stored taiko name.
 * @returns {string}
 */
export function taikoBadge(name) {
  const t = taikoInfo(name);
  if (t?.tuning) return (t.drum[0] + t.tuning[0]).toUpperCase();
  return (name || '').slice(0, 2).replace(/^./, (c) => c.toUpperCase());
}

/**
 * Most sounds a palette quick row holds: with the rest tile, ⌫ and the expand
 * toggle beside them, more overflow a 375px-wide phone (8 short names fit with
 * nothing to spare).
 */
export const QUICK_MAX = 8;

/**
 * The symbols of the palette's collapsed quick row: the set's curated `quick`
 * names, in that order, resolved to its own symbol objects (a name the set
 * lacks is skipped). A set without `quick` shows its first symbols.
 * @param {{ symbols: Array<{ name: string }>, quick?: string[] }} symbolSet
 * @returns {Array<object>}
 */
export function quickSymbols(symbolSet) {
  if (!symbolSet.quick) return symbolSet.symbols.slice(0, QUICK_MAX);
  const byName = new Map(symbolSet.symbols.map((s) => [s.name, s]));
  return symbolSet.quick.map((n) => byName.get(n)).filter(Boolean);
}

/**
 * Resolves a built-in pattern's sound names against a symbol set, returning
 * a pattern whose sounds are `{ name, hand, duration }` objects ready for
 * `piece.addGroup`. Sound names that aren't found are dropped.
 * @param {{ name: string, sounds: string[] }} pattern
 * @param {{ symbols: Array<{ name: string, hand?: string, duration: number, alternatives?: Array<{ hand?: string, duration: number }> }> }} symbolSet
 */
export function resolvePattern(pattern, symbolSet) {
  const sounds = pattern.sounds
    .map((soundName) => {
      const sym = symbolSet.symbols.find((s) => s.name === soundName);
      if (!sym) return null;
      const alt = sym.alternatives?.[0];
      return {
        name: sym.name,
        hand: sym.hand ?? alt?.hand,
        duration: sym.duration ?? alt?.duration,
      };
    })
    .filter(Boolean);
  return { name: pattern.name, sounds };
}

/**
 * Translates sounds by name into a symbol set's vocabulary, the way a palette drop
 * does: a symbol the drum lacks is dropped (its name reported), an `implicit` beat
 * rest passes untouched, and a name-only sound (pasted as text) takes its hand,
 * duration and volume from the symbol. A full sound keeps everything authored —
 * hand, instruction, volume, emphasis, `gap`.
 * @param {Array<object>} sounds
 * @param {{ symbols: Array<object> }|null} symbolSet
 * @returns {{ sounds: Array<object>, missing: string[] }} Copies, ids untouched;
 *   `missing` holds each dropped name once.
 */
export function resolveSounds(sounds, symbolSet) {
  const out = [];
  const missing = [];
  for (const s of sounds) {
    if (s.implicit) {
      out.push({ ...s });
      continue;
    }
    const sym = symbolSet?.symbols.find((x) => x.name === s.name);
    if (!sym) {
      if (!missing.includes(s.name)) missing.push(s.name);
    } else if (s.duration != null) {
      out.push({ ...s });
    } else {
      const alt = sym.alternatives?.[0];
      out.push({
        name: sym.name,
        hand: sym.hand ?? alt?.hand,
        duration: sym.duration ?? alt?.duration,
        instruction: '',
        ...(sym.alternatives && { alternatives: sym.alternatives }),
        ...(sym.silent && { silent: true }),
        ...(sym.volume != null && { volume: sym.volume }),
      });
    }
  }
  return { sounds: out, missing };
}

/** Maps a variant-gated jiuchi name to the hash variant that reveals it. */
const VARIANT_JIUCHIS = {
  Shiberoku: 'shiberoku',
};

/**
 * Filters jiuchi names down to those visible under the active hash variant.
 * Ungated jiuchis always pass; a gated one passes only when its variant is on.
 * The jiuchi stays a valid combo in the data layer either way, so a saved score
 * using a gated jiuchi still loads and plays without the variant.
 * @param {string[]} jiuchis
 * @returns {string[]}
 */
export function visibleJiuchis(jiuchis) {
  return jiuchis.filter((j) => !VARIANT_JIUCHIS[j] || hasVariant(VARIANT_JIUCHIS[j]));
}

/** All distinct jiuchi names across every set, in first-seen order. */
export const ALL_JIUCHIS = (() => {
  const seen = new Set();
  const out = [];
  for (const set of SYMBOL_SETS) {
    for (const j of set.jiuchis) {
      if (!seen.has(j)) {
        seen.add(j);
        out.push(j);
      }
    }
  }
  return out;
})();
