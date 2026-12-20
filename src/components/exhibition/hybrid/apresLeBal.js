import { bay } from './alluvionsMounts';

const stops = [
  ['nappe', bay(820, 359, 455, 271)],
  ['velours', bay(845, 361, 435, 264)],
  ['parquet', bay(828, 330, 374, 219)],
  ['palier', bay(747, 382, 330, 220)],
  ['vitrail', bay(949, 362, 426, 250)],
  ['musique', bay(792, 354, 356, 227)],
  ['dernier', bay(865, 374, 445, 258)],
];

const overview = [bay(791, 307, 300, 203), bay(1390, 407, 145, 105)];

const apresLeBal = {
  lightByPlate: { banquet: [103, .23], nappe: [260, .22], velours: [263, .28], parquet: [245, .19], palier: [105, .16], vitrail: [106, .20], musique: [104, .25], dernier: [255, .17] },
  base: (process.env.PUBLIC_URL || '') + '/exhibitions/apres-le-bal/',
  frameFinish: 'acajou',
  directLightByPlate: { dernier: 'dernier-soleil.png' },
  overviewClass: 'alluvions__scene--banquet',
  plateFor: view => typeof view === 'number' ? stops[view % stops.length][0]
    : view === 'intro' ? 'vestibule' : 'banquet',
  mountsFor: view => typeof view === 'number' ? [stops[view % stops.length][1]]
    : view === 'intro' ? [] : overview,
};

export default apresLeBal;
