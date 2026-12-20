import { bay } from './alluvionsMounts';

const stops = [
  ['front', bay(824, 409, 510, 305)],
  ['beton', bay(843, 424, 490, 295)],
  ['decharge', bay(838, 392, 410, 260)],
  ['passage', bay(895, 485, 330, 209)],
  ['accalmie', bay(829, 391, 458, 260)],
  ['fente', bay(935, 384, 460, 270)],
  ['retrait', bay(852, 414, 450, 257)],
];
const middleWall = {
  ...bay(662, 472, 117, 90),
  opening: [603, 431, 721, 421, 522, 512],
  depth: .8,
};
const overview = [
  bay(1200, 448, 324, 218),
  middleWall,
  bay(446, 511, 65, 41),
];

const bassePression = {
  frameFinish: 'graphite',
  overviewClass: 'alluvions__scene--littoral',
  lightByPlate: { beton: [92, .35], front: [120, .25], decharge: [180, .27], passage: [115, .24], accalmie: [310, .28], fente: [105, .21], retrait: [125, .22], 'rampe-littorale': [115, .20] },
  base: (process.env.PUBLIC_URL || '') + '/exhibitions/basse-pression/',
  plateFor: view => typeof view === 'number' ? stops[view % stops.length][0]
    : view === 'intro' ? 'entree' : 'rampe-littorale',
  mountsFor: view => typeof view === 'number' ? [stops[view % stops.length][1]]
    : view === 'intro' ? [] : overview,
};

export default bassePression;
