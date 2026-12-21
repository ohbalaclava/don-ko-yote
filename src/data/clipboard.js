// What cut / copy / paste put on the system clipboard, and how it is read back.
// Pure: builds and parses payloads; `piece.pasteSounds` / `pasteLines` apply them
// and `src/clipboardActions.js` talks to the browser.
import { findLane, lanesOf, jiuchiSectionSpan } from './piece.js';

/** Payload marker, so pasting foreign JSON is never mistaken for a score. */
export const APP = 'kuchishoga';

/** Custom clipboard format for a `copy` event's `clipboardData`. */
export const DATA_MIME = 'application/x-kuchishoga+json';

/** The same format for the async Clipboard API, which requires the `web ` prefix. */
export const WEB_MIME = `web ${DATA_MIME}`;

/** Repeat suffix in the readable text: `DON do ko ×3`. */
const REPEAT_RE = /\s+×(\d+)$/;

/** `Name: DON do ko` — one lane of an ensemble system. Sound names hold no colon. */
const LABEL_RE = /^([^:]+):\s*(.*)$/;

const partsOf = (piece) =>
  piece.parts.map((p) => ({ id: p.id, taiko: p.taiko, name: p.name || '' }));

/**
 * The tile selection as a clipboard payload: the selected sounds in lane order,
 * ids stripped. The first sound's `gap` (where the run sat) is dropped; later ones
 * are kept, being the timing between a set lane's strikes.
 * @param {object} piece
 * @returns {object|null} Null when nothing is selected.
 */
export function tilesPayload(piece) {
  const { lineId, soundIds } = piece.selection;
  const lane = findLane(piece.lines, lineId)?.lane;
  if (!lane || !soundIds.length) return null;
  const ids = new Set(soundIds);
  const sounds = lane.sounds
    .filter((s) => ids.has(s.id))
    .map(({ id: _id, ...s }) => structuredClone(s));
  if (!sounds.length) return null;
  delete sounds[0].gap;
  return { app: APP, kind: 'tiles', time: piece.time, parts: partsOf(piece), sounds };
}

/**
 * The line selection as a clipboard payload: the selected rows in score order,
 * deep-copied. A selected jiuchi-section marker brings its definition rows (a
 * marker alone is an empty section), and a block-repeat survives only when every
 * row it repeats is copied too, since its `lineIds` would otherwise dangle.
 * @param {object} piece
 * @returns {object|null} Null when nothing is selected.
 */
export function linesPayload(piece) {
  const selected = new Set(piece.lineSelection);
  if (!selected.size) return null;
  piece.lines.forEach((row, i) => {
    if (row.type !== 'jiuchi-section' || !selected.has(row.id)) return;
    const [start, end] = jiuchiSectionSpan(piece.lines, i);
    for (let j = start; j <= end; j++) selected.add(piece.lines[j].id);
  });
  const rows = piece.lines.filter((row) => selected.has(row.id));
  const kept = rows.filter(
    (row) => row.type !== 'block-repeat' || row.lineIds.every((id) => selected.has(id))
  );
  if (!kept.length) return null;
  return {
    app: APP,
    kind: 'lines',
    time: piece.time,
    parts: partsOf(piece),
    rows: structuredClone(kept),
  };
}

const names = (sounds) => sounds.map((s) => s.name).join(' ');

/**
 * The readable form of a payload — what lands in a chat or a document. Tiles are
 * their names; rows are one line per system (`# heading`, `> note`, `---`), an
 * ensemble system as one `Name: …` line per lane with a blank line after it. A
 * line's repeat is a trailing `×N`; markers are bracketed, and skipped on the way
 * back in (`fromText`).
 * @param {object} payload
 * @returns {string}
 */
export function toText(payload) {
  if (payload.kind === 'tiles') return names(payload.sounds);
  const partName = (id) => {
    const part = payload.parts.find((p) => p.id === id);
    return part ? part.name || part.taiko : 'Jiuchi';
  };
  const out = [];
  for (const row of payload.rows) {
    if (row.type === 'heading') out.push(`# ${row.text}`);
    else if (row.type === 'note') out.push(`> ${row.text}`);
    else if (row.type === 'divider') out.push('---');
    else if (row.type === 'block-repeat') out.push(`[repeat ×${row.count}]`);
    else if (row.type === 'jiuchi-section') out.push(`[jiuchi: ${row.taiko}]`);
    else {
      const lanes = lanesOf(row);
      const rep = row.repeat > 1 ? ` ×${row.repeat}` : '';
      if (lanes.length === 1) out.push(names(lanes[0].sounds) + rep);
      else {
        lanes.forEach((lane, i) =>
          out.push(`${partName(lane.partId)}: ${names(lane.sounds)}${i === 0 ? rep : ''}`)
        );
        out.push('');
      }
    }
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out.join('\n');
}

let textIds = 0;
const textId = () => `clip-${++textIds}`;
const nameSounds = (str) =>
  str
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((name) => ({ name }));

/**
 * Parses readable text (`toText`'s form, or typed by hand) into a payload whose
 * sounds carry only a name; `resolveSounds` fills in the rest from the target
 * drum. A single line of music is tiles; anything more is rows — one system per
 * unlabelled line, or per run of `Name: …` lines (one lane each, mapped to parts
 * by position). Bracketed marker lines are skipped.
 * @param {string} text
 * @returns {object|null} Null when the text holds nothing to paste.
 */
export function fromText(text) {
  const lines = String(text ?? '')
    .split(/\r?\n/)
    .map((l) => l.trim());
  const content = lines.filter(Boolean);
  if (!content.length) return null;
  const isRowSyntax = (l) =>
    l.startsWith('#') || l.startsWith('>') || l === '---' || l.startsWith('[') || LABEL_RE.test(l);
  if (content.length === 1 && !isRowSyntax(content[0])) {
    const sounds = nameSounds(content[0].replace(REPEAT_RE, ''));
    return sounds.length ? { app: APP, kind: 'tiles', parts: [], sounds } : null;
  }

  const rows = [];
  let group = null; // the system `Name: …` lines are accumulating into
  for (const line of lines) {
    if (!line) {
      group = null;
      continue;
    }
    const repeat = Number(line.match(REPEAT_RE)?.[1] ?? 0);
    const body = line.replace(REPEAT_RE, '');
    if (body.startsWith('[')) {
      group = null;
    } else if (body.startsWith('#')) {
      group = null;
      rows.push({ id: textId(), type: 'heading', text: body.replace(/^#+\s*/, '') });
    } else if (body.startsWith('>')) {
      group = null;
      rows.push({ id: textId(), type: 'note', text: body.replace(/^>\s*/, '') });
    } else if (body === '---') {
      group = null;
      rows.push({ id: textId(), type: 'divider' });
    } else {
      const label = body.match(LABEL_RE);
      const lane = { id: textId(), partId: null, sounds: nameSounds(label ? label[2] : body) };
      if (label && group) {
        group.lanes.push(lane);
      } else {
        const system = { id: textId(), lanes: [lane], ...(repeat > 1 && { repeat }) };
        rows.push(system);
        group = label ? system : null;
      }
    }
  }
  return rows.length ? { app: APP, kind: 'lines', parts: [], rows } : null;
}

/**
 * Reads a payload back from clipboard JSON, rejecting anything that is not ours.
 * @param {string} json
 * @returns {object|null}
 */
export function parsePayload(json) {
  try {
    const data = JSON.parse(json);
    if (data?.app !== APP) return null;
    if (data.kind === 'tiles' && Array.isArray(data.sounds)) return data;
    if (data.kind === 'lines' && Array.isArray(data.rows)) return data;
  } catch {
    // Not JSON: the caller falls back to the text.
  }
  return null;
}

/** Number of tiles, or of rows other than repeat markers, in a payload — for toasts. */
export function payloadSize(payload) {
  return payload.kind === 'tiles'
    ? payload.sounds.length
    : payload.rows.filter((r) => r.type !== 'block-repeat').length;
}
