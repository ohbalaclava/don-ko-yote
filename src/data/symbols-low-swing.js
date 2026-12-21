import { LOW_TAIKOS } from './taikos.js';

export const LOW_SWING = {
  id: 'low-swing',
  time: 3,
  taiko: LOW_TAIKOS,
  jiuchis: ['Shichisan'],
  // Curated palette quick row (the collapsed palette on phones), in display
  // order. At most QUICK_MAX (symbolSets.js), so the row fits a 375px phone.
  quick: ['DON', 'KON', "DO'", 'KO', 'KA', 'RA', 'KI', 'SU'],
  symbols: [
    { name: 'DON', duration: 3, hand: 'R', volume: 4 },
    { name: 'KON', duration: 3, hand: 'L', volume: 4 },
    { name: 'KI', duration: 3, hand: 'B', volume: 4 },
    { name: "DO'", duration: 2, hand: 'R', volume: 4 },
    { name: 'DO', duration: 1, hand: 'R', volume: 4 },
    { name: 'KO', duration: 1, hand: 'L', volume: 4 },
    { name: "KA'", duration: 2, hand: 'R', volume: 4 },
    { name: 'KA', duration: 1, hand: 'R', volume: 4 },
    { name: 'RA', duration: 1, hand: 'L', volume: 4 },
    { name: 'SU', duration: 2 },
    { name: 'don', duration: 2, hand: 'R', volume: 2 },
    { name: 'kon', duration: 2, hand: 'L', volume: 2 },
    { name: 'do', duration: 1, hand: 'R', volume: 2 },
    { name: 'ko', duration: 1, hand: 'L', volume: 2 },
    { name: 'ro', duration: 1, hand: 'L', volume: 2 },
    { name: 'ka', duration: 1, hand: 'L', volume: 2 },
    { name: 'ra', duration: 1, hand: 'L', volume: 2 },
    { name: 'su', duration: 1 },
    { name: 'un', duration: 1 },
    { name: "'", duration: 1 },
    { name: 'HUP', duration: 3 },
    { name: '[HU]', duration: 3 },
    { name: 'HA', duration: 3 },
    { name: 'SO', duration: 3 },
    { name: 'RE', duration: 3 },
  ],
  patterns: [
    {
      name: "DO'KA",
      sounds: ['DO', "'", 'KA'],
    },
    {
      name: "DOKA'",
      sounds: ['DO', 'KA', "'"],
    },
    {
      name: 'DOKAKO',
      sounds: ['DO', 'KA', 'KO'],
    },
    {
      name: 'DOKODO',
      sounds: ['DO', 'KO', 'DO'],
    },
    {
      name: 'DOKOKA',
      sounds: ['DO', 'KO', 'KA'],
    },
    {
      name: 'DOKOkoro',
      sounds: ['DO', 'KO', 'ko', 'ro'],
    },
    {
      name: 'DOkoroKO',
      sounds: ['DO', 'ko', 'ro', 'KO'],
    },
    {
      name: 'DOkoroSU',
      sounds: ['DO', 'ko', 'ro', 'SU'],
    },
    {
      name: "DON'koro",
      sounds: ['DON', "'", 'ko', 'ro'],
    },
    {
      name: 'DORAKA',
      sounds: ['DO', 'RA', 'KA'],
    },
    {
      name: "KA'DO",
      sounds: ['KA', "'", 'DO'],
    },
    {
      name: "KA'KA",
      sounds: ['KA', "'", 'KA'],
    },
    {
      name: "KADO'",
      sounds: ['KA', 'DO', "'"],
    },
    {
      name: 'KADOKA',
      sounds: ['KA', 'DO', 'KA'],
    },
    {
      name: 'KADOKO',
      sounds: ['KA', 'DO', 'KO'],
    },
    {
      name: "KAKA'",
      sounds: ['KA', 'KA', "'"],
    },
    {
      name: 'KARADO',
      sounds: ['KA', 'RA', 'DO'],
    },
    {
      name: 'KARAKA',
      sounds: ['KA', 'RA', 'KA'],
    },
    {
      name: "KI'KI",
      sounds: ['KI', "'", 'KI'],
    },
    {
      name: "KI'koro",
      sounds: ['KI', "'", 'ko', 'ro'],
    },
    {
      name: "KIKI'",
      sounds: ['KI', 'KI', "'"],
    },
    {
      name: "koro'KI",
      sounds: ['ko', 'ro', "'", 'KI'],
    },
    {
      name: "koro'UN",
      sounds: ['ko', 'ro', "'", 'un'],
    },
    {
      name: 'koroDOKO',
      sounds: ['ko', 'ro', 'DO', 'KO'],
    },
    {
      name: 'koroDON',
      sounds: ['ko', 'ro', 'DON'],
    },
    {
      name: 'koroSUKO',
      sounds: ['ko', 'ro', 'SU', 'KO'],
    },
    {
      name: "SU'koro",
      sounds: ['SU', "'", 'ko', 'ro'],
    },
    {
      name: 'SUDOKA',
      sounds: ['SU', 'DO', 'KA'],
    },
    {
      name: 'SUDOKO',
      sounds: ['SU', 'DO', 'KO'],
    },
    {
      name: 'SUKADO',
      sounds: ['SU', 'KA', 'DO'],
    },
    {
      name: 'SUKARA',
      sounds: ['SU', 'KA', 'RA'],
    },
    {
      name: 'SUKIKI',
      sounds: ['SU', 'KI', 'KI'],
    },
    {
      name: 'SUKOkoro',
      sounds: ['SU', 'KO', 'ko', 'ro'],
    },
    {
      name: "SUkoro'",
      sounds: ['SU', 'ko', 'ro', "'"],
    },
    {
      name: 'SUkoroKO',
      sounds: ['SU', 'ko', 'ro', 'KO'],
    },
  ],
};
