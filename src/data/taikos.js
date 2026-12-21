// The taikos each notation family is written for, shared by that family's straight
// and swing symbol sets. `name` is what a score stores, so an existing name never
// changes meaning: the tuning that came first keeps the bare name (Shime is high,
// Nagado / Katsugi / Okedo are low) and the other tuning gets a suffixed one.
// `drum` is the voice family the sample resolver and synth key on; `tuning` is
// absent for a drum offered in one tuning only.

/** Taikos written in the TEN / KEN notation. The first is the app's default. */
export const HIGH_TAIKOS = [
  { name: 'Shime', drum: 'Shime', tuning: 'high', skins: 1 },
  { name: 'Shime Low', drum: 'Shime', tuning: 'low', skins: 1 },
  { name: 'Katsugi High', drum: 'Katsugi', tuning: 'high', skins: 2 },
  { name: 'Katsugi', drum: 'Katsugi', tuning: 'low', skins: 2 },
  { name: 'Okedo High', drum: 'Okedo', tuning: 'high', skins: 1 },
];

/** Taikos written in the DON / KON notation. */
export const LOW_TAIKOS = [
  { name: 'Nagado High', drum: 'Nagado', tuning: 'high', skins: 1 },
  { name: 'Nagado', drum: 'Nagado', tuning: 'low', skins: 1 },
  { name: 'Okedo', drum: 'Okedo', tuning: 'low', skins: 1 },
  { name: 'Odaiko', drum: 'Odaiko', skins: 1 },
];
