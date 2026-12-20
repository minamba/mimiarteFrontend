import { bay } from './alluvionsMounts';

const stops = [
  ['allee', bay(820, 401, 414, 264)],
  ['ambre', bay(906, 443, 390, 268)],
  ['verriere', bay(837, 406, 410, 260)],
  ['vitre', bay(866, 411, 421, 256)],
  ['bassin', bay(830, 391, 390, 249)],
  ['citronnier', bay(834, 409, 414, 268)],
  ['dallage', bay(835, 421, 420, 265)],
];

const overview = [
  { ...bay(372, 418, 154, 244), opening: [295, 285, 449, 315, 529, 543], depth: .86, light: [265, .13, .48] },
  { ...bay(806, 435, 80, 107), opening: [766, 366, 846, 386, 479, 504], depth: .68, light: [260, .15] },
  { ...bay(1124, 444, 99, 82), light: [155, .13] },
];

const laSerre = {
  base: (process.env.PUBLIC_URL || '') + '/exhibitions/la-serre/',
  frameFinish: 'chene-clair',
  overviewClass: 'alluvions__scene--serre',
  lightByPlate: {
    allee: [130, .16], ambre: [260, .26], verriere: [180, .15], vitre: [105, .17],
    bassin: [170, .16], citronnier: [105, .18], dallage: [270, .16],
  },
  directLightByPlate: { ambre: 'ambre-soleil.png', citronnier: 'citronnier-soleil.png' },
  plateFor: view => typeof view === 'number' ? stops[view % stops.length][0]
    : view === 'intro' ? 'seuil' : 'ensemble',
  mountsFor: view => typeof view === 'number' ? [stops[view % stops.length][1]]
    : view === 'intro' ? [] : overview,
};

export default laSerre;
