/**
 * The bundled example scores offered to new users from the home screen and the
 * Load score sheet. Each is an exported score (the `scoreStore.exportJson`
 * shape), loaded through `scoreStore.loadExample` exactly like an imported file,
 * so a polished copy exported from the app can replace a file here unchanged.
 * `load` is a dynamic import so the scores stay out of the main bundle.
 */
export const EXAMPLES = [
  {
    id: 'solo',
    title: 'Solo',
    blurb: 'One drum: sections, repeats, rests and kakegoe.',
    load: () => import('./examples/solo.json'),
  },
  {
    id: 'jiuchi-change',
    title: 'Changing jiuchi',
    blurb: 'Custom Shime jiuchi that changes part way through.',
    load: () => import('./examples/jiuchi-change.json'),
  },
  {
    id: 'ensemble',
    title: 'Ensemble',
    blurb: 'Several parts, including one player on two drums.',
    load: () => import('./examples/ensemble.json'),
  },
];
