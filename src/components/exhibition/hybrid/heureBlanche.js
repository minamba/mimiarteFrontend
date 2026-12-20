import { bay } from './alluvionsMounts';

// Coordinates refer to the 1672 � 941 plates. Each stop corresponds to a GLB camera.
const stops = [
  // oculus et niche remontés (20/12/2026) : tableau ET plaque entiers sur le mur, au-dessus du sol et du rebord de la niche.
  ['oculus', bay(831, 395, 330, 240)],
  ['niche', bay(918, 400, 345, 240)],
  ['arcades', bay(852, 392, 382, 227)],
  ['roseaux', bay(930, 432, 423, 259)],
  ['banquette', bay(775, 379, 430, 260)],
  ['seuil', bay(823, 399, 420, 253)],
  ['retour', bay(825, 432, 420, 265)],
];

const overview = [
  bay(835, 426, 345, 263),
  bay(340, 475, 137, 108),
  bay(1380, 488, 111, 77),
];

const heureBlanche = {
  frameFinish: 'chene-clair',
  overviewClass: 'alluvions__scene--patio',
  lightByPlate: { oculus: [180, .16], niche: [155, .14], arcades: [105, .17], roseaux: [145, .14], banquette: [280, .16], seuil: [110, .17], retour: [255, .16], ensemble: [155, .13] },
  base: (process.env.PUBLIC_URL || '') + '/exhibitions/heure-blanche/',
  plateFor: view => typeof view === 'number' ? stops[view % stops.length][0]
    : view === 'intro' ? 'entree' : 'ensemble',
  mountsFor: view => typeof view === 'number' ? [stops[view % stops.length][1]]
    : view === 'intro' ? [] : overview,

};

export default heureBlanche;
