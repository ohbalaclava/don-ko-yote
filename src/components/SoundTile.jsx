import m from 'mithril';
import { piece, findLane } from '../data/piece.js';
import { settings } from '../data/settings.js';
import { player } from '../audio/player.js';
import { anim } from '../anim.js';
import { isIntegerBeat, effectiveVolume } from '../util.js';
import { tileTintCss, tileBorderCss } from '../tileColor.js';
import { feedbackClick } from '../audio/feedback.js';

export const SUBDIV_WIDTH_REM = 2; // single-division (smallest) tile width
// A non-proportional tile is content-width over a 3rem floor (`min-w-[3rem]` below),
// so one beat occupies roughly one tile slot whatever its subdivision.
export const NONPROP_TILE_WIDTH_REM = 3;
const PROP_PAD_REM = 0.25; // left padding in proportional mode for tiles wider than one division

const STEP_BTN =
  'w-6 h-6 text-sm border border-gray-300 dark:border-gray-600 rounded text-gray-700 dark:text-gray-300 flex items-center justify-center';

/**
 * A −/value/+ stepper row used by the inline editor for the implicit-rest count,
 * duration, and volume controls. `onDec`/`onInc` apply their own bounds; taps that
 * would exceed a bound simply no-op (matching the inline guards they replaced).
 */
function Stepper() {
  return {
    view({ attrs: { value, valueClass, onDec, onInc } }) {
      return m('div', { class: 'flex items-center justify-center gap-2' }, [
        m('button', { class: STEP_BTN, onclick: onDec }, '−'),
        m('span', { class: valueClass }, value),
        m('button', { class: STEP_BTN, onclick: onInc }, '+'),
      ]);
    },
  };
}

export function SoundTile() {
  return {
    oncreate({ dom, attrs }) {
      if (anim.consumeAdded(attrs.sound.id)) anim.flashIn(dom);
    },
    onbeforeremove({ dom, attrs }) {
      if (anim.consumeRemoved(attrs.sound.id)) return anim.flashOut(dom);
    },
    view({ attrs: { sound, lineId, startPos, isSelected, proportional } }) {
      // An ensemble lane forces fixed-width tiles so its beat columns align with
      // the other parts'; everywhere else the app preference decides.
      const prop = proportional ?? settings.proportionalWidth;
      const et = piece.editingTile;
      const isEditing = !piece.selectMode && et && et.lineId === lineId && et.soundId === sound.id;
      const time = piece.time;
      const beatWidthRem = SUBDIV_WIDTH_REM * time; // one full beat ≡ `time` subdivisions wide

      const isPlaying = player.isSounding(sound.id);
      // A taiko set is one player with two hands: this strike is one of three at
      // once, or wants a hand that is already busy. A warning, never a block, and
      // drawn as an amber bar along the tile's foot rather than as a border or ring
      // colour: border, background and ring already carry the playing / selected /
      // colour-coded states, so a clash marker that used any of them would either
      // fight them or be hidden by them. Amber for advisory (it matches a muted
      // part's badge), and the foot is the one edge nothing else paints.
      const conflict = !isPlaying && piece.setConflictIds.has(sound.id);
      const borderClass = isPlaying
        ? 'border-green-500 bg-green-100 dark:border-green-400 dark:bg-green-900/40 ring-2 ring-green-400'
        : isSelected
          ? 'border-teal-500 bg-teal-50 dark:border-teal-400 dark:bg-teal-900/40'
          : 'border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-800';

      const widthStyle = prop ? `width: ${(sound.duration / time) * beatWidthRem}rem` : undefined;

      // Playing/selected state backgrounds take precedence over the colour-coding tint.
      const tint = settings.colourTiles && !isPlaying && !isSelected ? tileTintCss(sound) : null;
      const style =
        [
          widthStyle,
          tint && `background-color:${tint}`,
          tint && `border-color:${tileBorderCss(sound)}`,
        ]
          .filter(Boolean)
          .join(';') || undefined;
      // Over a tint the default light-gray meta text washes out.
      const metaText = tint
        ? 'text-gray-600 dark:text-gray-300'
        : 'text-gray-400 dark:text-gray-500';

      const propPad = prop && sound.duration > 1 ? PROP_PAD_REM : 0;

      return m(
        'div',
        {
          class: `sound-tile relative flex flex-col ${prop ? 'items-start' : 'items-center'} border rounded shadow-sm ${prop ? `${propPad ? 'pl-1' : 'pl-0'} pr-0 py-1` : 'px-2 py-1'} cursor-grab select-none ${prop ? '' : 'min-w-[3rem]'} ${borderClass}`,
          style,
          title: conflict ? 'One player, two hands: this strike clashes' : undefined,
          'data-sound-id': sound.id,
          onpointerup: (e) => {
            if (!piece.selectMode) return;
            e.stopPropagation();
            piece.toggleSoundSelection(lineId, sound.id);
          },
          onclick: (e) => {
            e.stopPropagation();
            if (piece.selectMode) return;
            if (!isEditing) feedbackClick('tap'); // click on open, not on close
            piece.setEditingTile(isEditing ? null : { lineId, soundId: sound.id });
          },
        },
        [
          m(
            'div',
            { class: 'contents' },
            prop
              ? Array.from({ length: sound.duration }, (_, i) => {
                  const absPos = (startPos ?? 0) + i;
                  const isHB = isIntegerBeat(absPos, time);
                  return m('span', {
                    class: `absolute -top-3 -translate-x-1/2 rounded-full ${isHB ? 'beat-dot w-2 h-2 bg-gray-900 dark:bg-gray-100' : 'w-1.5 h-1.5 bg-gray-400 dark:bg-gray-500'}`,
                    style: `left:${propPad + SUBDIV_WIDTH_REM * (i + 0.5)}rem`,
                  });
                })
              : startPos != null && isIntegerBeat(startPos, time)
                ? m('span', {
                    class:
                      'beat-dot absolute -top-3 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-gray-900 dark:bg-gray-100',
                  })
                : null
          ),
          // Silent text tiles carry free-form text, so in proportional mode the label
          // spans the whole tile (w-full) instead of the one-subdivision column used
          // to centre a sound's syllable over its onset. That column is a minimum, not
          // a width: a syllable wider than it (CHAN) grows it rightward instead of
          // overflowing the tile's left border.
          m(
            'div',
            {
              class: prop
                ? `flex flex-col items-center py-0${sound.silent ? ' w-full' : ''}`
                : 'contents',
              style: prop && !sound.silent ? `min-width: ${SUBDIV_WIDTH_REM}rem` : undefined,
            },
            [
              m(
                'span',
                {
                  class: `font-bold text-base leading-tight text-gray-900 dark:text-gray-200 font-${settings.font}${sound.emphasis ? ' underline' : ''}${sound.skin === 'back' ? ' italic' : ''}`,
                },
                sound.silent && !sound.name
                  ? m('span', { class: 'text-gray-300 dark:text-gray-600' }, '…')
                  : sound.name
              ),
              piece.showVolume && effectiveVolume(sound) != null
                ? m(
                    'div',
                    {
                      class: `w-full flex justify-between text-xs ${metaText} font-mono px-1`,
                    },
                    [m('span', sound.hand), m('span', effectiveVolume(sound))]
                  )
                : m('span', { class: `text-xs ${metaText} font-mono` }, sound.hand),
            ]
          ),
          conflict
            ? m('span', {
                class:
                  'clash-bar absolute left-0 right-0 bottom-0 h-0.5 rounded-b bg-amber-500 dark:bg-amber-400 pointer-events-none',
              })
            : null,
          isEditing ? m(SoundEditor, { lineId, sound, proportional: prop }) : null,
        ]
      );
    },
  };
}

/**
 * Keep the inline editor on-screen. It is anchored `absolute` below-left of its
 * tile, so near the viewport's right edge or the bottom palette it would be
 * clipped by the scrollable Score. Measure the rendered editor and, idempotently
 * (reset-then-measure so repeated `onupdate` calls are stable):
 *   - shift it horizontally back inside the viewport's right/left edge;
 *   - flip it above the tile when it would collide with the palette (or viewport
 *     bottom) and more room exists above;
 *   - as a last resort cap its height to the available space and let it scroll.
 */
function positionEditor(vnode) {
  const el = vnode.dom;
  const margin = 8;

  // Reset any prior adjustments so the measurement reflects the natural layout.
  el.style.transform = '';
  el.style.top = '';
  el.style.bottom = '';
  el.style.marginTop = '';
  el.style.marginBottom = '';
  el.style.maxHeight = '';
  el.style.overflowY = '';

  // Horizontal: nudge back inside the viewport's right (then left) edge.
  let rect = el.getBoundingClientRect();
  const overflowRight = rect.right - (window.innerWidth - margin);
  const overflowLeft = margin - rect.left;
  if (overflowRight > 0) el.style.transform = `translateX(${-overflowRight}px)`;
  else if (overflowLeft > 0) el.style.transform = `translateX(${overflowLeft}px)`;

  // Vertical: the bottom palette (an <aside>) is the lower bound; fall back to
  // the viewport bottom if it is ever absent.
  const tile = el.closest('.sound-tile');
  if (!tile) return;
  const tileRect = tile.getBoundingClientRect();
  const palette = document.querySelector('aside');
  const bottomBound = (palette ? palette.getBoundingClientRect().top : window.innerHeight) - margin;
  const spaceBelow = bottomBound - tileRect.bottom;
  const spaceAbove = tileRect.top - margin;
  const needed = el.getBoundingClientRect().height;

  if (needed > spaceBelow && spaceAbove > spaceBelow) {
    // Flip above the tile.
    el.style.top = 'auto';
    el.style.bottom = '100%';
    el.style.marginTop = '0';
    el.style.marginBottom = '0.25rem';
    if (needed > spaceAbove) {
      el.style.maxHeight = `${spaceAbove}px`;
      el.style.overflowY = 'auto';
    }
  } else if (needed > spaceBelow) {
    el.style.maxHeight = `${spaceBelow}px`;
    el.style.overflowY = 'auto';
  }
}

export function SoundEditor() {
  return {
    view({ attrs: { lineId, sound, proportional } }) {
      const time = piece.time;
      let showLigature = false;
      let isLigated = false;
      // Ligatures are a wrapping-layout device: proportional and ensemble lanes
      // render every sound as its own tile, so there is nothing to join.
      if (!(proportional ?? settings.proportionalWidth)) {
        const lane = findLane(piece.lines, lineId)?.lane;
        if (lane) {
          const idx = lane.sounds.findIndex((s) => s.id === sound.id);
          if (idx >= 1) {
            const prev = lane.sounds[idx - 1];
            if (prev && prev.type !== 'group') {
              showLigature = true;
              const sameDur = time % 2 !== 0 || prev.duration === sound.duration;
              const prevStart =
                lane.sounds.slice(0, idx).reduce((s, x) => s + (x.gap ?? 0) + x.duration, 0) -
                prev.duration;
              const sameBeat =
                Math.floor(prevStart / time) === Math.floor((prevStart + prev.duration) / time);
              const autoWouldJoin =
                sameDur &&
                sameBeat &&
                prev.duration < time &&
                prev.hand !== sound.hand &&
                !sound.gap; // silence between them: they cannot share a tile
              isLigated = sound.ligature === true || (autoWouldJoin && sound.ligature !== false);
            }
          }
        }
      }

      const showHand =
        !!sound.alternatives || sound.hand === 'L' || sound.hand === 'R' || sound.hand === 'B';
      const showSkin = piece.skinsForLane(lineId) === 2 && !!sound.hand;
      const showDuration = !sound.implicit;
      const maxDuration = time;
      // Set lanes only: the division this strike can move back to so the player
      // hits it together with their previous strike on another drum. Null — and so
      // no button — for an independent part, a rest, or when there is no room.
      const alignTo = piece.alignTargetFor(lineId, sound.id);

      return [
        m('div', {
          key: 'bd',
          class: 'fixed inset-0 z-10',
          onclick: () => piece.setEditingTile(null),
        }),
        m(
          'div',
          {
            key: 'ed',
            class:
              'absolute top-full left-0 z-20 mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded shadow-lg p-2 flex flex-col gap-1 min-w-[8rem]',
            oncreate: positionEditor,
            onupdate: positionEditor,
            onclick: (e) => e.stopPropagation(),
          },
          [
            sound.implicit &&
              m(Stepper, {
                value: sound.name,
                valueClass: 'font-bold w-4 text-center text-gray-900 dark:text-gray-200',
                onDec: () => {
                  const cur = sound.name === '—' ? 0 : parseInt(sound.name, 10) || 0;
                  if (cur > 0)
                    piece.updateSound(lineId, sound.id, {
                      name: cur === 1 ? '—' : String(cur - 1),
                    });
                },
                onInc: () => {
                  const cur = sound.name === '—' ? 0 : parseInt(sound.name, 10) || 0;
                  if (cur < 8) piece.updateSound(lineId, sound.id, { name: String(cur + 1) });
                },
              }),
            sound.silent &&
              m('input', {
                class:
                  'border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded px-1 py-0.5 text-sm font-bold text-center',
                value: sound.name,
                oninput: (e) => piece.updateSound(lineId, sound.id, { name: e.target.value }),
                placeholder: 'text',
              }),
            showHand &&
              m('div', [
                m(
                  'div',
                  { class: 'flex gap-1' },
                  ['L', 'B', 'R']
                    .filter(
                      (h) => !sound.alternatives || sound.alternatives.some((a) => a.hand === h)
                    )
                    .map((h) =>
                      m(
                        'button',
                        {
                          key: h,
                          class: `${h === 'B' ? 'w-6' : 'flex-1'} rounded py-0.5 text-sm font-bold border ${sound.hand === h ? 'bg-indigo-600 text-white border-indigo-600' : 'border-gray-300 dark:border-gray-600 dark:text-gray-300'}`,
                          onclick: () => {
                            if (sound.alternatives) {
                              const alt = sound.alternatives.find((a) => a.hand === h);
                              if (alt)
                                piece.updateSound(lineId, sound.id, {
                                  hand: alt.hand,
                                  duration: alt.duration,
                                });
                            } else {
                              piece.updateSound(lineId, sound.id, { hand: h });
                            }
                          },
                        },
                        h
                      )
                    )
                ),
              ]),
            showDuration &&
              m(Stepper, {
                value: `${sound.duration}/${time}`,
                valueClass: 'font-mono text-xs w-10 text-center text-gray-600 dark:text-gray-400',
                onDec: () => {
                  if (sound.duration > 1)
                    piece.updateSound(lineId, sound.id, { duration: sound.duration - 1 });
                },
                onInc: () => {
                  if (sound.duration < maxDuration)
                    piece.updateSound(lineId, sound.id, { duration: sound.duration + 1 });
                },
              }),
            piece.showVolume &&
              effectiveVolume(sound) != null &&
              m(Stepper, {
                value: `vol ${effectiveVolume(sound)}`,
                valueClass: 'font-mono text-xs w-10 text-center text-gray-600 dark:text-gray-400',
                onDec: () => {
                  const v = effectiveVolume(sound);
                  if (v > 1) piece.updateSound(lineId, sound.id, { volume: v - 1 });
                },
                onInc: () => {
                  const v = effectiveVolume(sound);
                  if (v < 8) piece.updateSound(lineId, sound.id, { volume: v + 1 });
                },
              }),
            m(
              'label',
              { class: 'text-xs font-semibold text-gray-600 dark:text-gray-400 mt-1' },
              'Instruction'
            ),
            m('input', {
              class:
                'border border-gray-300 dark:border-gray-600 dark:bg-gray-700 dark:text-white rounded px-1 py-0.5 text-xs',
              value: sound.instruction,
              oninput: (e) => piece.updateSound(lineId, sound.id, { instruction: e.target.value }),
              placeholder: 'e.g. step left',
            }),
            !sound.implicit &&
              !sound.silent &&
              m(
                'button',
                {
                  class: `mt-1 text-xs rounded border px-2 py-1 font-medium transition-colors ${sound.emphasis ? 'bg-indigo-600 text-white border-indigo-600' : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'}`,
                  onclick: () => piece.updateSound(lineId, sound.id, { emphasis: !sound.emphasis }),
                },
                'Accent'
              ),
            showSkin &&
              m(
                'button',
                {
                  class: `text-xs rounded border px-2 py-1 font-medium transition-colors ${sound.skin === 'back' ? 'bg-indigo-600 text-white border-indigo-600' : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700'}`,
                  onclick: () =>
                    piece.updateSound(lineId, sound.id, {
                      skin: sound.skin === 'back' ? undefined : 'back',
                    }),
                },
                'Back skin'
              ),
            showLigature &&
              m(
                'button',
                {
                  class:
                    'mt-1 text-xs rounded border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 px-2 py-1 font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors',
                  onclick: () =>
                    piece.updateSound(lineId, sound.id, { ligature: isLigated ? false : true }),
                },
                isLigated ? 'Break join' : '← join'
              ),
            showLigature &&
              sound.ligature != null &&
              m(
                'button',
                {
                  class:
                    'text-xs rounded border border-gray-200 dark:border-gray-700 text-gray-500 dark:text-gray-500 px-2 py-1 font-medium hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors',
                  onclick: () => piece.updateSound(lineId, sound.id, { ligature: undefined }),
                },
                'Auto'
              ),
            alignTo != null &&
              m(
                'button',
                {
                  class:
                    'mt-1 text-xs rounded border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 px-2 py-1 font-medium hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors',
                  title: 'Strike this together with the previous strike on the player’s other drum',
                  onclick: () => piece.alignSound(lineId, sound.id),
                },
                '⇤ Align'
              ),
            m(
              'button',
              {
                class:
                  'mt-1 text-xs rounded border border-red-300 dark:border-red-700 text-red-600 dark:text-red-400 px-2 py-1 font-medium hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors',
                onclick: () => {
                  piece.removeSound(lineId, sound.id);
                  piece.setEditingTile(null);
                },
              },
              'Remove'
            ),
          ]
        ),
      ];
    },
  };
}
