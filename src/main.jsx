import './app.css';
import m from 'mithril';
import { Header } from './components/Header.jsx';
import { Watermark } from './components/Watermark.jsx';
import { Score } from './components/Score.jsx';
import { Palette } from './components/Palette.jsx';
import { SettingsModal } from './components/SettingsModal.jsx';
import { ScoreSettingsModal } from './components/ScoreSettingsModal.jsx';
import { MetronomeSettingsModal } from './components/MetronomeSettingsModal.jsx';
import { MenuSheet } from './components/MenuSheet.jsx';
import { ExportSheet } from './components/ExportSheet.jsx';
import { ImportSheet } from './components/ImportSheet.jsx';
import { NewScoreSheet } from './components/NewScoreSheet.jsx';
import { LoadScoreSheet } from './components/LoadScoreSheet.jsx';
import { ExamplesSheet } from './components/ExamplesSheet.jsx';
import { HelpSheet } from './components/HelpSheet.jsx';
import { Toast, showToast } from './components/Toast.jsx';
import { JiuchiPatternsSheet } from './components/JiuchiPatternsSheet.jsx';
import { PartSheet, isPartSheetOpen, closePartSheet } from './components/PartSheet.jsx';
import { patternStore } from './data/patterns.js';
import { scoreStore } from './data/scoreStore.js';
import { piece, isSoundLine, findLane, laneFor, lanesOf } from './data/piece.js';
import { settings } from './data/settings.js';
import { player } from './audio/player.js';
import { feedbackSound, feedbackClick } from './audio/feedback.js';
import { ensureEditTargetVisible } from './scroll.js';
import { VERSION } from './version.js';
import { handleCopyEvent, handlePasteEvent } from './clipboardActions.js';

scoreStore.init();
scoreStore.load();
settings.load();

// A thrown error used to be invisible on a phone: Mithril abandons the redraw, so
// the symptom is a row that simply stops being drawn, with no console to say why.
// Surface the message instead.
//
// Two constraints: the toast must not be raised from inside the throwing stack
// (showToast redraws, and redrawing a broken view would throw again), hence the
// setTimeout; and a view that throws on every redraw must not toast on every
// redraw, hence the same-message cooldown.
const ERROR_COOLDOWN_MS = 10000;
let lastError = { message: null, at: 0 };

/** @param {string} message */
function reportError(message) {
  const now = Date.now();
  if (message === lastError.message && now - lastError.at < ERROR_COOLDOWN_MS) return;
  lastError = { message, at: now };
  setTimeout(() => showToast(`Error: ${message}`, { duration: ERROR_COOLDOWN_MS }), 0);
}

window.addEventListener('error', (e) => reportError(e.message || 'something broke'));
window.addEventListener('unhandledrejection', (e) =>
  reportError(e.reason?.message || String(e.reason ?? 'promise rejected'))
);

function App() {
  let scoreActive = false;
  let settingsOpen = false;
  let scoreSettingsOpen = false;
  let metronomeSettingsOpen = false;
  let menuOpen = false;
  let exportSheetOpen = false;
  let importSheetOpen = false;
  let newScoreOpen = false;
  let loadScoreOpen = false;
  let examplesOpen = false;
  let helpOpen = false;
  let jiuchiPatternsOpen = false;

  /**
   * Opens a file picker for JSON import and loads the selected score.
   * @param {(() => void) | undefined} onImported - Called after the score is loaded.
   */
  function openImportJson(onImported) {
    if (!scoreStore.confirmDiscard()) return;
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (file) {
        scoreStore.importJson(await file.text());
        onImported?.();
        m.redraw();
      }
    };
    input.click();
  }

  /** Opens a file picker for JSON import and merges patterns into the store. */
  function openImportPatterns() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = e.target.files[0];
      if (file) await patternStore.importJson(await file.text());
    };
    input.click();
  }

  // ── Keyboard shortcuts (desktop) ───────────────────────────────────────────
  // All shortcuts live here so they can see which sheets are open: single-key
  // shortcuts (Space, letters, arrows…) must go dead while a sheet is up, and
  // Escape must close the topmost sheet before touching score state.

  function anySheetOpen() {
    return (
      settingsOpen ||
      scoreSettingsOpen ||
      metronomeSettingsOpen ||
      menuOpen ||
      exportSheetOpen ||
      importSheetOpen ||
      newScoreOpen ||
      loadScoreOpen ||
      examplesOpen ||
      helpOpen ||
      jiuchiPatternsOpen ||
      // Opened from a part badge in the score, so its flag lives in the sheet's
      // own module rather than here.
      isPartSheetOpen()
    );
  }

  /** Closes the topmost open sheet. Returns true when one was closed. */
  function closeTopSheet() {
    if (isPartSheetOpen()) closePartSheet();
    else if (jiuchiPatternsOpen) jiuchiPatternsOpen = false;
    else if (helpOpen) helpOpen = false;
    else if (loadScoreOpen) loadScoreOpen = false;
    else if (examplesOpen) examplesOpen = false;
    else if (newScoreOpen) newScoreOpen = false;
    else if (importSheetOpen) importSheetOpen = false;
    else if (exportSheetOpen) exportSheetOpen = false;
    else if (menuOpen) menuOpen = false;
    else if (metronomeSettingsOpen) metronomeSettingsOpen = false;
    else if (scoreSettingsOpen) scoreSettingsOpen = false;
    else if (settingsOpen) settingsOpen = false;
    else return false;
    return true;
  }

  /** Nudges the tempo by `delta` BPM, clamped to the stepper's 20–400 range. */
  function nudgeBpm(delta) {
    piece.setBpm(Math.min(400, Math.max(20, (piece.bpm || 120) + delta)));
  }

  function handleKeydown(e) {
    const tag = document.activeElement?.tagName;
    const inField = tag === 'INPUT' || tag === 'TEXTAREA';

    if (e.key === 'Escape') {
      if (inField) {
        document.activeElement.blur();
        return;
      }
      if (closeTopSheet()) {
        e.preventDefault();
        m.redraw();
        return;
      }
      if (scoreActive) {
        if (piece.editingTile) {
          e.preventDefault();
          piece.setEditingTile(null);
        } else if (piece.selectMode) {
          e.preventDefault();
          piece.toggleSelectMode();
        } else if (piece.lineSelectMode) {
          e.preventDefault();
          piece.toggleLineSelectMode();
        }
      }
      return;
    }

    if (inField) return;

    if (e.ctrlKey || e.metaKey) {
      if (e.key === 's') {
        e.preventDefault();
        scoreStore.save();
      } else if (e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        piece.undo();
      } else if (e.key === 'y' || (e.key === 'z' && e.shiftKey)) {
        e.preventDefault();
        piece.redo();
      } else if (e.key === 'd' && scoreActive && !anySheetOpen()) {
        e.preventDefault();
        if (piece.lineSelectMode && piece.lineSelection.length > 0) {
          piece.duplicateSelectedLines();
        } else if (!piece.selectMode && piece.selectedLineId) {
          piece.duplicateLine(piece.selectedLineId);
        }
      }
      return;
    }

    // Single-key shortcuts only apply in the score view with no sheet open.
    if (!scoreActive || anySheetOpen()) return;
    // Alt is left to the browser (Alt+← is Back) except Alt+↑/↓, the part step.
    if (e.altKey && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;

    if (e.key === '?') {
      e.preventDefault();
      helpOpen = true;
      m.redraw();
      return;
    }

    if (e.key === ' ') {
      e.preventDefault(); // stop the page scrolling
      if (e.shiftKey) {
        const found = findLane(piece.lines, piece.selectedLineId);
        if (found) {
          // A one-lane system, so only the selected part's lane sounds.
          const solo = { id: found.system.id, lanes: [found.lane] };
          player.toggleScope(piece, [solo], { type: 'line', id: found.lane.id });
        }
      } else if (player.playing) {
        player.stop(); // Space stops whatever is playing, scoped previews included
      } else {
        player.toggleAll(piece);
      }
      m.redraw();
      return;
    }

    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      // Delete the tile selection when there is one, else the last sound of
      // the selected line (typewriter-style). Undo stays on Ctrl+Z.
      if (piece.selectMode && piece.selection.soundIds.length > 0) {
        piece.deleteSelectedSounds();
      } else if (!piece.selectMode && !piece.lineSelectMode) {
        const lane = findLane(piece.lines, piece.selectedLineId)?.lane;
        const last = lane?.sounds.at(-1);
        if (last) piece.removeSound(lane.id, last.id);
      }
      return;
    }

    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault(); // stop the page scrolling
      // Alt+Up/Down steps across the parts of one system — the same beats on the
      // drum above or below — leaving the row alone.
      if (e.altKey) {
        const found = findLane(piece.lines, piece.selectedLineId);
        if (!found) return;
        const lanes = lanesOf(found.system);
        const next = found.laneIdx + (e.key === 'ArrowUp' ? -1 : 1);
        if (next < 0 || next >= lanes.length) return;
        piece.selectLine(lanes[next].id);
        document
          .querySelector(`[data-line-id="${lanes[next].id}"]`)
          ?.scrollIntoView({ block: 'nearest' });
        return;
      }
      // Up/Down walks systems within the selected part, so the cursor stays on one
      // drum; a part-less jiuchi definition row contributes its single lane.
      const partId = piece.selectedPartId;
      const soundLines = piece.lines
        .filter(isSoundLine)
        .map((row) => laneFor(row, partId) ?? lanesOf(row)[0])
        .filter(Boolean);
      if (soundLines.length === 0) return;
      const idx = soundLines.findIndex((l) => l.id === piece.selectedLineId);
      const next =
        e.key === 'ArrowUp'
          ? Math.max(0, idx - 1)
          : idx === -1
            ? 0
            : Math.min(soundLines.length - 1, idx + 1);
      piece.selectLine(soundLines[next].id);
      document
        .querySelector(`[data-line-id="${soundLines[next].id}"]`)
        ?.scrollIntoView({ block: 'nearest' });
      return;
    }

    if (e.key === 'Enter') {
      if (piece.selectMode || piece.lineSelectMode) return;
      e.preventDefault();
      piece.addLine();
      return;
    }

    if (e.key === '+' || e.key === '=') {
      nudgeBpm(5);
      return;
    }
    if (e.key === '-') {
      nudgeBpm(-5);
      return;
    }

    // Sound entry: type the kuchi shoga. A letter adds the first symbol in the
    // active set whose name starts with it; '.' adds a rest, like palette taps.
    if (piece.selectMode || piece.lineSelectMode || !piece.selectedLineId) return;
    if (e.key === '.') {
      e.preventDefault();
      feedbackClick('tap');
      piece.addSound(piece.selectedLineId, { name: '—', duration: piece.time, implicit: true });
      ensureEditTargetVisible();
      return;
    }
    if (/^[a-z]$/i.test(e.key)) {
      const k = e.key.toLowerCase();
      const sym = piece.activeSymbolSet.symbols.find((s) => s.name[0].toLowerCase() === k);
      if (sym) {
        e.preventDefault();
        feedbackSound(sym);
        piece.addSound(piece.selectedLineId, sym);
        ensureEditTargetVisible();
      }
    }
  }

  document.addEventListener('keydown', handleKeydown);

  /**
   * Whether a clipboard event belongs to the score rather than to text: only in
   * the score view with no sheet open, and never while a field has focus or the
   * user has selected page text — those keep the browser's own copy and paste.
   */
  function clipboardIsScores() {
    const el = document.activeElement;
    const inField = el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || el?.isContentEditable;
    return scoreActive && !anySheetOpen() && !inField && !window.getSelection()?.toString();
  }

  document.addEventListener('copy', (e) => clipboardIsScores() && handleCopyEvent(e));
  document.addEventListener('cut', (e) => clipboardIsScores() && handleCopyEvent(e));
  document.addEventListener('paste', (e) => clipboardIsScores() && handlePasteEvent(e));

  return {
    view() {
      if (!scoreActive) {
        return m('div', { class: 'flex flex-col h-dvh items-center justify-center p-8' }, [
          m(Watermark),
          m(
            'button',
            {
              class:
                'absolute top-4 right-4 w-9 h-9 flex items-center justify-center rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800',
              onclick: () => {
                settingsOpen = true;
                m.redraw();
              },
              title: 'App settings',
            },
            m('img', {
              src: '/assets/image/app-settings.png',
              alt: '',
              class: 'w-[1.25rem] h-[1.25rem] dark:invert',
              'aria-hidden': 'true',
            })
          ),
          m('div', { class: 'flex flex-col items-center gap-2 mb-10' }, [
            m('img', {
              src: '/mitsudomoe-badge.svg',
              class: 'w-20 h-20 mb-2',
              'aria-hidden': 'true',
            }),
            m('h1', { class: 'text-3xl font-bold dark:text-white' }, 'kuchi·shoga'),
            m('p', { class: 'text-sm text-gray-500 dark:text-gray-400' }, 'Taiko composition'),
          ]),
          m('div', { class: 'flex flex-col w-full max-w-xs gap-3' }, [
            m(
              'button',
              {
                class:
                  'w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-base font-semibold',
                onclick: () => {
                  newScoreOpen = true;
                  m.redraw();
                },
              },
              'New score'
            ),
            m(
              'button',
              {
                class:
                  'w-full py-3 rounded-xl bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white text-base font-semibold',
                onclick: () => {
                  loadScoreOpen = true;
                  m.redraw();
                },
              },
              'Load score'
            ),
            m(
              'button',
              {
                class:
                  'w-full py-3 rounded-xl bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white text-base font-semibold',
                onclick: () =>
                  openImportJson(() => {
                    scoreActive = true;
                  }),
              },
              'Import score'
            ),
            m(
              'button',
              {
                class:
                  'w-full py-3 rounded-xl bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-800 dark:text-white text-base font-semibold',
                onclick: () => {
                  examplesOpen = true;
                  m.redraw();
                },
              },
              'Examples'
            ),
            scoreStore.autosaveData
              ? m(
                  'div',
                  {
                    class:
                      'mt-2 rounded-xl border border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950 p-3',
                  },
                  [
                    m(
                      'p',
                      { class: 'text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1' },
                      'Unsaved work found'
                    ),
                    m('p', { class: 'text-xs text-amber-600 dark:text-amber-500 mb-2 truncate' }, [
                      scoreStore.autosaveData.title || 'Untitled',
                      ' — ',
                      new Date(scoreStore.autosaveData.savedAt).toLocaleString(undefined, {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      }),
                    ]),
                    m('div', { class: 'flex gap-2' }, [
                      m(
                        'button',
                        {
                          class:
                            'flex-1 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-white text-sm font-semibold',
                          onclick: () => {
                            scoreStore.loadAutosave();
                            scoreActive = true;
                            m.redraw();
                          },
                        },
                        'Continue'
                      ),
                      m(
                        'button',
                        {
                          class:
                            'py-2 px-3 rounded-lg border border-amber-400 dark:border-amber-600 text-amber-700 dark:text-amber-400 text-sm font-medium hover:bg-amber-100 dark:hover:bg-amber-900',
                          onclick: () => {
                            // Reversible via the toast, so no blocking confirm.
                            const data = scoreStore.autosaveData;
                            scoreStore.clearAutosave();
                            showToast('Unsaved work discarded', {
                              actionLabel: 'Undo',
                              onAction: () => scoreStore.restoreAutosave(data),
                            });
                          },
                        },
                        'Discard'
                      ),
                    ]),
                  ]
                )
              : null,
          ]),
          newScoreOpen
            ? m(NewScoreSheet, {
                onClose: () => {
                  newScoreOpen = false;
                  m.redraw();
                },
                onCreated: () => {
                  scoreStore.clearAutosave();
                  scoreActive = true;
                },
              })
            : null,
          loadScoreOpen
            ? m(LoadScoreSheet, {
                onClose: () => {
                  loadScoreOpen = false;
                  m.redraw();
                },
                onLoaded: () => {
                  scoreActive = true;
                },
              })
            : null,
          examplesOpen
            ? m(ExamplesSheet, {
                onClose: () => {
                  examplesOpen = false;
                  m.redraw();
                },
                onLoaded: () => {
                  scoreActive = true;
                },
              })
            : null,
          settingsOpen
            ? m(SettingsModal, {
                onClose: () => {
                  settingsOpen = false;
                  m.redraw();
                },
              })
            : null,
          m('p', { class: 'absolute bottom-3 text-xs text-gray-400 dark:text-gray-500' }, [
            'v',
            VERSION,
          ]),
          m(Toast),
        ]);
      }

      return m('div', { class: `flex flex-col h-dvh ${piece.selectMode ? 'select-mode' : ''}` }, [
        m(Watermark),
        m(Header, {
          onSave: () => scoreStore.save(),
          onOpenScoreSettings: () => {
            scoreSettingsOpen = true;
          },
          onOpenMetronomeSettings: () => {
            metronomeSettingsOpen = true;
          },
          onOpenMenu: () => {
            menuOpen = true;
          },
        }),
        m(Score),
        m(Palette, {
          onOpenJiuchiPatterns: () => {
            jiuchiPatternsOpen = true;
            m.redraw();
          },
        }),
        settingsOpen
          ? m(SettingsModal, {
              onClose: () => {
                settingsOpen = false;
                m.redraw();
              },
            })
          : null,
        scoreSettingsOpen
          ? m(ScoreSettingsModal, {
              onClose: () => {
                scoreSettingsOpen = false;
                m.redraw();
              },
            })
          : null,
        metronomeSettingsOpen
          ? m(MetronomeSettingsModal, {
              onClose: () => {
                metronomeSettingsOpen = false;
                m.redraw();
              },
            })
          : null,
        menuOpen
          ? m(MenuSheet, {
              onClose: () => {
                menuOpen = false;
                m.redraw();
              },
              onNew: () => {
                newScoreOpen = true;
              },
              onLoad: () => {
                loadScoreOpen = true;
              },
              onExport: () => {
                exportSheetOpen = true;
                m.redraw();
              },
              onImport: () => {
                importSheetOpen = true;
                m.redraw();
              },
              onAppSettings: () => {
                settingsOpen = true;
              },
              onClear: () => {
                // Undoable via history, so no blocking confirm.
                player.stop();
                piece.clearLines();
                showToast('Score cleared', {
                  actionLabel: 'Undo',
                  onAction: () => piece.undo(),
                });
              },
              onHelp: () => {
                helpOpen = true;
              },
            })
          : null,
        exportSheetOpen
          ? m(ExportSheet, {
              onClose: () => {
                exportSheetOpen = false;
                m.redraw();
              },
              onExportJson: () => scoreStore.exportJson(),
              onExportPatterns: () => patternStore.exportJson(),
            })
          : null,
        importSheetOpen
          ? m(ImportSheet, {
              onClose: () => {
                importSheetOpen = false;
                m.redraw();
              },
              onImportScore: () => openImportJson(),
              onImportPatterns: () => openImportPatterns(),
            })
          : null,
        newScoreOpen
          ? m(NewScoreSheet, {
              onClose: () => {
                newScoreOpen = false;
                m.redraw();
              },
              onCreated: () => {
                scoreStore.clearAutosave();
              },
            })
          : null,
        loadScoreOpen
          ? m(LoadScoreSheet, {
              onClose: () => {
                loadScoreOpen = false;
                m.redraw();
              },
            })
          : null,
        helpOpen
          ? m(HelpSheet, {
              onClose: () => {
                helpOpen = false;
                m.redraw();
              },
            })
          : null,
        jiuchiPatternsOpen
          ? m(JiuchiPatternsSheet, {
              onClose: () => {
                jiuchiPatternsOpen = false;
                m.redraw();
              },
            })
          : null,
        m(PartSheet),
        m(Toast),
      ]);
    },
  };
}

m.mount(document.body, App);
