import { bay } from './alluvionsMounts';

const stops = [
  ['crete', bay(833, 403, 454, 262)],
  ['lagune', bay(905, 404, 465, 262)],
  ['cap', bay(813, 403, 457, 250)],
  ['cedre', bay(987, 404, 359, 277)],
  ['mont', bay(895, 409, 467, 254)],
  ['salins', bay(802, 416, 461, 251)],
  ['lueur', bay(932, 470, 427, 255)],
];

const overview = [
  { ...bay(915, 412, 379, 235), light: [105, .17] },
  { ...bay(1430, 461, 128, 83), light: [165, .14] },
];

const paysageTraverse = {
  base: (process.env.PUBLIC_URL || '') + '/exhibitions/le-paysage-traverse/',
  frameFinish: 'chene-fume',
  overviewClass: 'alluvions__scene--belvedere',
  lightByPlate: {
    crete: [259, .19], lagune: [106, .20], cap: [262, .18], cedre: [97, .16],
    mont: [112, .16], salins: [264, .17], lueur: [259, .22],
  },
  directLightByPlate: { lueur: 'lueur-soleil.png' },
  plateFor: view => typeof view === 'number' ? stops[view % stops.length][0]
    : view === 'intro' ? 'seuil' : 'ensemble',
  mountsFor: view => typeof view === 'number' ? [stops[view % stops.length][1]]
    : view === 'intro' ? [] : overview,
};

export default paysageTraverse;
