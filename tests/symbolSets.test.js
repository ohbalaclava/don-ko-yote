import { describe, it, expect } from 'vitest';
import {
  familiesForSounds,
  familyOfTaiko,
  isTwoHanded,
  taikoGroupsForSounds,
  primaryStrike,
  symbolSetForTaiko,
  taikoGroupsForTime,
  timeForJiuchi,
  getSymbolSet,
  taikoLabel,
  taikoBadge,
  SYMBOL_SETS,
  quickSymbols,
  QUICK_MAX,
} from '../src/data/symbolSets.js';

describe('familiesForSounds', () => {
  it('lists every family whose vocabulary holds all the names', () => {
    expect(familiesForSounds(['TEN', 'ken'])).toEqual(['high', 'kane']);
    expect(familiesForSounds(['TEN', 'tsu'])).toEqual(['high']);
    expect(familiesForSounds(['don', 'KON'])).toEqual(['low']);
    expect(familiesForSounds(['KA'])).toEqual(['low']);
    expect(familiesForSounds(['CHAN', 'KI'])).toEqual(['atarigane']);
    expect(familiesForSounds(['KI'])).toEqual(['low', 'atarigane', 'hyoshigi']);
  });

  it('counts rests and kakegoe as playable everywhere', () => {
    expect(familiesForSounds(['SU', 'HUP', 'DON'])).toEqual(['low']);
    expect(familiesForSounds(['SU', 'HUP'])).toHaveLength(5);
  });

  it('ignores names no family knows (rests, beat numbers, silent text)', () => {
    expect(familiesForSounds(['DON', 'ka', '—', '1', '8', ''])).toEqual(['low']);
    expect(familiesForSounds(['TEN', 'Free text'])).toEqual(['high', 'kane']);
    expect(familiesForSounds(['—', '3'])).toBeNull();
  });

  it('is null for no names, or names no family holds together', () => {
    expect(familiesForSounds([])).toBeNull();
    expect(familiesForSounds(['Nonsense'])).toBeNull();
    expect(familiesForSounds(['DON', 'TEN'])).toBeNull();
  });
});

describe('taikoGroupsForSounds', () => {
  const names = (groups) => groups.flatMap((g) => g.taikos.map((t) => t.name));

  it('offers every taiko for an empty part', () => {
    const { groups, narrowed } = taikoGroupsForSounds(4, []);
    expect(narrowed).toBe(false);
    expect(names(groups)).toEqual(names(taikoGroupsForTime(4)));
  });

  it('narrows per taiko, across groups', () => {
    const { groups, narrowed } = taikoGroupsForSounds(4, ['TEN', 'KEN']);
    expect(narrowed).toBe(true);
    expect(names(groups)).toContain('Shime');
    expect(names(groups)).toContain('Kane');
    expect(names(groups)).not.toContain('Atarigane');
    expect(names(groups)).not.toContain('Nagado');
  });
});

describe('percussion', () => {
  it('each instrument is its own family, with straight and swing sets', () => {
    for (const [taiko, family] of [
      ['Kane', 'kane'],
      ['Atarigane', 'atarigane'],
      ['Hyoshigi', 'hyoshigi'],
    ]) {
      expect(familyOfTaiko(taiko)).toBe(family);
      expect(symbolSetForTaiko(taiko, 4)?.id).toBe(`${family}-straight`);
      expect(symbolSetForTaiko(taiko, 3)?.id).toBe(`${family}-swing`);
      expect(getSymbolSet(taiko, 'Mitsu-uchi')?.id).toBe(`${family}-straight`);
    }
  });

  it('only Atarigane and Hyōshigi are two-handed', () => {
    expect(isTwoHanded('Atarigane')).toBe(true);
    expect(isTwoHanded('Hyoshigi')).toBe(true);
    expect(isTwoHanded('Kane')).toBe(false);
    expect(isTwoHanded('Shime')).toBe(false);
  });

  it('two-handed instruments write both-hands strokes', () => {
    for (const taiko of ['Atarigane', 'Hyoshigi']) {
      for (const time of [3, 4]) {
        for (const sym of symbolSetForTaiko(taiko, time).symbols) {
          if (sym.hand) expect(sym.hand).toBe('B');
        }
      }
    }
  });

  it('Kane has a stroke for each hand', () => {
    const syms = symbolSetForTaiko('Kane', 4).symbols;
    expect(syms.find((s) => s.name === 'TEN').hand).toBe('R');
    expect(syms.find((s) => s.name === 'KEN').hand).toBe('L');
  });

  it('is offered in its own picker group at both times', () => {
    for (const time of [3, 4]) {
      const g = taikoGroupsForTime(time).find((x) => x.label === 'Percussion');
      expect(g.taikos.map((t) => t.name)).toEqual(['Kane', 'Atarigane', 'Hyoshigi']);
    }
  });

  it('shows Hyōshigi with its macron', () => {
    expect(taikoLabel('Hyoshigi')).toBe('Hyōshigi');
    expect(taikoLabel('Kane')).toBe('Kane');
  });
});

describe('primaryStrike', () => {
  it('is the big hit of the set: TEN for high drums, DON for low', () => {
    expect(primaryStrike('Shime', 4)?.name).toBe('TEN');
    expect(primaryStrike('Nagado', 4)?.name).toBe('DON');
  });

  it('resolves against the set for the given time (swing durations differ)', () => {
    expect(primaryStrike('Shime', 3)).toMatchObject({ name: 'TEN', duration: 3 });
    expect(primaryStrike('Shime', 4)).toMatchObject({ name: 'TEN', duration: 4 });
  });

  it('returns null when the taiko has no set at that time', () => {
    expect(primaryStrike('Nope', 4)).toBeNull();
  });
});

describe('timeForJiuchi', () => {
  it('resolves swing-native Shichisan to time 3', () => {
    expect(timeForJiuchi('Shichisan')).toBe(3);
  });

  it('resolves the straight jiuchis to time 4', () => {
    expect(timeForJiuchi('Gobu Gobu')).toBe(4);
    expect(timeForJiuchi('Mitsu-uchi')).toBe(4);
    expect(timeForJiuchi('Shiberoku')).toBe(4);
  });

  it('returns null for an unknown name', () => {
    expect(timeForJiuchi('Nonsense')).toBeNull();
  });
});

describe('symbolSetForTaiko', () => {
  it('finds a set by taiko at the given (straight) time', () => {
    const set = symbolSetForTaiko('Shime', 4);
    expect(set).toBeTruthy();
    expect(set.time).toBe(4);
    expect(set.taiko.some((t) => t.name === 'Shime')).toBe(true);
  });

  it('finds a low-family taiko at straight time', () => {
    const set = symbolSetForTaiko('Nagado', 4);
    expect(set?.id).toBe('low-straight');
  });

  it('returns null when the taiko has no set at that time', () => {
    expect(symbolSetForTaiko('Nope', 4)).toBeNull();
  });

  it('distinguishes straight from swing', () => {
    expect(symbolSetForTaiko('Shime', 4)?.time).toBe(4);
    expect(symbolSetForTaiko('Shime', 3)?.time).toBe(3);
  });
});

describe('taikoGroupsForTime', () => {
  it('groups straight-time taikos by family', () => {
    const groups = taikoGroupsForTime(4);
    const byLabel = Object.fromEntries(groups.map((g) => [g.label, g.taikos.map((t) => t.name)]));
    expect(byLabel.High).toContain('Shime');
    expect(byLabel.Low).toContain('Nagado');
  });

  it('only includes taikos available at the requested time', () => {
    const swing = taikoGroupsForTime(3);
    const all = swing.flatMap((g) => g.taikos.map((t) => t.name));
    for (const name of all) {
      expect(symbolSetForTaiko(name, 3)).toBeTruthy();
    }
  });

  it('drops empty family groups', () => {
    for (const g of taikoGroupsForTime(4)) expect(g.taikos.length).toBeGreaterThan(0);
  });

  it('files each tuning under its notation family, not its pitch', () => {
    for (const time of [3, 4]) {
      const byLabel = Object.fromEntries(
        taikoGroupsForTime(time).map((g) => [g.label, g.taikos.map((t) => t.name)])
      );
      expect(byLabel.High).toEqual(
        expect.arrayContaining(['Shime', 'Shime Low', 'Katsugi', 'Katsugi High', 'Okedo High'])
      );
      expect(byLabel.Low).toEqual(expect.arrayContaining(['Nagado', 'Nagado High', 'Okedo']));
    }
  });
});

describe('taiko tunings', () => {
  const ALL = [...new Set(SYMBOL_SETS.flatMap((s) => s.taiko.map((t) => t.name)))];

  it('resolves Okedo High to the TEN notation and Okedo to DON', () => {
    expect(getSymbolSet('Okedo High', 'Gobu Gobu')?.id).toBe('high-straight');
    expect(getSymbolSet('Okedo', 'Gobu Gobu')?.id).toBe('low-straight');
  });

  it('labels a drum with its tuning, keeping the bare stored name meaningful', () => {
    expect(taikoLabel('Nagado')).toBe('Nagado (Low)');
    expect(taikoLabel('Nagado High')).toBe('Nagado (High)');
    expect(taikoLabel('Shime')).toBe('Shime (High)');
    expect(taikoLabel('Katsugi')).toBe('Katsugi (Low)');
    expect(taikoLabel('Odaiko')).toBe('Odaiko');
    expect(taikoLabel('Unknown')).toBe('Unknown');
  });

  it('gives every taiko a distinct label and two-letter badge', () => {
    expect(new Set(ALL.map(taikoLabel)).size).toBe(ALL.length);
    const badges = ALL.map(taikoBadge);
    expect(new Set(badges).size).toBe(ALL.length);
    for (const b of badges) expect(b).toHaveLength(2);
    expect(taikoBadge('Nagado High')).toBe('NH');
    expect(taikoBadge('Odaiko')).toBe('Od');
  });
});

describe('quickSymbols', () => {
  it('every set curates a quick row of its own, distinct symbols', () => {
    for (const set of SYMBOL_SETS) {
      const names = set.symbols.map((s) => s.name);
      expect(set.quick.length).toBeGreaterThan(0);
      expect(set.quick.length).toBeLessThanOrEqual(QUICK_MAX);
      expect(new Set(set.quick).size).toBe(set.quick.length);
      for (const n of set.quick) expect(names).toContain(n);
    }
  });

  it('resolves curated names in curated order, skipping unknown names', () => {
    const set = {
      symbols: [{ name: 'A' }, { name: 'B' }, { name: 'C' }],
      quick: ['C', 'X', 'A'],
    };
    expect(quickSymbols(set).map((s) => s.name)).toEqual(['C', 'A']);
  });

  it('falls back to the first symbols when a set curates none', () => {
    const set = { symbols: Array.from({ length: 12 }, (_, i) => ({ name: `s${i}` })) };
    expect(quickSymbols(set).map((s) => s.name)).toEqual(
      set.symbols.slice(0, QUICK_MAX).map((s) => s.name)
    );
  });
});
