// The bundled example scores are hand-authored JSON, so nothing else checks that
// they load cleanly, use only symbols their drums have, and demonstrate what each
// one is there to show.

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('mithril', () => ({ default: { redraw: vi.fn() } }));

const fakeDb = vi.hoisted(() => ({
  kv: {
    get: vi.fn(async () => undefined),
    set: vi.fn(async () => undefined),
    delete: vi.fn(async () => undefined),
  },
  scores: { all: vi.fn(async () => []), get: vi.fn(), save: vi.fn(), delete: vi.fn() },
  patterns: { all: vi.fn(async () => []), save: vi.fn(), delete: vi.fn() },
}));
vi.mock('../src/db.js', () => ({ db: fakeDb }));

import { piece, lanesOf, isSoundLine, jiuchiLineMap } from '../src/data/piece.js';
import { scoreStore } from '../src/data/scoreStore.js';
import { EXAMPLES } from '../src/data/examples.js';
import {
  buildPartSequences,
  excludeJiuchiSections,
  expandRepeats,
  jiuchiRegions,
} from '../src/data/sequence.js';

const byId = (id) => EXAMPLES.find((e) => e.id === id);

describe.each(EXAMPLES.map((e) => [e.id, e]))('example %s', (_id, example) => {
  beforeEach(async () => {
    await scoreStore.loadExample(example);
  });

  it('loads as an unsaved copy', () => {
    expect(piece.id).toBeNull();
    expect(scoreStore.dirty).toBe(true);
    expect(piece.taiko).toBe(piece.parts[0].taiko);
  });

  it('has one lane per part in every system, in part order', () => {
    const jiuchiLines = jiuchiLineMap(piece.lines);
    for (const row of piece.lines.filter(isSoundLine)) {
      const partIds = lanesOf(row).map((l) => l.partId);
      if (jiuchiLines.has(row.id)) expect(partIds).toEqual([null]);
      else expect(partIds).toEqual(piece.parts.map((p) => p.id));
    }
  });

  it('uses only symbols each lane’s drum has', () => {
    for (const row of piece.lines.filter(isSoundLine)) {
      for (const lane of lanesOf(row)) {
        const names = new Set(piece.symbolSetForLane(lane.id).symbols.map((s) => s.name));
        // An implicit tile is a numbered beat rest the app writes itself, not a
        // palette symbol.
        for (const s of lane.sounds.filter((x) => !x.implicit))
          expect(names, `${row.id}: ${s.name}`).toContain(s.name);
      }
    }
  });

  it('gives every part something to play', () => {
    const { streams, totalDiv } = buildPartSequences(
      excludeJiuchiSections(piece.lines),
      piece.parts,
      piece.time
    );
    expect(totalDiv).toBeGreaterThan(0);
    for (const s of streams) expect(s.events.length, s.partId).toBeGreaterThan(0);
  });

  it('has no two-hand clashes', () => {
    expect(piece.setConflictIds.size).toBe(0);
  });

  it('does not let the piece mutate the bundled data', async () => {
    const before = JSON.stringify((await example.load()).default);
    lanesOf(piece.lines.find(isSoundLine))[0].sounds[0].instruction = 'changed';
    piece.parts[0].name = 'changed';
    expect(JSON.stringify((await example.load()).default)).toBe(before);
  });
});

describe('example content', () => {
  it('solo repeats lines', async () => {
    await scoreStore.loadExample(byId('solo'));
    const sound = piece.lines.filter(isSoundLine);
    expect(expandRepeats(piece.lines).length).toBeGreaterThan(sound.length);
  });

  it('jiuchi-change has two different jiuchi sections, played inline', async () => {
    await scoreStore.loadExample(byId('jiuchi-change'));
    const regions = jiuchiRegions(piece.lines, piece.time);
    expect(regions).toHaveLength(2);
    const names = (r) => r.events.map((e) => e.name).join(' ');
    expect(names(regions[0])).not.toBe(names(regions[1]));
    expect(piece.metronome).toBe(true);
    expect(piece.metronomeJiuchi).toBe('inline');
  });

  it('ensemble has several parts and a taiko set with sparse lanes', async () => {
    await scoreStore.loadExample(byId('ensemble'));
    expect(piece.parts.length).toBeGreaterThan(2);
    const setParts = piece.parts.filter((p) => p.setId);
    expect(setParts.length).toBeGreaterThanOrEqual(2);
    expect(piece.sets.map((s) => s.id)).toContain(setParts[0].setId);
    const setPartIds = new Set(setParts.map((p) => p.id));
    const gaps = piece.lines
      .filter(isSoundLine)
      .flatMap((row) => lanesOf(row).filter((l) => setPartIds.has(l.partId)))
      .flatMap((l) => l.sounds)
      .filter((s) => s.gap > 0);
    expect(gaps.length).toBeGreaterThan(0);
  });
});
