import { ATARIGANE_TAIKOS, HYOSHIGI_TAIKOS, KANE_TAIKOS } from './taikos.js';

// The hand percussion: Kane, Atarigane and Hyōshigi, one notation family each
// (the symbol set id's first segment), in straight and swing. Each lists the same
// jiuchis as the drum families so a score can be written on one of them.

const STRAIGHT_JIUCHIS = ['Gobu Gobu', 'Mitsu-uchi', 'Shiberoku'];
const SWING_JIUCHIS = ['Shichisan'];

// Rests and kakegoe calls, as in the drum families, so a part keeps them when it
// moves between instruments.
const CALLS_STRAIGHT = [
  { name: 'SU', duration: 2 },
  { name: "'", duration: 1 },
  { name: 'HUP', duration: 4 },
  { name: '[HU]', duration: 4 },
  { name: 'SO', duration: 4 },
  { name: 'RE', duration: 4 },
];

const CALLS_SWING = [
  { name: 'SU', duration: 2 },
  { name: "'", duration: 1 },
  { name: 'HUP', duration: 3 },
  { name: '[HU]', duration: 3 },
  { name: 'HA', duration: 3 },
  { name: 'SO', duration: 3 },
  { name: 'RE', duration: 3 },
];

/** Kane: either hand, so it can share a taiko set — TEN right, KEN left. */
export const KANE_STRAIGHT = {
  id: 'kane-straight',
  time: 4,
  taiko: KANE_TAIKOS,
  jiuchis: STRAIGHT_JIUCHIS,
  quick: ['TEN', 'KEN', 'ten', 'ken', 'SU'],
  symbols: [
    { name: 'TEN', duration: 2, hand: 'R', volume: 4 },
    { name: 'KEN', duration: 2, hand: 'L', volume: 4 },
    { name: 'ten', duration: 1, hand: 'R', volume: 3 },
    { name: 'ken', duration: 1, hand: 'L', volume: 3 },
    ...CALLS_STRAIGHT,
  ],
};

export const KANE_SWING = {
  id: 'kane-swing',
  time: 3,
  taiko: KANE_TAIKOS,
  jiuchis: SWING_JIUCHIS,
  quick: ['TEN', 'KEN', 'ten', 'ken', 'SU'],
  symbols: [
    { name: 'TEN', duration: 2, hand: 'R', volume: 4 },
    { name: 'KEN', duration: 2, hand: 'L', volume: 4 },
    { name: 'ten', duration: 1, hand: 'R', volume: 3 },
    { name: 'ken', duration: 1, hand: 'L', volume: 3 },
    ...CALLS_SWING,
  ],
};

/** Atarigane: both hands (held in one, struck with the other) — CHAN open, CHI
 *  damped, KI the edge. */
export const ATARIGANE_STRAIGHT = {
  id: 'atarigane-straight',
  time: 4,
  taiko: ATARIGANE_TAIKOS,
  jiuchis: STRAIGHT_JIUCHIS,
  quick: ['CHAN', 'CHI', 'KI', 'SU'],
  symbols: [
    { name: 'CHAN', duration: 2, hand: 'B', volume: 4 },
    { name: 'CHI', duration: 1, hand: 'B', volume: 3 },
    { name: 'KI', duration: 1, hand: 'B', volume: 3 },
    ...CALLS_STRAIGHT,
  ],
};

export const ATARIGANE_SWING = {
  id: 'atarigane-swing',
  time: 3,
  taiko: ATARIGANE_TAIKOS,
  jiuchis: SWING_JIUCHIS,
  quick: ['CHAN', 'CHI', 'KI', 'SU'],
  symbols: [
    { name: 'CHAN', duration: 2, hand: 'B', volume: 4 },
    { name: 'CHI', duration: 1, hand: 'B', volume: 3 },
    { name: 'KI', duration: 1, hand: 'B', volume: 3 },
    ...CALLS_SWING,
  ],
};

/** Hyōshigi: a clapper in each hand. */
export const HYOSHIGI_STRAIGHT = {
  id: 'hyoshigi-straight',
  time: 4,
  taiko: HYOSHIGI_TAIKOS,
  jiuchis: STRAIGHT_JIUCHIS,
  quick: ['KI', 'SU'],
  symbols: [{ name: 'KI', duration: 2, hand: 'B', volume: 4 }, ...CALLS_STRAIGHT],
};

export const HYOSHIGI_SWING = {
  id: 'hyoshigi-swing',
  time: 3,
  taiko: HYOSHIGI_TAIKOS,
  jiuchis: SWING_JIUCHIS,
  quick: ['KI', 'SU'],
  symbols: [{ name: 'KI', duration: 2, hand: 'B', volume: 4 }, ...CALLS_SWING],
};
