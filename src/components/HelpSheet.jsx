import m from 'mithril';
import { VERSION } from '../version.js';

/**
 * A collapsible help section, collapsed by default. Open state is per
 * instance, so every section folds again the next time the sheet opens.
 */
function Section() {
  let open = false;
  return {
    view({ attrs: { title }, children }) {
      return m('div', { class: 'border-b border-gray-200 dark:border-gray-700' }, [
        m(
          'button',
          {
            type: 'button',
            class: 'w-full flex items-center gap-2 py-4 text-left',
            'aria-expanded': String(open),
            onclick: () => {
              open = !open;
            },
          },
          [
            m(
              'span',
              {
                class: `text-gray-400 dark:text-gray-500 text-sm transition-transform ${
                  open ? '' : '-rotate-90'
                }`,
              },
              '▾'
            ),
            m(
              'h3',
              {
                class:
                  'text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400',
              },
              title
            ),
          ]
        ),
        open && m('div', { class: 'flex flex-col gap-1.5 pb-4' }, children),
      ]);
    },
  };
}

function Row() {
  return {
    view({ attrs: { label, desc } }) {
      return m('div', { class: 'flex gap-3 text-sm' }, [
        m('span', { class: 'shrink-0 font-medium dark:text-white w-28' }, label),
        m('span', { class: 'text-gray-500 dark:text-gray-400' }, desc),
      ]);
    },
  };
}

export function HelpSheet() {
  return {
    view({ attrs: { onClose } }) {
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
              m('div', { class: 'py-4 border-b border-gray-200 dark:border-gray-700' }, [
                m('div', { class: 'flex items-center justify-between mb-1' }, [
                  m('div', { class: 'flex items-baseline gap-2' }, [
                    m('span', { class: 'text-lg font-bold dark:text-white' }, 'kuchi·shoga'),
                    m('span', { class: 'text-sm text-gray-400 dark:text-gray-500' }, [
                      'v',
                      VERSION,
                    ]),
                  ]),
                  m(
                    'button',
                    {
                      class:
                        'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-2xl leading-none w-8 h-8 flex items-center justify-center',
                      onclick: onClose,
                    },
                    '×'
                  ),
                ]),
                m(
                  'p',
                  { class: 'text-sm text-gray-500 dark:text-gray-400 mb-2' },
                  'A mobile-first app for composing taiko drum sheet music using kuchi shoga syllables, with audio playback and PDF export.'
                ),
                m(
                  'a',
                  {
                    href: 'mailto:dev@disnae.org',
                    class: 'text-sm text-indigo-600 dark:text-indigo-400',
                  },
                  'dev@disnae.org'
                ),
              ]),

              m('div', { class: 'pt-4 mb-2' }, [
                m('h2', { class: 'text-xl font-bold dark:text-white' }, 'How to use'),
              ]),

              m(Section, { title: 'Sounds palette' }, [
                m(Row, { label: 'Tap a sound', desc: 'Adds it to the end of the selected line.' }),
                m(Row, {
                  label: 'On a phone',
                  desc: 'The palette folds to one quick row of the commonest sounds, with the rest tile and ⌫. Tap the chevron on its left to open the full palette, and again to fold it; it stays the way you left it.',
                }),
                m(Row, {
                  label: 'Drag a sound',
                  desc: 'Drop it onto any line to add it there — any part’s line, not only the selected one. A drum whose vocabulary has no such sound says so instead of taking it.',
                }),
                m(Row, {
                  label: 'Rest tiles',
                  desc: '— is a numbered rest: one beat of silence, numbered by where it falls in the line. T is a blank beat for an instruction with no strike.',
                }),
                m(Row, {
                  label: 'Tap a pattern',
                  desc: "Adds the pattern's tiles to the selected line.",
                }),
                m(Row, {
                  label: 'Patterns button',
                  desc: 'The stock patterns written for the selected drum — tap one to add it. Patterns you save yourself sit in the palette itself.',
                }),
              ]),

              m(Section, { title: 'Lines' }, [
                m(Row, {
                  label: 'Tap a line',
                  desc: 'Selects it — new sounds are added here and a ▶ play button appears.',
                }),
                m(Row, { label: '✕', desc: 'Remove the line and all its sounds.' }),
              ]),

              m(Section, { title: 'Parts (several drums)' }, [
                m(Row, {
                  label: 'Add a part',
                  desc: "Score settings ♩ → Parts, or + More → + Part at the foot of the score. Each part is one drum with its own lane in every row, read down the page like a conductor's score.",
                }),
                m(Row, {
                  label: 'Part badges',
                  desc: 'Each lane is labelled with a two-letter badge — the part name’s initials, or its drum. Tap one to edit that part: name, drum, player, volume, mute, solo, order and remove. A muted part is struck through in amber, a soloed one is green.',
                }),
                m(Row, {
                  label: 'Changing the drum',
                  desc: 'Once a part has sounds, only drums that have every one of them are offered: the high drums speak ten/ken and the low ones don/kon, so there is no sound to carry across. Clear the part to move it freely.',
                }),
                m(Row, {
                  label: 'Kane, Atarigane, Hyōshigi',
                  desc: 'The hand percussion, under Kane & Hyōshigi in every drum picker. Kane is TEN (right) and KEN (left), so it can be one of a player’s drums. Atarigane (CHAN, CHI, KI) and Hyōshigi (KI) take both hands, so they can’t join a player’s set.',
                }),
                m(Row, {
                  label: 'Player (taiko set)',
                  desc: 'Give two or more neighbouring parts the same player in Parts and a purple [ bracket links their lanes — one person playing several drums. The player’s name is in each part’s badge sheet and on the printed score.',
                }),
                m(Row, {
                  label: 'A set is one path',
                  desc: 'A new sound lands at the end of the whole set, whichever of the player’s drums you add it to, and the other lanes stay blank there — no rests to type, so the set reads as one line of playing moving across the drums.',
                }),
                m(Row, {
                  label: 'Drop into a blank',
                  desc: 'On a player’s drums, drag a sound in from the palette and it sounds at the beat you dropped it on rather than at the end of the set — the trailing space after the last strike included. Drop it on a tile instead and it lands beside that tile.',
                }),
                m(Row, {
                  label: 'Moving closes the gap',
                  desc: 'Moving a tile within a player’s drums never leaves silence behind: the set closes up, so there is no beat where none of the drums is played. For silence the player really waits through, place a rest.',
                }),
                m(Row, {
                  label: '⇤ Align',
                  desc: 'Two of the player’s drums struck at once: add the second strike as usual (it lands after the first), then tap it and ⇤ Align to pull it back onto the previous strike. Use different hands — the same hand twice is marked amber.',
                }),
                m(Row, {
                  label: 'Amber bar',
                  desc: 'Two hands only: a strike with an amber bar along its foot asks the player for the same hand twice, or for a third stroke at once. A warning, not a block.',
                }),
                m(Row, {
                  label: 'Leaving a set',
                  desc: 'Take a part out of a set and its blanks are filled back in as rest tiles, so it becomes an ordinary part playing exactly the same timing.',
                }),
                m(Row, {
                  label: 'Beats line up',
                  desc: 'Every part shares one tempo and beat grid, so beat 3 of one part sits above beat 3 of the next. Lanes never wrap — scroll sideways and the part badges stay pinned to the left.',
                }),
                m(Row, {
                  label: 'M / S',
                  desc: 'Mute a part (saved with the score) or solo one for practice (this session only). Both apply from the next play.',
                }),
              ]),

              m(Section, { title: 'Tiles' }, [
                m(Row, {
                  label: 'Tap a tile',
                  desc: 'Opens the inline editor: hand (L/B/R), instruction text, accent, volume, duration, ligature join, back skin where the drum has one, ⇤ Align on a player’s drums, and remove.',
                }),
                m(Row, {
                  label: 'Long-press',
                  desc: 'Hold a tile for half a second to enter tile select mode with that tile selected; keep holding and slide along the line to select a run.',
                }),
                m(Row, {
                  label: 'Drag a tile',
                  desc: 'Reorder within a row, or move to another row of the same part. On a player’s drums, where you drop it is when it sounds.',
                }),
              ]),

              m(Section, { title: 'Editor' }, [
                m(Row, {
                  label: '⌫',
                  desc: 'Beside the Sounds heading (in the quick row on a phone): deletes the last tile on the selected line. Backspace does the same (or deletes the tile selection) when focus is not in a text field.',
                }),
                m(Row, { label: '↺ / ↻', desc: 'Undo and redo (Ctrl+Z / Ctrl+Y).' }),
                m(Row, { label: '− / +', desc: 'Nudge the tempo by 5 BPM for practice.' }),
              ]),

              m(Section, { title: 'Keyboard (desktop)' }, [
                m(Row, {
                  label: 'Type letters',
                  desc: 'Add the first sound in the palette starting with that letter (d → Don). Full stop (.) adds a rest.',
                }),
                m(Row, {
                  label: 'Space',
                  desc: 'Play or stop the piece. Shift+Space plays the selected line.',
                }),
                m(Row, {
                  label: '↑ / ↓ / Enter',
                  desc: 'Move the line selection; Enter adds a new line below it.',
                }),
                m(Row, {
                  label: 'Alt+↑ / ↓',
                  desc: 'Move to the part above or below in the same row (ensemble scores).',
                }),
                m(Row, {
                  label: 'Esc',
                  desc: 'Close the open sheet or tile editor, or cancel selection.',
                }),
                m(Row, {
                  label: 'Ctrl+D',
                  desc: 'Duplicate the selected line (or the line selection).',
                }),
                m(Row, {
                  label: 'Ctrl+X / C / V',
                  desc: 'Cut, copy or paste the tile or line selection; paste with nothing selected lands on the selected line.',
                }),
                m(Row, {
                  label: 'Ctrl+S · + / − · ?',
                  desc: 'Save · nudge BPM · open this help.',
                }),
              ]),

              m(Section, { title: 'Select — tiles' }, [
                m(Row, {
                  label: 'Select button',
                  desc: 'Enter tile select mode. Tap tiles to build a contiguous selection. ✕ cancels.',
                }),
                m(Row, {
                  label: 'Cut · Copy · Paste',
                  desc: 'Copy the selected tiles to the clipboard (Cut also removes them); Paste puts them after the selection, or at the end of the selected line. Another drum keeps the sounds it has and skips the rest. Once something is copied, Paste also shows in the toolbar.',
                }),
                m(Row, {
                  label: 'Save pattern',
                  desc: 'Save the selected tiles as a named pattern in the palette.',
                }),
                m(Row, {
                  label: 'Delete',
                  desc: 'Remove all selected tiles at once.',
                }),
              ]),

              m(Section, { title: 'Select — lines' }, [
                m(Row, {
                  label: 'Lines button',
                  desc: 'Shown beside ✕ while selecting: switches tile select to line select. Tap any row (lines, headings, notes) to select it; Tiles switches back.',
                }),
                m(Row, {
                  label: 'Cut · Copy · Paste',
                  desc: 'Copy whole rows, every part with them, and paste them after the selection — into this score or another. Copied text reads as kuchi shoga anywhere else, and text like “DON do ko” pastes back in.',
                }),
                m(Row, { label: 'Duplicate', desc: 'Insert copies of the selected rows below.' }),
                m(Row, {
                  label: 'Repeat',
                  desc: 'Wrap the selected rows in a repeat block. Set a count; the block plays that many times during playback and in the PDF.',
                }),
                m(Row, { label: 'Delete', desc: 'Remove the selected rows.' }),
              ]),

              m(Section, { title: 'Repeats' }, [
                m(Row, {
                  label: 'Single-line',
                  desc: 'A single-line repeat shows a ×N badge on the line. Use − and + to change the count; tapping − at 2 removes the repeat.',
                }),
                m(Row, {
                  label: 'Block repeat row',
                  desc: 'An orange row spans a multi-line repeat block. Use − / + to adjust the count and ▶ to preview the block.',
                }),
              ]),

              m(Section, { title: 'Structure rows' }, [
                m(Row, {
                  label: '+ More',
                  desc: 'The add bar under the selected line shows + Line alone; tap + More for the rarer row types below (and + Part).',
                }),
                m(Row, {
                  label: '+ Heading',
                  desc: 'Tap to edit the name. The ▶ button previews all lines between this heading and the next.',
                }),
                m(Row, {
                  label: '+ Note',
                  desc: 'Free-text annotation that appears between lines.',
                }),
                m(Row, { label: '+ Divider', desc: 'Visual separator between sections.' }),
                m(Row, {
                  label: '+ Jiuchi',
                  desc: 'Insert a jiuchi section — an inline base rhythm (see below).',
                }),
                m(Row, {
                  label: 'Drag ⠿',
                  desc: 'All row types can be reordered by dragging their grip handle.',
                }),
              ]),

              m(Section, { title: 'Jiuchi sections' }, [
                m(Row, {
                  label: 'What it is',
                  desc: 'A green marker row that starts a base-rhythm region. The sound lines below it, up to the next heading, divider or jiuchi section, define one loop of the jiuchi.',
                }),
                m(Row, {
                  label: 'During playback',
                  desc: 'The definition lines are skipped in the main melody and instead loop under the rest of the score until the next jiuchi section.',
                }),
                m(Row, {
                  label: 'Taiko picker',
                  desc: "Choose which drum the section is written for. Its symbols become the palette while authoring the section's lines.",
                }),
                m(Row, { label: '▶ (jiuchi)', desc: 'Preview one loop of the jiuchi on its own.' }),
                m(Row, {
                  label: 'Metronome',
                  desc: 'Adding a jiuchi section turns on Play custom jiuchi in the metronome ▲, so playback loops your authored rhythm. Turn it off there anytime.',
                }),
              ]),

              m(Section, { title: 'Playback' }, [
                m(Row, {
                  label: '▶ (toolbar)',
                  desc: 'Play the whole piece. Tap again (⏹) to stop.',
                }),
                m(Row, {
                  label: '▶ (line)',
                  desc: 'Preview the selected line once, ignoring its repeat count.',
                }),
                m(Row, {
                  label: '▶ (heading)',
                  desc: 'Preview the section beneath this heading.',
                }),
                m(Row, {
                  label: '▶ (repeat block)',
                  desc: 'Preview the repeated block with its repeats applied.',
                }),
              ]),

              m(Section, { title: 'Metronome/Jiuchi ▲' }, [
                m(Row, {
                  label: 'Enable',
                  desc: 'Play a beat track alongside the score during playback. These settings are saved with the score.',
                }),
                m(Row, {
                  label: 'Count-in',
                  desc: 'Play one bar of click sounds before playback begins (applies to every score).',
                }),
                m(Row, {
                  label: 'Play custom jiuchi',
                  desc: "Off: tick the score's own jiuchi. On: loop the score's jiuchi sections as drum rhythms instead — head-only, emphasise, and Shime grey out since nothing ticks. Needs a jiuchi section in the score.",
                }),
                m(Row, {
                  label: 'Head beat only',
                  desc: 'Tick once per beat instead of on every subdivision.',
                }),
                m(Row, { label: 'Emphasise head', desc: 'Accent the start of each beat.' }),
                m(Row, {
                  label: 'Use Shime sound',
                  desc: 'Tick with the Shime TEN sample instead of a synth click.',
                }),
                m(Row, { label: 'Volume', desc: 'Level of the metronome track.' }),
                m(Row, {
                  label: 'Practice loop',
                  desc: "Loop a jiuchi on its own without playing the score. Pick a source — a tick, drum strikes on any taiko, one of the score's own custom jiuchi sections (played on the taiko it was written for), or All sections to cycle through every section in score order — and a BPM, then ▶ to start and ⏹ to stop. The source and BPM aren't saved with the score.",
                }),
              ]),

              m(Section, { title: 'Score settings ♩' }, [
                m(Row, {
                  label: 'Parts',
                  desc: 'The list of parts: name, drum, player, volume, mute, solo, order and remove, plus + Add part. A one-drum score sets its drum here too.',
                }),
                m(Row, {
                  label: 'Jiuchi',
                  desc: 'The base rhythm chosen when the score was created (shown for reference).',
                }),
                m(Row, {
                  label: 'Beats per line',
                  desc: 'Maximum beats per line. A one-drum score wraps the overflow onto the next row; with several parts the lanes scroll sideways instead, so the beats stay in line.',
                }),
                m(Row, { label: 'BPM', desc: 'Tempo used for playback.' }),
                m(Row, {
                  label: 'Use volume',
                  desc: 'Show per-tile volume controls and play with accents.',
                }),
                m(Row, { label: 'Author', desc: 'Composer name, included in exports.' }),
                m(Row, { label: 'Version', desc: 'Version label, included in exports.' }),
                m(Row, { label: 'Background', desc: 'Upload an image displayed in the score.' }),
              ]),

              m(Section, { title: 'App settings (☰ → App settings)' }, [
                m(Row, {
                  label: 'Proportional tiles',
                  desc: 'Tile width reflects its beat duration. A score with several parts is always proportional, so the parts keep their columns.',
                }),
                m(Row, {
                  label: 'Font',
                  desc: 'Typeface used for tile names and the score title.',
                }),
                m(Row, { label: 'Dark mode', desc: 'Switch between light and dark themes.' }),
                m(Row, {
                  label: 'Colour-coded tiles',
                  desc: 'Tint tiles by hand and skin; a stronger colour is louder. The PDF is tinted too.',
                }),
                m(Row, {
                  label: 'UI sounds',
                  desc: 'Audible feedback when tapping and dragging tiles.',
                }),
                m(Row, {
                  label: 'Playback volume',
                  desc: 'Master output level — compensate for quiet or loud devices.',
                }),
                m(Row, {
                  label: 'Use volume (default)',
                  desc: 'Whether new scores start with volume mode on.',
                }),
                m(Row, {
                  label: 'Author (default)',
                  desc: 'Pre-fill the author field on new scores.',
                }),
                m(Row, {
                  label: 'Background (default)',
                  desc: 'Default background image applied to new scores.',
                }),
              ]),

              m(Section, { title: 'Menu ☰' }, [
                m(Row, {
                  label: 'New',
                  desc: 'Start a fresh score: choose a taiko and a jiuchi. Tempo carries over from the score you were on — change it with the toolbar BPM stepper.',
                }),
                m(Row, {
                  label: 'Load',
                  desc: 'Open a score from browser storage. Saving is the 💾 button in the header (Ctrl+S); an amber dot on it means unsaved edits.',
                }),
                m(Row, {
                  label: 'Export',
                  desc: 'Download the score as a printable A4 PDF or as a portable JSON file.',
                }),
                m(Row, {
                  label: 'Import',
                  desc: 'Load a score or pattern library from a JSON file.',
                }),
                m(Row, {
                  label: 'Examples',
                  desc: 'Ready-made scores showing what the app can do: a solo, a changing custom jiuchi and an ensemble. On the home screen and at the foot of Load; saving one makes your own copy.',
                }),
                m(Row, {
                  label: 'App settings',
                  desc: 'Preferences that apply to every score (see above).',
                }),
                m(Row, { label: 'Clear', desc: 'Remove all sounds from the current score.' }),
                m(Row, { label: 'Help', desc: 'This guide (or press ? with a keyboard).' }),
              ]),
            ]),
          ]
        )
      );
    },
  };
}
