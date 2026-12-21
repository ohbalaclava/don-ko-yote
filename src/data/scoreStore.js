import m from 'mithril';
import { db } from '../db.js';
import { piece, lastLaneId, FORMAT } from './piece.js';
import { migrateScore, legacyMirror } from './migrate.js';
import { history } from './history.js';
import { anim } from '../anim.js';
import { patternStore } from './patterns.js';
import { player } from '../audio/player.js';
import { VERSION } from '../version.js';

/**
 * Applies a loaded score's parts, sets and lines to the piece, migrating any
 * pre-3.0 shape on the way in (see migrateScore). The caller has already applied
 * the scalar fields via piece.loadFromData.
 * @param {object} score
 */
function applyScoreContent(score) {
  const { parts, sets, lines } = migrateScore(score);
  piece.parts = parts;
  piece.sets = sets;
  piece.lines = lines;
  piece._touch();
  piece.selectedLineId = lastLaneId(piece.lines);
}

let autosaveTimer = null;

// Id of the score whose deletion unlinked the current piece (piece.id cleared in
// delete()); lets restoreScore re-link the piece on undo instead of leaving the
// next save to create a duplicate record.
let unlinkedId = null;

function snapshot() {
  return {
    ...piece._snapshot(), // all persisted scalar fields + lines
    id: piece.id || undefined,
    title: piece.title || 'Untitled',
    savedAt: Date.now(),
    patterns: patternStore.items,
  };
}

export const scoreStore = {
  items: [],
  autosaveData: null,
  // True when the current piece has edits not persisted to a named saved score.
  // Used to confirm before discarding the piece (new / load / import).
  dirty: false,

  /**
   * Initialises autosave on startup: reads any existing autosave from the
   * kv store and patches history.push to debounce writes after every mutation.
   */
  init() {
    db.kv.get('autosave').then((data) => {
      if (data) {
        scoreStore.autosaveData = data;
        m.redraw();
      }
    });

    const origPush = history.push.bind(history);
    history.push = (state) => {
      origPush(state);
      scoreStore.dirty = true;
      clearTimeout(autosaveTimer);
      // snapshot() captures piece.id and patternStore.items; the `state`
      // argument is piece._snapshot() which omits both.
      autosaveTimer = setTimeout(() => {
        db.kv.set('autosave', snapshot());
      }, 2000);
    };
  },

  async load() {
    scoreStore.items = await db.scores.all();
    m.redraw();
  },

  /** Marks the current piece as having no unsaved changes (after new / save / load). */
  markClean() {
    scoreStore.dirty = false;
  },

  /**
   * Guards an action that would discard the current piece. Returns true when it
   * is safe to proceed — either there are no unsaved changes, or the user
   * confirmed discarding them. Returns false to abort.
   * @returns {boolean}
   */
  confirmDiscard() {
    if (!scoreStore.dirty) return true;
    return window.confirm('You have unsaved changes that will be lost. Continue?');
  },

  /**
   * Re-instates a previously discarded autosave snapshot (undo for the home-screen
   * "Discard" action): restores the in-memory cache and rewrites the kv row.
   * @param {object} data - The snapshot captured before clearAutosave().
   */
  restoreAutosave(data) {
    if (!data) return;
    scoreStore.autosaveData = data;
    db.kv.set('autosave', data);
    m.redraw();
  },

  /** Cancels any pending debounce, clears the in-memory cache, and deletes the kv row. */
  clearAutosave() {
    clearTimeout(autosaveTimer);
    autosaveTimer = null;
    scoreStore.autosaveData = null;
    db.kv.delete('autosave');
  },

  /**
   * Restores the piece from the in-memory autosave snapshot, then clears the slot.
   * Preserves piece.id so a subsequent explicit save updates the original named record.
   */
  loadAutosave() {
    const score = scoreStore.autosaveData;
    if (!score) return;
    player.stop();
    piece.id = score.id ?? null;
    piece.loadFromData(score);
    applyScoreContent(score);
    patternStore.setItems(score.patterns ?? []);
    anim.sync(piece.lines, { animate: false });
    history.reset(piece._snapshot());
    // Recovered work that was never saved to a named score — guard it.
    scoreStore.dirty = true;
    m.redraw();
  },

  async save() {
    scoreStore.clearAutosave();
    const record = await db.scores.save(snapshot());
    piece.id = record.id;
    scoreStore.dirty = false;
    scoreStore.items = await db.scores.all();
    m.redraw();
  },

  /**
   * Loads a saved score by id, fully replacing all piece state and undo history.
   * @param {string} id
   */
  async loadScore(id) {
    scoreStore.clearAutosave();
    player.stop();
    const score = await db.scores.get(id);
    if (!score) return;
    piece.id = score.id;
    piece.loadFromData(score);
    applyScoreContent(score);
    patternStore.setItems(score.patterns ?? []);
    anim.sync(piece.lines, { animate: false });
    history.reset(piece._snapshot());
    scoreStore.dirty = false;
    scoreStore.items = await db.scores.all();
    m.redraw();
  },

  /**
   * Deletes a saved score. If the current piece matches this id, clears piece.id
   * so a subsequent save creates a new record rather than trying to update the deleted one.
   * @param {string} id
   */
  async delete(id) {
    await db.scores.delete(id);
    if (piece.id === id) {
      piece.id = null;
      unlinkedId = id;
    }
    scoreStore.items = scoreStore.items.filter((s) => s.id !== id);
    m.redraw();
  },

  /**
   * Re-saves a deleted score record (undo for the delete action). The record
   * keeps its original id, so db.scores.save upserts it back in place. If the
   * deletion had unlinked the current piece, re-links it so the next save
   * updates the restored record rather than creating a duplicate.
   * @param {object} record - The full score record captured before delete().
   */
  async restoreScore(record) {
    await db.scores.save(record);
    if (piece.id === null && record.id === unlinkedId) {
      piece.id = record.id;
      unlinkedId = null;
    }
    scoreStore.items = await db.scores.all();
    m.redraw();
  },

  /**
   * Downloads the current score as a JSON file, stripping the internal database
   * id. Each system also carries part 0's sounds as a legacy `sounds` array
   * (see legacyMirror) so a pre-3.0 app can still read the primary part.
   */
  exportJson() {
    const { id: _id, ...data } = snapshot();
    data.format = FORMAT;
    data.lines = legacyMirror(data.lines, piece.symbolSet);
    const blob = new Blob([JSON.stringify({ appVersion: VERSION, ...data }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${piece.title || 'score'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  },

  /**
   * Loads a bundled example score (see examples.js) as an unsaved import, so the
   * user's first save makes their own copy and the example stays pristine.
   * @param {{ load: () => Promise<{ default: object }> }} example
   */
  async loadExample(example) {
    const mod = await example.load();
    // The piece takes ownership of what it is given, and the module is shared.
    scoreStore.importData(structuredClone(mod.default));
  },

  /**
   * Loads a score from a JSON string into the current piece without saving it.
   * Resets undo history. piece.id is cleared so the first save creates a new record.
   * @param {string} text
   */
  importJson(text) {
    scoreStore.importData(JSON.parse(text));
  },

  /**
   * Loads a parsed score into the current piece without saving it: the shared
   * body of a file import and an example load. Resets undo history; piece.id is
   * cleared so the first save creates a new record.
   * @param {object} data - An exported score.
   */
  importData(data) {
    scoreStore.clearAutosave();
    player.stop();
    piece.id = null;
    piece.loadFromData(data);
    if (Array.isArray(data.lines) && data.lines.length) {
      applyScoreContent(data);
    } else {
      // Nothing to import: the current lines stay, but must be re-laned for the
      // imported part list.
      piece._normaliseSystems();
      piece._touch();
    }
    patternStore.setItems(data.patterns ?? []);
    anim.sync(piece.lines, { animate: false });
    history.reset(piece._snapshot());
    // Imported content is not yet saved to a named score — guard it.
    scoreStore.dirty = true;
    m.redraw();
  },
};
