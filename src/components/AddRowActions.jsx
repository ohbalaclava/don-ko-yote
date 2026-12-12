import m from 'mithril';
import { piece } from '../data/piece.js';
import { scrollToScoreBottom } from '../scroll.js';

const PRIMARY_BTN =
  'text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300';
const BTN =
  'text-sm font-semibold text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200';
const JIUCHI_BTN =
  'text-sm font-semibold text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-300';

/**
 * The contextual "add row" toolbar. Rendered after the selected line (and as a
 * fallback at the foot of the score when no line is selected); each button adds
 * its row immediately after the selected line via the matching `piece` method.
 *
 * Only `+ Line` is shown: it is the one addition a score of any size makes
 * constantly, and the five rarer row types at equal weight beside it hid it.
 * The rest sit behind `+ More`, which collapses again after an add and whenever
 * the toolbar moves to another line (a fresh component instance).
 *
 * `+ Part` is the odd one out — it adds a lane to every system rather than a row,
 * which is how a one-part score grows into an ensemble, so it skips the
 * scroll-to-bottom the positional adds need. It lives under `+ More` because a
 * solo score never wants it; `PartsSection`'s `+ Add part` is the other way in.
 */
export function AddRowActions() {
  let moreOpen = false;

  return {
    view() {
      const act = (fn) => () => {
        fn();
        moreOpen = false;
        scrollToScoreBottom();
      };
      return m(
        'div',
        {
          class: 'score-actions px-3 py-2 flex flex-wrap items-center gap-3',
          onclick: (e) => e.stopPropagation(),
        },
        [
          m('button', { class: PRIMARY_BTN, onclick: act(() => piece.addLine()) }, '+ Line'),
          m(
            'button',
            {
              class: BTN,
              onclick: () => {
                moreOpen = !moreOpen;
              },
              title: 'More row types',
              'aria-expanded': String(moreOpen),
            },
            moreOpen ? '+ More ▴' : '+ More ▾'
          ),
          moreOpen
            ? [
                m('button', { class: BTN, onclick: act(() => piece.addHeading()) }, '+ Heading'),
                m('button', { class: BTN, onclick: act(() => piece.addNote()) }, '+ Note'),
                m('button', { class: BTN, onclick: act(() => piece.addDivider()) }, '+ Divider'),
                m(
                  'button',
                  { class: JIUCHI_BTN, onclick: act(() => piece.addJiuchiSection()) },
                  '+ Jiuchi'
                ),
                m(
                  'button',
                  {
                    class: BTN,
                    onclick: () => {
                      moreOpen = false;
                      piece.addPart();
                    },
                    title: 'Add a part to every row',
                  },
                  '+ Part'
                ),
              ]
            : null,
        ]
      );
    },
  };
}
