import m from 'mithril';
import { scoreStore } from '../data/scoreStore.js';
import { EXAMPLES } from '../data/examples.js';
import { showToast } from './Toast.jsx';

/**
 * The bundled example scores as tappable rows. Shared by the home screen's
 * Examples sheet and the Load score sheet, so a new user finds them both before
 * and after opening a score.
 * @param {{ onLoaded?: () => void }} attrs - Called after an example has loaded.
 * @returns {object[]} Mithril vnodes.
 */
export function examplesList({ onLoaded }) {
  return EXAMPLES.map((example) =>
    m(
      'button',
      {
        key: example.id,
        class:
          'w-full text-left flex items-center gap-3 py-3 border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800',
        onclick: async () => {
          if (!scoreStore.confirmDiscard()) return;
          try {
            await scoreStore.loadExample(example);
            onLoaded?.();
          } catch (err) {
            showToast(`Could not load example: ${err.message}`);
          }
          m.redraw();
        },
      },
      m('div', { class: 'flex-1 min-w-0' }, [
        m('div', { class: 'font-medium dark:text-white' }, example.title),
        m('div', { class: 'text-xs text-gray-500 dark:text-gray-400 mt-0.5' }, example.blurb),
      ])
    )
  );
}

/**
 * Bottom sheet listing the example scores, opened from the home screen.
 * Attrs: `{ onClose, onLoaded }`.
 */
export function ExamplesSheet() {
  return {
    view({ attrs: { onClose, onLoaded } }) {
      return m(
        'div',
        { class: 'fixed inset-0 z-40 bg-black/50 flex flex-col justify-end', onclick: onClose },
        m(
          'div',
          {
            class:
              'bg-white dark:bg-gray-900 rounded-t-2xl shadow-2xl max-h-[85vh] overflow-y-auto',
            onclick: (e) => e.stopPropagation(),
          },
          [
            m('div', { class: 'flex justify-center pt-3 pb-1' }, [
              m('div', { class: 'w-10 h-1 bg-gray-300 dark:bg-gray-600 rounded-full' }),
            ]),
            m('div', { class: 'px-5 pb-8' }, [
              m('div', { class: 'flex items-center justify-between mb-1' }, [
                m('h2', { class: 'text-xl font-bold dark:text-white' }, 'Examples'),
                m(
                  'button',
                  {
                    class:
                      'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-2xl leading-none w-8 h-8 flex items-center justify-center',
                    onclick: onClose,
                    'aria-label': 'Close',
                  },
                  '×'
                ),
              ]),
              m(
                'p',
                { class: 'text-sm text-gray-500 dark:text-gray-400 mb-3' },
                'Open one to see what a score can do. Saving makes your own copy.'
              ),
              examplesList({
                onLoaded: () => {
                  onLoaded?.();
                  onClose();
                },
              }),
            ]),
          ]
        )
      );
    },
  };
}
