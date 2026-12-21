import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('mithril', () => ({ default: { redraw: vi.fn() } }));

const mockSettings = vi.hoisted(() => ({ set: vi.fn() }));
vi.mock('../src/data/settings.js', () => ({ settings: mockSettings }));

import { piece, isSoundLine, jiuchiLineMap, lanesOf, laneDur } from '../src/data/piece.js';
import {
  APP,
  fromText,
  linesPayload,
  parsePayload,
  tilesPayload,
  toText,
} from '../src/data/clipboard.js';
import { resolveSounds, symbolSetForTaiko } from '../src/data/symbolSets.js';

const LOW = () => symbolSetForTaiko('Nagado', 4);
const sym = (name) => LOW().symbols.find((s) => s.name === name);

/** Adds named Nagado symbols to a lane. */
function add(laneId, ...names) {
  for (const name of names) piece.addSound(laneId, sym(name));
}

const lane = (idx = 0, partIdx = 0) => lanesOf(piece.lines[idx])[partIdx];
const names = (l) => l.sounds.map((s) => s.name);

/** Selects a contiguous run of a lane's tiles, as two taps in select mode do. */
function selectTiles(l, from, to) {
  piece.toggleSelectMode();
  piece.toggleSoundSelection(l.id, l.sounds[from].id);
  if (to !== from) piece.toggleSoundSelection(l.id, l.sounds[to].id);
}

function selectRows(...ids) {
  if (!piece.lineSelectMode) piece.toggleLineSelectMode();
  piece.lineSelection = [];
  for (const id of ids) piece.toggleLineSelection(id);
}

beforeEach(() => {
  piece.reset({ taiko: 'Nagado', jiuchi: 'Mitsu-uchi', beatsPerLine: 8 });
});

// ── Payloads and text ─────────────────────────────────────────────────────────

describe('tilesPayload', () => {
  it('copies the selected sounds in order, without ids', () => {
    add(lane().id, 'DON', 'do', 'ko', 'DON');
    selectTiles(lane(), 1, 2);
    const p = tilesPayload(piece);
    expect(p).toMatchObject({ app: APP, kind: 'tiles', time: 4 });
    expect(p.sounds.map((s) => s.name)).toEqual(['do', 'ko']);
    expect(p.sounds.every((s) => s.id === undefined)).toBe(true);
  });

  it('drops the first sound’s gap but keeps later ones', () => {
    add(lane().id, 'DON', 'DON', 'DON');
    lane().sounds[1].gap = 2;
    lane().sounds[2].gap = 3;
    selectTiles(lane(), 1, 2);
    const p = tilesPayload(piece);
    expect(p.sounds[0].gap).toBeUndefined();
    expect(p.sounds[1].gap).toBe(3);
  });

  it('is null with nothing selected', () => {
    expect(tilesPayload(piece)).toBe(null);
  });
});

describe('toText / fromText', () => {
  it('round-trips tile names', () => {
    add(lane().id, 'DON', 'do', 'ko', 'KA');
    selectTiles(lane(), 0, 3);
    const text = toText(tilesPayload(piece));
    expect(text).toBe('DON do ko KA');
    const back = fromText(text);
    expect(back.kind).toBe('tiles');
    expect(back.sounds.map((s) => s.name)).toEqual(['DON', 'do', 'ko', 'KA']);
  });

  it('writes rows one per line, with headings, notes and repeats', () => {
    piece.addHeading();
    add(lane().id, 'DON', 'DON');
    piece.lines[0].repeat = 2;
    selectRows(piece.lines[0].id, piece.lines[1].id);
    piece.lines[1].text = 'Intro';
    expect(toText(linesPayload(piece))).toBe('DON DON ×2\n# Intro');
  });

  it('labels each lane of an ensemble system', () => {
    piece.addPart({ taiko: 'Shime', name: 'Shime' });
    add(lane(0, 0).id, 'DON');
    selectRows(piece.lines[0].id);
    expect(toText(linesPayload(piece))).toBe('Nagado: DON\nShime: ');
  });

  it('reads several lines as rows, grouping labelled lanes into one system', () => {
    const p = fromText('# A\nDON DON ×3\n\nOne: DON\nTwo: TEN\n---');
    expect(p.kind).toBe('lines');
    expect(p.rows.map((r) => r.type ?? 'system')).toEqual([
      'heading',
      'system',
      'system',
      'divider',
    ]);
    expect(p.rows[1].repeat).toBe(3);
    expect(p.rows[2].lanes.map((l) => l.sounds.map((s) => s.name))).toEqual([['DON'], ['TEN']]);
  });

  it('is null for empty text', () => {
    expect(fromText('  \n ')).toBe(null);
  });
});

describe('parsePayload', () => {
  it('accepts only this app’s payloads', () => {
    expect(parsePayload(JSON.stringify({ app: APP, kind: 'tiles', sounds: [] }))).toBeTruthy();
    expect(parsePayload(JSON.stringify({ kind: 'tiles', sounds: [] }))).toBe(null);
    expect(parsePayload('DON do')).toBe(null);
    expect(parsePayload('')).toBe(null);
  });
});

describe('resolveSounds', () => {
  it('drops symbols the drum lacks and names each once', () => {
    const high = symbolSetForTaiko('Shime', 4);
    const r = resolveSounds([{ name: 'TEN' }, { name: 'DON' }, { name: 'DON' }], high);
    expect(r.sounds.map((s) => s.name)).toEqual(['TEN']);
    expect(r.missing).toEqual(['DON']);
  });

  it('keeps implicit rests and authored fields', () => {
    const r = resolveSounds(
      [
        { name: '3', duration: 4, implicit: true },
        { name: 'DON', hand: 'L', duration: 4, instruction: 'loud', volume: 7 },
      ],
      LOW()
    );
    expect(r.sounds).toEqual([
      { name: '3', duration: 4, implicit: true },
      { name: 'DON', hand: 'L', duration: 4, instruction: 'loud', volume: 7 },
    ]);
  });

  it('fills a name-only sound from the symbol', () => {
    const r = resolveSounds([{ name: 'do' }], LOW());
    expect(r.sounds[0]).toMatchObject({ name: 'do', hand: 'R', duration: 1, volume: 2 });
  });
});

// ── pasteSounds ───────────────────────────────────────────────────────────────

describe('selectSoundRange', () => {
  it('selects the run between anchor and target, either way, never deselecting', () => {
    add(lane().id, 'DON', 'do', 'ko', 'KA');
    const ids = lane().sounds.map((s) => s.id);
    piece.toggleSelectMode();
    expect(piece.selectSoundRange(lane().id, ids[2], ids[0])).toBe(true);
    expect(piece.selection.soundIds).toEqual(ids.slice(0, 3));
    expect(piece.selectSoundRange(lane().id, ids[2], ids[0])).toBe(false);
    piece.selectSoundRange(lane().id, ids[2], ids[2]);
    expect(piece.selection.soundIds).toEqual([ids[2]]);
    expect(piece.selection.anchorId).toBe(ids[2]);
  });
});

describe('pasteSounds', () => {
  it('inserts after the anchor tile with fresh ids', () => {
    add(lane().id, 'DON', 'KA', 'DON');
    const copied = [{ name: 'do', hand: 'R', duration: 1 }];
    const anchor = lane().sounds[0].id;
    const r = piece.pasteSounds(lane().id, [...copied, ...copied], anchor);
    expect(r).toEqual({ pasted: 2, missing: [] });
    expect(names(lane())).toEqual(['DON', 'do', 'do', 'KA', 'DON']);
    expect(new Set(lane().sounds.map((s) => s.id)).size).toBe(5);
  });

  it('appends at the lane’s end without an anchor', () => {
    add(lane().id, 'DON');
    piece.pasteSounds(lane().id, [{ name: 'ko' }]);
    expect(names(lane())).toEqual(['DON', 'ko']);
  });

  it('drops a tile selection when another line is selected', () => {
    add(lane().id, 'DON', 'DON');
    piece.addLine();
    const other = piece.selectedLineId;
    selectTiles(lane(), 0, 1);
    expect(piece.selectedLineId).toBe(lane().id);
    piece.selectLine(other);
    expect(piece.selection.soundIds).toEqual([]);
    piece.selectLine(other);
    expect(piece.selectedLineId).toBe(other);
  });

  it('selects the pasted tiles in select mode', () => {
    add(lane().id, 'DON', 'DON');
    selectTiles(lane(), 0, 0);
    piece.pasteSounds(lane().id, [{ name: 'do' }, { name: 'ko' }], lane().sounds[0].id);
    const ids = lane()
      .sounds.slice(1, 3)
      .map((s) => s.id);
    expect(piece.selection.soundIds).toEqual(ids);
  });

  it('reports what the drum lacks', () => {
    const r = piece.pasteSounds(lane().id, [{ name: 'TEN' }, { name: 'DON' }]);
    expect(r).toEqual({ pasted: 1, missing: ['TEN'] });
  });

  it('turns gaps into rests on an independent lane, keeping the timing', () => {
    const sounds = [
      { name: 'DON', hand: 'R', duration: 4 },
      { name: 'DON', hand: 'R', duration: 4, gap: 4 },
    ];
    piece.pasteSounds(lane().id, sounds);
    expect(lane().sounds.some((s) => s.gap)).toBe(false);
    expect(laneDur(lane())).toBe(12);
    expect(lane().sounds[1]).toMatchObject({ implicit: true, duration: 4 });
  });

  it('keeps gaps on a set lane and lands at the set cursor', () => {
    piece.addPart({ taiko: 'Nagado' });
    const set = piece.addSet('Player');
    piece.assignPartToSet(piece.parts[0].id, set.id);
    piece.assignPartToSet(piece.parts[1].id, set.id);
    add(lane(0, 1).id, 'DON');
    const sounds = [
      { name: 'DON', hand: 'R', duration: 4 },
      { name: 'DON', hand: 'L', duration: 4, gap: 4 },
    ];
    piece.pasteSounds(lane(0, 0).id, sounds);
    expect(lane(0, 0).sounds.map((s) => s.gap ?? 0)).toEqual([4, 4]);
    expect(laneDur(lane(0, 0))).toBe(16);
  });
});

// ── pasteLines ────────────────────────────────────────────────────────────────

describe('pasteLines', () => {
  it('pastes copies with fresh ids after the selected system', () => {
    add(lane().id, 'DON', 'KA');
    piece.addLine();
    add(piece.selectedLineId, 'do');
    selectRows(piece.lines[0].id);
    const p = linesPayload(piece);
    piece.pasteLines(p.rows, p.parts);
    expect(piece.lines.filter(isSoundLine)).toHaveLength(3);
    expect(names(lane(1))).toEqual(['DON', 'KA']);
    expect(piece.lines[1].id).not.toBe(piece.lines[0].id);
    expect(lane(1).id).not.toBe(lane(0).id);
    expect(lane(1).sounds[0].id).not.toBe(lane(0).sounds[0].id);
    expect(piece.lineSelection).toEqual([piece.lines[1].id]);
  });

  it('remaps a block repeat onto the pasted rows', () => {
    add(lane().id, 'DON');
    piece.addLine();
    add(piece.selectedLineId, 'KA');
    selectRows(piece.lines[0].id, piece.lines[1].id);
    piece.addBlockRepeat(2);
    const ids = piece.lines.map((r) => r.id);
    selectRows(...ids);
    const p = linesPayload(piece);
    piece.pasteLines(p.rows, p.parts);
    const markers = piece.lines.filter((r) => r.type === 'block-repeat');
    expect(markers).toHaveLength(2);
    expect(markers[1].lineIds).toEqual(piece.lines.slice(3, 5).map((r) => r.id));
  });

  it('leaves out a block repeat whose rows are only partly copied', () => {
    add(lane().id, 'DON');
    piece.addLine();
    selectRows(piece.lines[0].id, piece.lines[1].id);
    piece.addBlockRepeat(2);
    selectRows(piece.lines[0].id, piece.lines[2].id);
    const p = linesPayload(piece);
    expect(p.rows.map((r) => r.type ?? 'system')).toEqual(['system']);
  });

  it('maps lanes by part id within a score', () => {
    piece.addPart({ taiko: 'Shime' });
    add(lane(0, 0).id, 'DON');
    piece.pasteSounds(lane(0, 1).id, [{ name: 'TEN' }]);
    selectRows(piece.lines[0].id);
    const p = linesPayload(piece);
    piece.pasteLines(p.rows, p.parts);
    expect(names(lane(1, 0))).toEqual(['DON']);
    expect(names(lane(1, 1))).toEqual(['TEN']);
  });

  it('maps lanes by position into a score with other parts, holding invariant 1', () => {
    const payload = {
      rows: [
        {
          id: 'x',
          lanes: [
            { id: 'a', partId: 'foreign1', sounds: [{ name: 'DON', hand: 'R', duration: 4 }] },
            { id: 'b', partId: 'foreign2', sounds: [{ name: 'KA', hand: 'R', duration: 2 }] },
            { id: 'c', partId: 'foreign3', sounds: [] },
          ],
        },
      ],
      parts: [{ id: 'foreign1' }, { id: 'foreign2' }, { id: 'foreign3' }],
    };
    piece.addPart({ taiko: 'Okedo' });
    piece.pasteLines(payload.rows, payload.parts);
    const pasted = piece.lines[1];
    expect(lanesOf(pasted).map((l) => l.partId)).toEqual(piece.parts.map((p) => p.id));
    expect(names(lane(1, 0))).toEqual(['DON']);
    expect(names(lane(1, 1))).toEqual(['KA']);
  });

  it('gives missing parts an empty lane when the source had fewer', () => {
    piece.addPart({ taiko: 'Shime' });
    const p = fromText('DON DON\nKA KA');
    piece.pasteLines(p.rows, p.parts);
    expect(lanesOf(piece.lines[1])).toHaveLength(2);
    expect(names(lane(1, 0))).toEqual(['DON', 'DON']);
    expect(lane(1, 1).sounds).toEqual([]);
  });

  it('copies a jiuchi section with its definition rows, which stay part-less', () => {
    piece.addPart({ taiko: 'Shime' });
    piece.addJiuchiSection();
    const marker = piece.lines.find((r) => r.type === 'jiuchi-section');
    const defs = [...jiuchiLineMap(piece.lines).keys()];
    expect(defs.length).toBeGreaterThan(0);
    selectRows(marker.id);
    const p = linesPayload(piece);
    expect(p.rows.map((r) => r.id)).toEqual(expect.arrayContaining([marker.id, ...defs]));
    piece.pasteLines(p.rows, p.parts);
    const map = jiuchiLineMap(piece.lines);
    expect(map.size).toBe(defs.length * 2);
    for (const id of map.keys()) {
      const row = piece.lines.find((r) => r.id === id);
      expect(lanesOf(row).map((l) => l.partId)).toEqual([null]);
    }
  });

  it('reports names a part’s drum lacks', () => {
    const p = fromText('DON TEN\nDON');
    const r = piece.pasteLines(p.rows, p.parts);
    expect(r.pasted).toBe(2);
    expect(r.missing.get('Nagado')).toEqual(['TEN']);
  });
});

// ── Cut ───────────────────────────────────────────────────────────────────────

describe('cut then undo', () => {
  it('restores cut tiles', () => {
    add(lane().id, 'DON', 'do', 'ko');
    selectTiles(lane(), 1, 2);
    const p = tilesPayload(piece);
    piece.deleteSelectedSounds();
    expect(names(lane())).toEqual(['DON']);
    piece.undo();
    expect(names(lane())).toEqual(['DON', 'do', 'ko']);
    expect(p.sounds.map((s) => s.name)).toEqual(['do', 'ko']);
  });

  it('restores cut lines', () => {
    add(lane().id, 'DON');
    piece.addLine();
    add(piece.selectedLineId, 'KA');
    selectRows(piece.lines[1].id);
    piece.deleteSelectedLines();
    expect(piece.lines).toHaveLength(1);
    piece.undo();
    expect(piece.lines).toHaveLength(2);
    expect(names(lane(1))).toEqual(['KA']);
  });
});
