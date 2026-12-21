import m from 'mithril';
import Sortable from 'sortablejs';
import { piece, markerDepth, lineDepth, singleLineRepeatMap, findLane } from '../data/piece.js';
import { history } from '../data/history.js';
import { player } from '../audio/player.js';
import { voice } from '../audio/engine.js';
import { feedbackClick } from '../audio/feedback.js';
import { patternStore } from '../data/patterns.js';
import { System } from './System.jsx';
import { SectionHeading } from './SectionHeading.jsx';
import { NoteRow } from './NoteRow.jsx';
import { BlockRepeatRow } from './BlockRepeatRow.jsx';
import { DividerRow } from './DividerRow.jsx';
import { JiuchiSectionRow } from './JiuchiSectionRow.jsx';
import { AddRowActions } from './AddRowActions.jsx';
import { clipboardState, copySelection, cutSelection, pasteHere } from '../clipboardActions.js';

// Taikos whose samples have already been asked for, so the per-redraw check is a
// string compare. loadSamples is itself memoised - this only avoids rescanning
// the lines and re-calling it 60 times a second while the playhead redraws.
let warmedTaikos = '';

/**
 * Decodes the samples for every taiko this score can sound with. Fire-and-forget:
 * loadSamples is memoised, so play()'s own await resolves instantly once this has
 * warmed the cache, and decodeAudioData works on the suspended context without a
 * user gesture.
 */
function warmSamples() {
  const taikos = piece.taikosInUse();
  const key = taikos.join('|');
  if (key === warmedTaikos) return;
  warmedTaikos = key;
  for (const taiko of taikos) voice.preload(taiko);
}

const CLIP_BTN =
  'text-xs font-semibold rounded px-2 py-1 border border-gray-400 dark:border-gray-500 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700';

/** Paste, shown once something has been copied this session. */
function pasteButton() {
  if (!clipboardState.hasCopied) return null;
  return m('button', { class: CLIP_BTN, onclick: pasteHere, title: 'Paste (Ctrl+V)' }, 'Paste');
}

/** Cut / Copy / Paste for a tile or line selection. */
function clipboardButtons() {
  return [
    m('button', { class: CLIP_BTN, onclick: cutSelection, title: 'Cut (Ctrl+X)' }, 'Cut'),
    m('button', { class: CLIP_BTN, onclick: copySelection, title: 'Copy (Ctrl+C)' }, 'Copy'),
    pasteButton(),
  ];
}

export function Score() {
  let sortable;
  // FLIP state: pre-reorder top positions keyed by row element. Mithril reuses the
  // same DOM nodes across a keyed reorder, so element identity is a stable key —
  // letting the whole moved jiuchi section (several rows) slide together.
  let flipFirst = null;
  let flipCleanup = null;

  /**
   * Plays the FLIP slide for rows that moved during the last reorder: each row is
   * snapped back to its old position with a transform, then transitioned to its
   * new (natural) position on the next frame.
   * @param {Element} container - The `.lines-container` element.
   */
  function runFlip(container) {
    const first = flipFirst;
    flipFirst = null;
    if (!container) return;
    clearTimeout(flipCleanup);
    const moved = [];
    for (const el of container.children) {
      const top0 = first.get(el);
      if (top0 == null) continue;
      const dy = top0 - el.getBoundingClientRect().top;
      if (!dy) continue;
      el.style.transition = 'none';
      el.style.transform = `translateY(${dy}px)`;
      moved.push(el);
    }
    if (moved.length === 0) return;
    requestAnimationFrame(() => {
      for (const el of moved) {
        el.style.transition = 'transform 150ms ease';
        el.style.transform = '';
      }
    });
    // Strip inline styles once the transition has finished.
    flipCleanup = setTimeout(() => {
      for (const el of moved) {
        el.style.transition = '';
        el.style.transform = '';
      }
    }, 200);
  }

  async function savePattern() {
    const found = findLane(piece.lines, piece.selection.lineId);
    if (!found) return;
    const selectedSet = new Set(piece.selection.soundIds);
    const sounds = found.lane.sounds
      .filter((s) => selectedSet.has(s.id))
      // `gap` goes too: a pattern is a rhythm, not a position. Kept, it would
      // inject the set lane's blank space wherever the pattern is reused and skew
      // the palette tile's beat label.
      .map(({ id: _id, gap: _gap, ...rest }) => rest);
    const name = sounds.map((s) => s.name).join(' ');
    // Tag the pattern with the lane's own symbol set, not the score's primary one.
    await patternStore.save(name, sounds, piece.symbolSetForLane(piece.selection.lineId).id);
    piece.clearSelection();
  }

  return {
    oncreate({ dom }) {
      sortable = Sortable.create(dom.querySelector('.lines-container'), {
        handle: '.line-drag-handle',
        filter: '.block-repeat-row',
        animation: 150,
        ghostClass: 'opacity-30',
        // No press-and-hold here (unlike the lane and palette drags): the handle is
        // a dedicated grip with `touch-action: none`, so a touch starting on it
        // can never be a score scroll. With a delay, a quick deliberate drag moved
        // past `touchStartThreshold` before it elapsed, Sortable cancelled the
        // pending pick-up and the browser panned instead — the same press
        // reordering or scrolling depending on how fast the finger moved.
        onStart: () => feedbackClick('pickup'),
        onEnd(evt) {
          feedbackClick('drop');
          const { item, from, oldIndex, newIndex } = evt;
          // Revert Sortable's DOM mutation so Mithril owns the DOM: the data move
          // below plus redraw repaints the correct order. Without this, a
          // jiuchi-section drag (which moves several rows in the data while
          // Sortable moved only the marker node) leaves the definition/divider
          // behind. Re-inserting before the element now at oldIndex restores the
          // pre-drag order.
          from.removeChild(item);
          from.insertBefore(item, from.children[oldIndex] ?? null);
          if (oldIndex !== newIndex) {
            // Capture pre-move positions (post-revert, so they're the original
            // layout) for the FLIP animation run in onupdate after the redraw.
            flipFirst = new Map();
            for (const el of from.children) flipFirst.set(el, el.getBoundingClientRect().top);
          }
          piece.reorderLine(oldIndex, newIndex);
        },
      });

      // Keyboard shortcuts (incl. Backspace delete) are centralised in main.jsx,
      // which knows whether a sheet is open and must swallow them.

      // Decode this score's samples now (score open) so the first Play isn't
      // delayed by the fetch + decode. See warmSamples.
      warmSamples();
    },
    onupdate({ dom }) {
      // Animate rows to their new positions after a reorder redraw.
      if (flipFirst) runFlip(dom.querySelector('.lines-container'));
      // Adding a jiuchi section, switching taiko or turning on the Shime
      // metronome all bring a new taiko into play mid-session; warm it now
      // rather than letting its first strikes fall back to the synth.
      warmSamples();
    },
    onremove() {
      if (sortable) sortable.destroy();
      clearTimeout(flipCleanup);
      player.stop(); // stop audio when leaving the score view
    },
    view() {
      const selCount = piece.selection.soundIds.length;
      const hasSelection = piece.selectMode && selCount > 0;
      const lineSelCount = piece.lineSelection.length;
      const hasLineSelection = piece.lineSelectMode && lineSelCount > 0;
      // While a select mode is active the toolbar swaps to a focused action bar
      // (Cancel + count + actions) rather than stacking the idle controls beside
      // the action buttons — keeps the row from overflowing on narrow screens.
      const selecting = piece.selectMode || piece.lineSelectMode;
      // The add-row toolbar normally renders inside the selected line; show a
      // foot-of-score fallback only when no sound line is selected to host it.
      const showFallbackActions = !selecting && !findLane(piece.lines, piece.selectedLineId);

      return m('div', { class: 'flex-1 min-h-0 flex flex-col' }, [
        m(
          'div',
          {
            class:
              'z-30 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 bg-gray-100 dark:bg-gray-800 border-b border-gray-300 dark:border-gray-700 shrink-0',
          },
          [
            m('div', { class: 'flex flex-wrap items-center gap-2' }, [
              // Idle, this is one button: Select enters tile select, which is what
              // a tap on it almost always means (and what a long-press on a tile
              // already does). The two modes are mutually exclusive in `piece`, so
              // the other one is one tap away from inside — which keeps a label +
              // two toggles off the toolbar for the whole time nothing is selected.
              selecting
                ? [
                    m(
                      'button',
                      {
                        class:
                          'text-sm font-semibold rounded px-2 py-1 border border-gray-400 dark:border-gray-500 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 leading-none',
                        onclick: () =>
                          piece.selectMode
                            ? piece.toggleSelectMode()
                            : piece.toggleLineSelectMode(),
                        title: 'Cancel selection',
                        'aria-label': 'Cancel selection',
                      },
                      '✕'
                    ),
                    m(
                      'button',
                      {
                        class:
                          'text-xs font-semibold rounded px-2 py-1 border border-gray-400 dark:border-gray-500 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700',
                        // Labelled with the mode it switches to, not the one in force.
                        onclick: () =>
                          piece.selectMode
                            ? piece.toggleLineSelectMode()
                            : piece.toggleSelectMode(),
                        title: piece.selectMode ? 'Select whole lines' : 'Select tiles',
                      },
                      piece.selectMode ? 'Lines' : 'Tiles'
                    ),
                  ]
                : m(
                    'button',
                    {
                      class:
                        'text-xs font-semibold rounded px-2 py-1 border border-gray-400 dark:border-gray-500 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700',
                      onclick: () => piece.toggleSelectMode(),
                      title: 'Select tiles (long-press a tile does the same)',
                    },
                    'Select'
                  ),

              piece.selectMode &&
                (hasSelection
                  ? [
                      m(
                        'span',
                        { class: 'text-xs text-gray-500 dark:text-gray-400' },
                        `${selCount} selected`
                      ),
                      clipboardButtons(),
                      m(
                        'button',
                        {
                          class:
                            'text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white rounded px-2 py-1',
                          onclick: savePattern,
                        },
                        'Save pattern'
                      ),
                      m(
                        'button',
                        {
                          class:
                            'text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded px-2 py-1',
                          onclick: () => piece.deleteSelectedSounds(),
                        },
                        'Delete'
                      ),
                    ]
                  : m(
                      'span',
                      { class: 'text-xs text-gray-400 dark:text-gray-500' },
                      'Tap tiles to select'
                    )),
              piece.selectMode && !hasSelection && pasteButton(),

              piece.lineSelectMode &&
                (hasLineSelection
                  ? [
                      m(
                        'span',
                        { class: 'text-xs text-gray-500 dark:text-gray-400' },
                        `${lineSelCount} lines`
                      ),
                      clipboardButtons(),
                      m(
                        'button',
                        {
                          class:
                            'text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white rounded px-2 py-1',
                          onclick: () => piece.duplicateSelectedLines(),
                        },
                        'Duplicate'
                      ),
                      m(
                        'button',
                        {
                          class:
                            'text-xs font-semibold bg-orange-600 hover:bg-orange-500 text-white rounded px-2 py-1',
                          onclick: () => piece.addBlockRepeat(2),
                        },
                        'Repeat'
                      ),
                      m(
                        'button',
                        {
                          class:
                            'text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded px-2 py-1',
                          onclick: () => piece.deleteSelectedLines(),
                        },
                        'Delete'
                      ),
                    ]
                  : m(
                      'span',
                      { class: 'text-xs text-gray-400 dark:text-gray-500' },
                      'Tap lines to select'
                    )),
              !selecting && piece.selectedLineId && pasteButton(),
            ]),

            selecting
              ? null
              : m('div', { class: 'flex items-center gap-1' }, [
                  // Quick BPM stepper so practice-tempo tweaks don't require the
                  // score-settings sheet. Applies from the next play.
                  m('div', { class: 'flex items-center mr-1 select-none' }, [
                    m(
                      'button',
                      {
                        class:
                          'text-sm rounded-l px-1.5 py-0.5 border border-gray-400 dark:border-gray-500 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700',
                        onclick: () => piece.setBpm(Math.max(20, (piece.bpm || 120) - 5)),
                        title: 'Slower (−5 BPM)',
                        'aria-label': 'Decrease tempo',
                      },
                      '−'
                    ),
                    m(
                      'span',
                      {
                        class:
                          'text-xs tabular-nums text-gray-600 dark:text-gray-400 border-y border-gray-400 dark:border-gray-500 px-1 py-[0.3rem] leading-none',
                        title: 'Tempo (BPM)',
                      },
                      piece.bpm || '—'
                    ),
                    m(
                      'button',
                      {
                        class:
                          'text-sm rounded-r px-1.5 py-0.5 border border-gray-400 dark:border-gray-500 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700',
                        onclick: () => piece.setBpm(Math.min(400, (piece.bpm || 120) + 5)),
                        title: 'Faster (+5 BPM)',
                        'aria-label': 'Increase tempo',
                      },
                      '+'
                    ),
                  ]),
                  (() => {
                    // "Playing" visual reflects whole-piece playback only; a scoped
                    // line/section preview leaves this button showing ▶ (Play all).
                    const allActive = player.isScope('all');
                    return m(
                      'button',
                      {
                        class: `text-sm rounded px-0.5 py-0.5 ${allActive ? 'bg-green-600 text-white' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700'}`,
                        onclick: () => player.toggleAll(piece),
                        title: allActive ? 'Stop' : 'Play whole piece',
                        'aria-label': allActive ? 'Stop playback' : 'Play whole piece',
                        'aria-pressed': String(allActive),
                      },
                      allActive ? '⏹' : '▶'
                    );
                  })(),
                  m(
                    'button',
                    {
                      class: `text-sm rounded px-2 py-0.5 border ${history.canUndo() ? 'border-gray-400 dark:border-gray-500 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700' : 'border-gray-300 dark:border-gray-700 text-gray-300 dark:text-gray-600 cursor-not-allowed'}`,
                      onclick: () => piece.undo(),
                      disabled: !history.canUndo(),
                      title: 'Undo (Ctrl+Z)',
                      'aria-label': 'Undo',
                    },
                    '↺'
                  ),
                  m(
                    'button',
                    {
                      class: `text-sm rounded px-2 py-0.5 border ${history.canRedo() ? 'border-gray-400 dark:border-gray-500 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700' : 'border-gray-300 dark:border-gray-700 text-gray-300 dark:text-gray-600 cursor-not-allowed'}`,
                      onclick: () => piece.redo(),
                      disabled: !history.canRedo(),
                      title: 'Redo (Ctrl+Y)',
                      'aria-label': 'Redo',
                    },
                    '↻'
                  ),
                ]),
          ]
        ),

        // The score body is the one scroller: vertical as before, and horizontal so
        // an ensemble's lanes can run wider than the viewport while every system
        // shares a single scrollLeft — which is what keeps the beat columns aligned
        // down the page and lets the part gutter stick to the left edge.
        m('div', { class: 'score-scroll flex-1 min-h-0 overflow-auto scroll-pt-10' }, [
          m(
            'div',
            { class: 'lines-container' },
            (() => {
              const markers = piece.lines.filter((item) => item.type === 'block-repeat');
              // Single-line repeats render inline on the line, not as a separate row.
              const singleLineMarkerMap = singleLineRepeatMap(piece.lines);
              let lineOrdinal = 0;
              return piece.lines.map((item) => {
                if (item.type === 'block-repeat') {
                  if (item.lineIds.length === 1) return m.fragment({ key: item.id });
                  return m(BlockRepeatRow, {
                    key: item.id,
                    item,
                    depth: markerDepth(item, markers),
                  });
                }
                if (item.type === 'heading') {
                  return m(SectionHeading, {
                    key: item.id,
                    heading: item,
                    repeatDepth: lineDepth(item.id, markers),
                  });
                }
                if (item.type === 'note') {
                  return m(NoteRow, {
                    key: item.id,
                    note: item,
                    repeatDepth: lineDepth(item.id, markers),
                  });
                }
                if (item.type === 'divider') {
                  return m(DividerRow, {
                    key: item.id,
                    divider: item,
                    repeatDepth: lineDepth(item.id, markers),
                  });
                }
                if (item.type === 'jiuchi-section') {
                  return m(JiuchiSectionRow, {
                    key: item.id,
                    section: item,
                    repeatDepth: lineDepth(item.id, markers),
                  });
                }
                lineOrdinal++;
                const singleRepeat = singleLineMarkerMap.get(item.id) ?? null;
                // Exclude the single-line marker from the bar depth (it's shown inline).
                const repeatDepth = lineDepth(item.id, markers) - (singleRepeat ? 1 : 0);
                return m(System, {
                  key: item.id,
                  system: item,
                  index: lineOrdinal - 1,
                  repeatDepth,
                  singleRepeat,
                });
              });
            })()
          ),

          showFallbackActions ? m(AddRowActions) : null,
        ]),
      ]);
    },
  };
}
