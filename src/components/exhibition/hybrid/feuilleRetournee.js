import { bay } from './alluvionsMounts';

const stops = [
  ['neige', bay(817, 427, 420, 261)],
  ['pin', bay(835, 426, 424, 232)],
  ['kaki', bay(833, 421, 333, 293)],
  ['encre', bay(857, 423, 338, 290)],
  ['toits', bay(1045, 429, 369, 248)],
  ['pont', bay(594, 433, 389, 237)],
  ['carrefour', bay(1032, 419, 326, 274)],
  ['aube', bay(836, 424, 373, 259)],
];

const overview = [
  {
    ...bay(565, 445, 314, 233),
    opening: [408, 310, 722, 363, 540, 570],
    depth: .85,
    light: [174, .16, .58],
  },
  { ...bay(1211, 455, 193, 128), artworkIndex: 4, light: [180, .27, .7] },
];

const feuilleRetournee = {
  base: (process.env.PUBLIC_URL || '') + '/exhibitions/la-feuille-retournee/',
  frameFinish: 'chene-clair',
  overviewClass: 'alluvions__scene--jardin-hiver',
  lightByPlate: {
    neige: [264, .18], pin: [178, .18], kaki: [144, .17], encre: [113, .17],
    toits: [176, .26], pont: [151, .28], carrefour: [202, .24], aube: [177, .13],
  },
  plateFor: view => typeof view === 'number' ? stops[view % stops.length][0]
    : view === 'intro' ? 'seuil' : 'ensemble',
  mountsFor: view => typeof view === 'number' ? [stops[view % stops.length][1]]
    : view === 'intro' ? [] : overview,
};

export default feuilleRetournee;
