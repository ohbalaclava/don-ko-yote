// Cut / copy / paste between the score and the system clipboard. The payloads and
// their readable text are built in `data/clipboard.js`; this module moves them in
// and out of the browser, applies a paste through `piece`, and toasts the outcome.
//
// Two ways in: the toolbar buttons use the async Clipboard API (needs permission
// to read, and only Chromium writes the custom format), while Ctrl+X/C/V arrive as
// `copy` / `cut` / `paste` events whose `clipboardData` carries both formats in
// every browser with no permission at all. `last` covers the gap: a button paste
// that can only read plain text still gets the full payload when the text is the
// one this tab copied.
import { piece } from './data/piece.js';
import {
  DATA_MIME,
  WEB_MIME,
  fromText,
  linesPayload,
  parsePayload,
  payloadSize,
  tilesPayload,
  toText,
} from './data/clipboard.js';
import { taikoLabel } from './data/symbolSets.js';
import { showToast } from './components/Toast.jsx';

/** The last payload this tab copied, with its readable text. */
let last = null;

/** Session state the toolbar reads: Paste shows once something has been copied. */
export const clipboardState = { hasCopied: false };

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const kindWord = (payload) => (payload.kind === 'tiles' ? 'tile' : 'line');

/** True when there is a tile or line selection to copy. */
export function hasSelection() {
  return (
    (piece.selectMode && piece.selection.soundIds.length > 0) ||
    (piece.lineSelectMode && piece.lineSelection.length > 0)
  );
}

/**
 * Builds the payload for the current selection and remembers it.
 * @returns {{ payload: object, text: string }|null}
 */
function capture() {
  const payload =
    piece.selectMode && piece.selection.soundIds.length
      ? tilesPayload(piece)
      : piece.lineSelectMode && piece.lineSelection.length
        ? linesPayload(piece)
        : null;
  if (!payload) return null;
  last = { payload, text: toText(payload) };
  clipboardState.hasCopied = true;
  return last;
}

/** Removes what was just copied — the cut half of a cut. One history entry. */
function removeSelection(payload) {
  if (payload.kind === 'tiles') piece.deleteSelectedSounds();
  else piece.deleteSelectedLines();
}

function toastCopied(payload, cut) {
  showToast(`${cut ? 'Cut' : 'Copied'} ${plural(payloadSize(payload), kindWord(payload))}`);
}

/**
 * Writes a captured payload to the system clipboard: both formats where the
 * browser takes a custom one, else the readable text alone. A failure is not
 * reported: `last` still lets this tab paste it.
 */
async function writeClipboard({ payload, text }) {
  const clip = navigator.clipboard;
  if (!clip) return;
  try {
    if (globalThis.ClipboardItem?.supports?.(WEB_MIME)) {
      await clip.write([
        new ClipboardItem({
          'text/plain': new Blob([text], { type: 'text/plain' }),
          [WEB_MIME]: new Blob([JSON.stringify(payload)], { type: WEB_MIME }),
        }),
      ]);
    } else {
      await clip.writeText(text);
    }
  } catch {
    // Denied or unsupported: an in-tab paste still works from `last`.
  }
}

/**
 * Reads a payload from the system clipboard: the custom format where the browser
 * exposes it, else the plain text — `last` when it is this tab's own copy, else
 * parsed by symbol name. Falls back to `last` when the clipboard cannot be read.
 * @returns {Promise<object|null>}
 */
async function readClipboard() {
  const clip = navigator.clipboard;
  try {
    if (clip?.read) {
      for (const item of await clip.read()) {
        if (item.types.includes(WEB_MIME)) {
          const payload = parsePayload(await (await item.getType(WEB_MIME)).text());
          if (payload) return payload;
        }
        if (item.types.includes('text/plain')) {
          return payloadFromText(await (await item.getType('text/plain')).text());
        }
      }
      return null;
    }
    if (clip?.readText) return payloadFromText(await clip.readText());
  } catch {
    if (last) return last.payload;
    showToast('Allow clipboard access, or use Ctrl+V');
    return undefined;
  }
  return last?.payload ?? null;
}

function payloadFromText(text) {
  if (last && text.trim() === last.text.trim()) return last.payload;
  return fromText(text);
}

/** Copies the selection (toolbar button). */
export async function copySelection() {
  const captured = capture();
  if (!captured) return;
  toastCopied(captured.payload, false);
  await writeClipboard(captured);
}

/** Cuts the selection (toolbar button): copy, then delete — Undo restores it. */
export async function cutSelection() {
  const captured = capture();
  if (!captured) return;
  removeSelection(captured.payload);
  toastCopied(captured.payload, true);
  await writeClipboard(captured);
}

/** Pastes from the system clipboard at the selection (toolbar button). */
export async function pasteHere() {
  const payload = await readClipboard();
  if (payload === undefined) return;
  if (!payload) {
    showToast('Nothing to paste');
    return;
  }
  applyPayload(payload);
}

/**
 * Applies a payload where the user is working: tiles after the last selected tile,
 * else at the selected lane's cursor; rows after the last selected row, else after
 * the selected lane's system. Toasts what happened, naming symbols a drum lacks.
 * @param {object} payload
 */
export function applyPayload(payload) {
  if (payload.time && payload.time !== piece.time) {
    showToast(`Can't paste ${payload.time === 3 ? 'swing' : 'straight'} music into this score`);
    return;
  }
  if (payload.kind === 'tiles') {
    const { lineId, soundIds } = piece.selection;
    // Tiles selected on the selected lane anchor the paste; otherwise it appends.
    const anchored = piece.selectMode && soundIds.length > 0 && lineId === piece.selectedLineId;
    const laneId = anchored ? lineId : piece.selectedLineId;
    if (!laneId) {
      showToast('Select a line to paste into');
      return;
    }
    const after = anchored ? soundIds[soundIds.length - 1] : undefined;
    const taiko = piece.taikoForLane(laneId);
    const { pasted, missing } = piece.pasteSounds(laneId, payload.sounds, after);
    toastPasted(pasted, 'tile', missing.length ? new Map([[taiko, missing]]) : new Map());
  } else {
    const { pasted, missing } = piece.pasteLines(payload.rows, payload.parts);
    toastPasted(pasted, 'line', missing);
  }
}

function toastPasted(pasted, word, missing) {
  const gaps = [...missing].map(
    ([taiko, names]) => `${taikoLabel(taiko)} has no ${names.join(', ')}`
  );
  if (!pasted) showToast(gaps.length ? gaps.join('; ') : 'Nothing to paste');
  else showToast([`Pasted ${plural(pasted, word)}`, ...gaps].join(' — '));
}

/**
 * Handles a document `copy` / `cut` event (Ctrl+C / Ctrl+X) when there is a tile
 * or line selection. The caller decides whether the event is the score's at all.
 * @param {ClipboardEvent} e
 * @returns {boolean} True when handled (default prevented).
 */
export function handleCopyEvent(e) {
  if (!hasSelection() || !e.clipboardData) return false;
  const captured = capture();
  if (!captured) return false;
  e.preventDefault();
  e.clipboardData.setData('text/plain', captured.text);
  e.clipboardData.setData(DATA_MIME, JSON.stringify(captured.payload));
  if (e.type === 'cut') removeSelection(captured.payload);
  toastCopied(captured.payload, e.type === 'cut');
  return true;
}

/**
 * Handles a document `paste` event (Ctrl+V): the custom format when present, else
 * the plain text.
 * @param {ClipboardEvent} e
 * @returns {boolean} True when handled.
 */
export function handlePasteEvent(e) {
  const data = e.clipboardData;
  if (!data) return false;
  const payload =
    parsePayload(data.getData(DATA_MIME)) ?? payloadFromText(data.getData('text/plain'));
  if (!payload) return false;
  e.preventDefault();
  applyPayload(payload);
  return true;
}
