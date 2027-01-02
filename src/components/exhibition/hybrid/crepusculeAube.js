import { bay } from './alluvionsMounts';

// Projection sur le mur gauche de la voiture, avec un point de fuite commun.
function travee(x, width, height, depth) {
  const left = x - width / 2, right = x + width / 2;
  const h = edge => height / 2 * (1065 - edge) / (1065 - x);
  return {
    ...bay(x, 457, width, height), depth,
    opening: [left, 457 - h(left), right, 457 - h(right), 457 + h(right), 457 + h(left)],
    light: [193, .15, .65],
  };
}

const overview = [
  travee(387, 194, 388, .67),
  travee(692, 135, 223, .45),
  travee(832, 58, 145, .30),
  travee(910, 30, 101, .24),
];

const stops = [
  ['quai', bay(836, 418, 330, 440)],
  ['voiture', bay(850, 418, 442, 332)],
  ['voiture', bay(899, 426, 467, 350)],
  ['voiture', bay(825, 420, 420, 336)],
  ['voiture', bay(865, 425, 312, 416)],
  ['jardin', bay(812, 408, 363, 363)],
  ['nuit', bay(836, 407, 480, 320)],
  ['ruelle', bay(901, 419, 332, 407)],
  ['nuit', bay(836, 422, 365, 365)],
  ['aube', bay(855, 418, 438, 310)],
  ['aube', bay(836, 416, 330, 412)],
];

// Les dernières œuvres peuvent être publiées séparément.
function indexFor({ slug = '' }, i) {
  if (slug.includes('jardin')) return 5;
  if (slug.includes('wagon')) return 6;
  if (slug.includes('ruelle')) return 7;
  if (slug.includes('parapluie')) return 8;
  if (slug.includes('depot')) return 9;
  if (slug.includes('premiere-lumiere')) return 10;
  return Math.min(i, stops.length - 1);
}

const crepusculeAube = {
  useExhibitionTitle: true,
  forArtworks(artworks) {
    const route = artworks.map((art, i) => stops[indexFor(art, i)]);
    const jardin = artworks.findIndex(art => art.slug?.includes('jardin'));
    const hall = overview.slice(0, artworks.length);
    if (jardin >= hall.length) hall.push({ ...bay(1070, 459, 72, 72), artworkIndex: jardin });
    return {
      base: (process.env.PUBLIC_URL || '') + '/exhibitions/du-crepuscule-a-l-aube/',
      frameFinish: 'graphite',
      overviewClass: 'alluvions__scene--voiture',
      lightByPlate: {
        quai: [176, .14], voiture: [198, .16], jardin: [182, .15],
        nuit: [178, .24], ruelle: [229, .26], aube: [251, .12],
      },
      plateFor: view => typeof view === 'number' ? route[view][0]
        : view === 'intro' ? 'seuil' : 'ensemble',
      mountsFor: view => typeof view === 'number' ? [route[view][1]]
        : view === 'intro' ? [] : hall,
    };
  },
};

export default crepusculeAube;
