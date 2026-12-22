import m from 'mithril';
import { piece, lanesOf } from '../data/piece.js';
import { anim } from '../anim.js';
import { repeatDecoration } from './repeatDecoration.js';
import { familyForSounds, taikoGroupsForTime, taikoLabel } from '../data/symbolSets.js';
import { player } from '../audio/player.js';
import { jiuchiSectionSlice } from '../data/sequence.js';

/**
 * A jiuchi-section marker row. Begins a base-rhythm region: the sound lines below
 * it (up to the next heading/divider) define one loop, authored with this row's
 * taiko, and play as the looping underlay during playback. Renders a compact
 * taiko dropdown constrained to the score's straight/swing feel.
 */
export function JiuchiSectionRow() {
  return {
    oncreate({ dom, attrs: { section } }) {
      if (anim.consumeAdded(section.id)) anim.flashIn(dom);
    },
    onbeforeremove({ dom, attrs: { section } }) {
      if (anim.consumeRemoved(section.id)) return anim.flashOut(dom);
    },
    view({ attrs: { section, repeatDepth = 0 } }) {
      const isLineSelected = piece.lineSelectMode && piece.lineSelection.includes(section.id);
      const inRepeat = !isLineSelected && repeatDepth > 0;
      const sideClass = isLineSelected
        ? 'border-l-4 border-l-teal-400 bg-teal-50 dark:bg-teal-900/20'
        : 'border-l-4 border-l-green-400 bg-green-50 dark:bg-green-900/20';
      const decoration = inRepeat ? repeatDecoration(repeatDepth) : null;
      // Once the section has sounds, its syllables are family-specific (ten/ken
      // for high drums vs don/kon for low) with no mapping between families, so
      // only that family's taikos remain offered. The family comes from the
      // authored sound names — not the current taiko, so a section stranded on
      // the wrong family (older scores) still offers the way back. An empty or
      // indecisive section picks freely.
      const names = jiuchiSectionSlice(piece.lines, section.id)
        .flatMap((l) => lanesOf(l).flatMap((lane) => lane.sounds))
        .flatMap((s) => (s.type === 'group' ? s.sounds : [s]))
        .map((s) => s.name);
      const family = familyForSounds(names);
      const groups = taikoGroupsForTime(piece.time).filter(
        (g) => !family || g.label.toLowerCase() === family
      );

      return m(
        'div',
        {
          class: `flex items-center gap-2 py-2 pr-3 border-b border-gray-200 dark:border-gray-700 group ${sideClass}`,
          style: decoration ?? { paddingLeft: '12px' },
        },
        [
          m(
            'div',
            {
              class:
                'line-drag-handle shrink-0 cursor-grab select-none text-gray-300 dark:text-gray-600 text-sm leading-none',
              title: 'Drag to reorder',
            },
            '⠿'
          ),
          m(
            'span',
            {
              class:
                'shrink-0 text-[10px] font-bold uppercase tracking-wide text-green-600 dark:text-green-400 select-none cursor-pointer',
              onclick: (e) => {
                e.stopPropagation();
                if (piece.lineSelectMode) piece.toggleLineSelection(section.id);
              },
              title: piece.lineSelectMode ? 'Click to select' : 'Jiuchi section',
            },
            'Jiuchi'
          ),
          // A native select rather than a button per drum: the button list wrapped
          // to several lines on a phone, and the OS picker costs one line.
          m(
            'select',
            {
              class: `min-w-0 bg-white dark:bg-gray-800 dark:text-white rounded px-1.5 py-1 text-xs font-medium border border-green-300 dark:border-green-700 ${
                piece.lineSelectMode ? 'opacity-50 pointer-events-none' : ''
              }`,
              value: section.taiko,
              disabled: piece.lineSelectMode,
              title: 'Taiko this jiuchi is played on',
              onclick: (e) => e.stopPropagation(),
              onchange: (e) => piece.setJiuchiSectionTaiko(section.id, e.target.value),
            },
            [
              // A section stranded on the other family's drum is filtered out of
              // `groups`; list it anyway so the select shows what it plays.
              groups.some((g) => g.taikos.some((t) => t.name === section.taiko))
                ? null
                : m('option', { value: section.taiko }, taikoLabel(section.taiko)),
              ...groups.map((group) =>
                m(
                  'optgroup',
                  { label: group.heading },
                  group.taikos.map((t) => m('option', { value: t.name }, taikoLabel(t.name)))
                )
              ),
            ]
          ),
          m(
            'button',
            {
              class: `shrink-0 ml-auto text-base leading-none ${player.isScope('jiuchi', section.id) ? 'text-green-600 dark:text-green-400' : 'text-green-500 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300'}`,
              onclick: (e) => {
                e.stopPropagation();
                player.toggleScope(piece, jiuchiSectionSlice(piece.lines, section.id), {
                  type: 'jiuchi',
                  id: section.id,
                });
              },
              title: player.isScope('jiuchi', section.id) ? 'Stop' : 'Play this jiuchi once',
            },
            player.isScope('jiuchi', section.id) ? '⏹' : '▶'
          ),
          m(
            'button',
            {
              class:
                'shrink-0 text-xs text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity',
              onclick: (e) => {
                e.stopPropagation();
                piece.removeJiuchiSection(section.id);
              },
              title: 'Remove jiuchi section',
            },
            '✕'
          ),
        ]
      );
    },
  };
}
