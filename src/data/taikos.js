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

// The hand percussion: one instrument per family, each with its own vocabulary.
// `label` is the display name where the stored (ASCII) name lacks its diacritic;
// `twoHanded` marks an instrument that takes both of the player's hands, so it can
// never share a taiko set (one player on several drums) with anything else.

/** The kane hand gong, struck with either hand (TEN right, KEN left). */
export const KANE_TAIKOS = [{ name: 'Kane', drum: 'Kane', skins: 1 }];

/** The atarigane: held in one hand and struck with the other. */
export const ATARIGANE_TAIKOS = [
  { name: 'Atarigane', drum: 'Atarigane', skins: 1, twoHanded: true },
];

/** The hyōshigi wooden clappers, one in each hand. */
export const HYOSHIGI_TAIKOS = [
  { name: 'Hyoshigi', label: 'Hyōshigi', drum: 'Hyoshigi', skins: 1, twoHanded: true },
];
