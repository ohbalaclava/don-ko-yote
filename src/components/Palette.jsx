import m from 'mithril';
import Sortable from 'sortablejs';
import { piece, findLane, lanesOf } from '../data/piece.js';
import { PALETTE_GROUP } from './Lane.jsx';
import { patternStore } from '../data/patterns.js';
import { settings } from '../data/settings.js';
import { ensureEditTargetVisible } from '../scroll.js';
import { formatBeats } from '../util.js';
import { touchDragDelay } from '../drag.js';
import { quickSymbols } from '../data/symbolSets.js';
import { feedbackSound, feedbackClick } from '../audio/feedback.js';

const SUBDIV_WIDTH_REM = 1.2; // one division = 1.2rem in the palette
/**
 * Palette tile width, proportional to duration. It is a minimum, so a label
 * wider than its duration (`CHAN`, `CHI`) grows the tile instead of spilling
 * out of it. A compact (quick-row) tile sizes to its label instead: at a scale
 * that fits a phone, every curated sound would hit the minimum width anyway, so
 * proportion said nothing.
 */
function tileWidth(dur, compact) {
  return compact ? undefined : `min-width:${dur * SUBDIV_WIDTH_REM}rem`;
}

/** The ⌫ button: deletes the selected lane's last sound. */
function deleteLastButton() {
  const lastSound = findLane(piece.lines, piece.selectedLineId)?.lane.sounds.at(-1);
  return m(
    'button',
    {
      class: `shrink-0 text-base px-1.5 py-0.5 rounded ${lastSound ? 'text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20' : 'text-gray-300 dark:text-gray-600 cursor-not-allowed'}`,
      onclick: () => lastSound && piece.removeSound(piece.selectedLineId, lastSound.id),
      disabled: !lastSound,
      title: 'Delete last sound (Backspace)',
      'aria-label': 'Delete last sound',
    },
    '⌫'
  );
}

/**
 * The phone-only toggle between the quick row and the full grid. Hidden from
 * `sm:` up, where the full grid always shows. A bold chevron points the way the
 * palette will move: up to open, down to fold away.
 */
function expandToggle() {
  const expanded = settings.paletteExpanded;
  return m(
    'button',
    {
      class:
        'sm:hidden shrink-0 p-1.5 rounded-md bg-gray-200 text-gray-700 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600',
      onclick: () => settings.set('paletteExpanded', !expanded),
      title: expanded ? 'Fewer sounds' : 'All sounds',
      'aria-label': expanded ? 'Show fewer sounds' : 'Show all sounds',
      'aria-expanded': String(expanded),
    },
    m(
      'svg',
      {
        xmlns: 'http://www.w3.org/2000/svg',
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2.5',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        class: 'w-5 h-5 block',
      },
      [m('polyline', { points: expanded ? '6 9 12 15 18 9' : '6 15 12 9 18 15' })]
    )
  );
}

/**
 * Turns a palette tile container into a SortableJS clone source. Dragging a
 * `[data-palette-tile]` child clones it into a lane's sounds-container, which
 * fires that lane's `onAdd` (see Lane.jsx) to commit the insertion. Routing
 * through SortableJS gives the same gap-opening animation and any-row drop
 * targeting as in-score reordering. `put: false` / `sort: false` keep the palette
 * itself from receiving or reordering tiles.
 *
 * The group is the one static `PALETTE_GROUP`, which **every** lane accepts: a
 * palette tile may be dropped on any drum of the score, not only the selected
 * part's, and the landing lane's own symbol set resolves the symbol. Tapping
 * (rather than dragging) still adds to the selected lane.
 * @param {HTMLElement} dom
 * @param {object} [extra] - extra Sortable options (e.g. `filter`)
 * @returns {Sortable}
 */
function makeCloneSource(dom, extra = {}) {
  return Sortable.create(dom, {
    group: { name: PALETTE_GROUP, pull: 'clone', put: false },
    sort: false,
    draggable: '[data-palette-tile]',
    // Same class the lanes use, so the tile parked in the lane reads as one indicator.
    ghostClass: 'opacity-30',
    ...touchDragDelay,
    onStart: () => feedbackClick('pickup'),
    ...extra,
  });
}

export function Palette() {
  let soundSortable;
  let patternSortable;
  let quickSortable;
  return {
    onremove() {
      soundSortable?.destroy();
      patternSortable?.destroy();
      quickSortable?.destroy();
    },
    view({ attrs: { onOpenJiuchiPatterns } }) {
      const expanded = settings.paletteExpanded;
      // Retire the onboarding hint once ~20 sounds have been placed. settings.set
      // flips the in-memory flag synchronously, so this fires at most once.
      if (!settings.paletteHintSeen) {
        const total = piece.lines.reduce(
          (n, l) => n + lanesOf(l).reduce((m2, lane) => m2 + lane.sounds.length, 0),
          0
        );
        if (total >= 20) settings.set('paletteHintSeen', true);
      }
      return m(
        'aside',
        {
          class:
            'bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 p-2 flex flex-col gap-2',
        },
        [
          // Phone, collapsed: one row of the set's curated sounds. From `sm:` up
          // the full grid below always shows instead.
          expanded
            ? null
            : m('div', { class: 'sm:hidden flex flex-col gap-1' }, [
                settings.paletteHintSeen
                  ? null
                  : m(
                      'p',
                      { class: 'text-xs text-gray-500 dark:text-gray-400' },
                      'Tap to add · drag to any line · ^ for all sounds'
                    ),
                m('div', { class: 'flex items-center gap-1' }, [
                  expandToggle(),
                  m(
                    'div',
                    {
                      class: 'flex-1 min-w-0 flex flex-nowrap gap-1 overflow-x-auto',
                      oncreate: ({ dom }) => {
                        quickSortable = makeCloneSource(dom);
                      },
                      onremove: () => {
                        quickSortable?.destroy();
                        quickSortable = null;
                      },
                    },
                    [
                      quickSymbols(piece.activeSymbolSet).map((sym) =>
                        m(SoundPaletteTile, { key: sym.name, sym, compact: true })
                      ),
                      m(ImplicitPaletteTile, { compact: true }),
                    ]
                  ),
                  deleteLastButton(),
                ]),
              ]),
          m('div', { class: expanded ? 'flex flex-col gap-2' : 'hidden sm:flex flex-col gap-2' }, [
            m('div', [
              m('div', { class: 'flex items-center justify-between mb-1' }, [
                m('div', { class: 'flex items-center gap-1' }, [
                  expandToggle(),
                  m(
                    'p',
                    {
                      class:
                        'text-xs text-gray-500 dark:text-gray-400 font-semibold uppercase tracking-wide',
                    },
                    // Onboarding hint retires once the user has clearly learnt the
                    // palette (~20 sounds placed in a piece).
                    settings.paletteHintSeen ? 'Sounds' : 'Sounds — tap to add · drag to any line'
                  ),
                ]),
                deleteLastButton(),
              ]),
              m(
                'div',
                {
                  class: 'flex flex-wrap gap-1',
                  oncreate: ({ dom }) => {
                    soundSortable = makeCloneSource(dom);
                  },
                  onremove: () => {
                    soundSortable?.destroy();
                    soundSortable = null;
                  },
                },
                [
                  piece.activeSymbolSet.symbols.map((sym) =>
                    m(SoundPaletteTile, { key: sym.name, sym })
                  ),
                  m(ImplicitPaletteTile),
                  m(SilentPaletteTile),
                ]
              ),
            ]),

            m('div', { class: 'flex gap-2' }, [
              (() => {
                const visiblePatterns = patternStore.items.filter(
                  (p) => !p.symbolSetId || p.symbolSetId === piece.activeSymbolSet.id
                );
                return visiblePatterns.length > 0
                  ? m('div', { class: 'flex-1' }, [
                      m(
                        'div',
                        {
                          class: 'flex flex-wrap gap-1',
                          oncreate: ({ dom }) => {
                            patternSortable = makeCloneSource(dom, { filter: '.pattern-delete' });
                          },
                          onremove: () => {
                            patternSortable?.destroy();
                            patternSortable = null;
                          },
                        },
                        visiblePatterns.map((p) => m(PatternPaletteTile, { key: p.id, pattern: p }))
                      ),
                    ])
                  : null;
              })(),
              piece.activeSymbolSet.patterns?.length
                ? m(
                    'button',
                    {
                      class:
                        'self-end bg-indigo-600 hover:bg-indigo-500 text-white rounded px-3 py-1 text-sm font-semibold',
                      onclick: onOpenJiuchiPatterns,
                      title: 'Jiuchi patterns',
                    },
                    'Patterns'
                  )
                : null,
            ]),
          ]),
        ]
      );
    },
  };
}

/** Returns the hand to display on a palette tile (top-level or first alternative). */
function paletteHand(sym) {
  if (sym.hand) return sym.hand;
  if (sym.alternatives && sym.alternatives.length > 0) return sym.alternatives[0].hand ?? '';
  return '';
}

/** True when a tap on a palette tile should add to the selected line. */
function canTapAdd() {
  return !piece.selectMode && !piece.lineSelectMode && piece.selectedLineId;
}

function SoundPaletteTile() {
  return {
    view({ attrs: { sym, compact } }) {
      const hand = paletteHand(sym);
      const dur = sym.duration ?? sym.alternatives?.[0]?.duration ?? 1;
      return m(
        'div',
        {
          'data-palette-tile': true,
          'data-palette-sound': sym.name,
          class: `flex flex-col items-center bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 rounded shadow-sm py-1 select-none shrink-0 cursor-grab active:border-indigo-400 ${compact ? 'px-0.5 min-w-[1.5rem]' : 'px-1 min-w-[1.75rem]'}`,
          style: tileWidth(dur, compact),
          onclick: () => {
            if (canTapAdd()) {
              feedbackSound(sym);
              piece.addSound(piece.selectedLineId, sym);
              ensureEditTargetVisible();
            }
          },
        },
        [
          m(
            'span',
            {
              class: `font-bold ${compact ? 'text-sm' : 'text-base'} leading-tight font-${settings.font}`,
            },
            sym.name
          ),
          m('span', { class: 'text-xs text-gray-400 dark:text-gray-500 font-mono' }, hand),
        ]
      );
    },
  };
}

/** Builds an implicit-tile symbol whose duration matches the current time signature. */
function implicitSym() {
  return { name: '—', duration: piece.time, implicit: true };
}

function ImplicitPaletteTile() {
  return {
    view({ attrs: { compact } }) {
      return m(
        'div',
        {
          'data-palette-tile': true,
          'data-palette-implicit': '1',
          class: `flex flex-col items-center bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 rounded shadow-sm py-1 select-none shrink-0 cursor-grab active:border-indigo-400 ${compact ? 'px-0.5 min-w-[1.5rem]' : 'px-1 min-w-[1.75rem]'}`,
          style: tileWidth(piece.time, compact),
          onclick: () => {
            if (canTapAdd()) {
              feedbackClick('tap');
              piece.addSound(piece.selectedLineId, implicitSym());
              ensureEditTargetVisible();
            }
          },
        },
        [
          m(
            'span',
            {
              class: `font-bold ${compact ? 'text-sm' : 'text-base'} leading-tight font-${settings.font}`,
            },
            '—'
          ),
          m('span', { class: 'text-xs text-gray-400 dark:text-gray-500 font-mono' }, '1–8'),
        ]
      );
    },
  };
}

/** Builds a silent-text-tile symbol: one beat long, no hand (so it plays nothing). */
function silentSym() {
  return { name: '', duration: piece.time, silent: true };
}

function SilentPaletteTile() {
  return {
    view() {
      return m(
        'div',
        {
          'data-palette-tile': true,
          'data-palette-silent': '1',
          class:
            'flex flex-col items-center bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 text-gray-500 dark:text-gray-400 rounded shadow-sm px-1 py-1 select-none shrink-0 min-w-[1.75rem] cursor-grab active:border-indigo-400',
          style: tileWidth(piece.time),
          onclick: () => {
            if (canTapAdd()) {
              feedbackClick('tap');
              piece.addSound(piece.selectedLineId, silentSym());
              ensureEditTargetVisible();
            }
          },
        },
        [
          m('span', { class: `font-bold text-base leading-tight font-${settings.font}` }, 'T'),
          m('span', { class: 'text-xs text-gray-400 dark:text-gray-500 font-mono' }, 'txt'),
        ]
      );
    },
  };
}

function PatternPaletteTile() {
  return {
    view({ attrs: { pattern } }) {
      const beats = formatBeats(
        pattern.sounds.reduce((s, x) => s + x.duration, 0),
        piece.time
      );
      return m(
        'div',
        {
          'data-palette-tile': true,
          'data-palette-pattern': pattern.id,
          class: 'flex items-center gap-1 cursor-grab',
        },
        [
          m(
            'div',
            {
              class:
                'flex flex-col items-center bg-purple-50 dark:bg-purple-900/20 border border-purple-300 dark:border-purple-600 rounded shadow-sm px-2 py-1 select-none min-w-[3.5rem] active:border-purple-500',
              onclick: () => {
                if (canTapAdd()) {
                  feedbackClick('tap');
                  piece.addGroup(piece.selectedLineId, pattern);
                  ensureEditTargetVisible();
                }
              },
            },
            [
              m(
                'span',
                {
                  class: `font-bold text-sm leading-tight text-purple-800 dark:text-purple-300 font-${settings.font}`,
                },
                pattern.name
              ),
              m('span', { class: 'text-xs text-purple-400 dark:text-purple-500' }, `${beats}b`),
            ]
          ),
          m(
            'button',
            {
              class: 'pattern-delete text-xs text-red-400 hover:text-red-600',
              onclick: (e) => {
                e.stopPropagation();
                patternStore.delete(pattern.id);
              },
              title: 'Delete pattern',
              'aria-label': `Delete pattern ${pattern.name}`,
            },
            '✕'
          ),
        ]
      );
    },
  };
}
