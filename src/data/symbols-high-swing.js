import { HIGH_TAIKOS } from './taikos.js';

export const HIGH_SWING = {
  id: 'high-swing',
  time: 3,
  taiko: HIGH_TAIKOS,
  jiuchis: ['Shichisan'],
  // Curated palette quick row (the collapsed palette on phones), in display
  // order. At most QUICK_MAX (symbolSets.js), so the row fits a 375px phone.
  quick: ['TEN', 'KEN', "TE'", 'KE', 'tsu', 'ku', 'SU'],
  symbols: [
    { name: 'TEN', duration: 3, hand: 'R', volume: 4 },
    { name: 'KEN', duration: 3, hand: 'L', volume: 4 },
    { name: "TE'", duration: 2, hand: 'R', volume: 4 },
    { name: 'TE', duration: 1, hand: 'R', volume: 4 },
    { name: 'KE', duration: 1, hand: 'L', volume: 4 },
    { name: 'SU', duration: 2 },
    { name: "tsu'", duration: 2, hand: 'R', volume: 2 },
    { name: 'tsu', duration: 1, hand: 'R', volume: 2 },
    { name: 'ku', duration: 1, hand: 'L', volume: 2 },
    { name: "zu'", duration: 2, hand: 'R', volume: 2 },
    {
      name: 'zu',
      volume: 2,
      alternatives: [
        { hand: 'R', duration: 1 },
        { hand: 'L', duration: 1 },
        { hand: 'B', duration: 3 },
      ],
    },
    { name: 'su', duration: 2 },
    { name: 'ten', duration: 2, hand: 'R', volume: 3 },
    { name: 'ken', duration: 2, hand: 'L', volume: 3 },
    { name: 'te', duration: 1, hand: 'R', volume: 3 },
    { name: 'ke', duration: 1, hand: 'L', volume: 3 },
    { name: 're', duration: 1, hand: 'L', volume: 3 },
    { name: "s'", duration: 1 },
    { name: "'", duration: 1 },
    { name: 'un', duration: 1 },
    { name: 'HUP', duration: 3 },
    { name: '[HU]', duration: 3 },
    { name: 'HA', duration: 3 },
    { name: 'SO', duration: 3 },
    { name: 'RE', duration: 3 },
  ],
};
