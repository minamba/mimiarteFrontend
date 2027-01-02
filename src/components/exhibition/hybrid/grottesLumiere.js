import { bay } from './alluvionsMounts';

const stops = [
  ['dessous', bay(836, 408, 367, 418)],
  ['faille', bay(793, 402, 320, 392)],
  ['voute', bay(824, 470, 370, 354)],
  ['strates', bay(850, 417, 436, 320)],
  ['eaux', bay(836, 386, 332, 368)],
  ['puits', bay(836, 377, 385, 267)],
];

// Chaque paroi a sa propre ligne de fuite au-dessus du bassin.
const overview = [
  { ...bay(433, 385, 253, 356), opening: [307, 196, 560, 224, 559, 571], depth: .95, light: [176, .19] },
  { ...bay(1126, 422, 126, 201), opening: [1063, 315, 1189, 329, 521, 525], depth: .95, light: [190, .2, .8] },
  { ...bay(1466, 464, 104, 109), opening: [1414, 404, 1518, 415, 518, 521], depth: .95, light: [183, .16, .6] },
];

const grottesLumiere = {
  base: (process.env.PUBLIC_URL || '') + '/exhibitions/les-grottes-de-lumiere/',
  frameFinish: 'chene-fume',
  overviewClass: 'alluvions__scene--bassins',
  lightByPlate: {
    dessous: [178, .18], faille: [131, .23], voute: [114, .22],
    strates: [247, .24], eaux: [182, .21], puits: [175, .13],
  },
  plateFor: view => typeof view === 'number' ? stops[view % stops.length][0]
    : view === 'intro' ? 'seuil' : 'ensemble',
  mountsFor: view => typeof view === 'number' ? [stops[view % stops.length][1]]
    : view === 'intro' ? [] : overview,
};

export default grottesLumiere;
