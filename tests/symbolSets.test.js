import { describe, it, expect } from 'vitest';
import {
  familyForSounds,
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

describe('familyForSounds', () => {
  it('infers high from ten-family names and low from don-family names', () => {
    expect(familyForSounds(['TEN', 'ken'])).toBe('high');
    expect(familyForSounds(['don', 'KON'])).toBe('low');
    expect(familyForSounds(['te'])).toBe('high');
    expect(familyForSounds(['KA'])).toBe('low');
  });

  it('skips names shared by both families until one is decisive', () => {
    expect(familyForSounds(['SU', 'HUP', 'DON'])).toBe('low');
  });

  it('is null for empty or indecisive name lists', () => {
    expect(familyForSounds([])).toBeNull();
    expect(familyForSounds(['SU', 'HUP'])).toBeNull();
    expect(familyForSounds(['Nonsense'])).toBeNull();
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
    expect(quickSymbols(set).map((s) => s.name)).toEqual([
      's0',
      's1',
      's2',
      's3',
      's4',
      's5',
      's6',
    ]);
  });
});
