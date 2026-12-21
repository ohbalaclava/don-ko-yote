import { HIGH_TAIKOS } from './taikos.js';

export const HIGH_STRAIGHT = {
  id: 'high-straight',
  time: 4,
  taiko: HIGH_TAIKOS,
  jiuchis: ['Gobu Gobu', 'Mitsu-uchi', 'Shiberoku'],
  // Curated palette quick row (the collapsed palette on phones), in display
  // order. At most QUICK_MAX (symbolSets.js), so the row fits a 375px phone.
  quick: ['TEN', 'KEN', 'TE', 'KE', 'tsu', 'ku', 'SU'],
  symbols: [
    { name: 'TEN', duration: 4, hand: 'R', volume: 4 },
    { name: 'KEN', duration: 4, hand: 'L', volume: 4 },
    { name: 'TE', duration: 2, hand: 'R', volume: 4 },
    { name: 'KE', duration: 2, hand: 'L', volume: 4 },
    { name: 'zu', duration: 2, hand: 'R', volume: 2 },
    { name: 'tsu', duration: 2, hand: 'R', volume: 2 },
    { name: 'ku', duration: 2, hand: 'L', volume: 2 },
    { name: 'SU', duration: 2 },
    { name: 'ten', duration: 2, hand: 'R', volume: 3 },
    { name: 'ken', duration: 2, hand: 'L', volume: 3 },
    { name: 'te', duration: 1, hand: 'R', volume: 3 },
    { name: 'ke', duration: 1, hand: 'L', volume: 3 },
    { name: 're', duration: 1, hand: 'L', volume: 3 },
    { name: "s'", duration: 1 },
    { name: "'", duration: 1 },
    { name: 'un', duration: 1 },
    { name: 'HUP', duration: 4 },
    { name: '[HU]', duration: 4 },
    { name: 'SO', duration: 4 },
    { name: 'RE', duration: 4 },
  ],
};
