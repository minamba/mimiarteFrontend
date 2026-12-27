// B025 : la fiche œuvre s'ouvre sur la combinaison du prix « À partir de » (la moins chère de l'offre).
import { defaultSelection, findPrice, nextSelection } from './printOptions';

// Offre servie pour « La Maison de la vallée » (27/12/2026) : [format, largeur, hauteur, prix sans cadre, prix encadré].
const PAPIER = [['30.5x20.3', 30.5, 20.3, null, 119], ['91.4x61', 91.4, 61, null, 419]];
const TOILE = [
  ['30x20', 30.5, 20.3, 89, 139], ['45x30', 45.7, 30.5, 149, 209], ['60x40', 61, 40.6, 209, 279],
  ['75x50', 76.2, 50.8, 269, 359], ['85x55', 83.8, 55.9, 289, 379], ['90x60', 91.4, 61, 309, 389],
  ['105x70', 106.7, 71.1, 339, 439], ['120x80', 121.9, 81.3, 349, 459], ['150x100', 152.4, 101.6, 389, 539],
];
const CADRES = ['noir', 'chene', 'blanc', 'chene-fonce'];
const support = (code, grille, cadres) => ({
  code, label: code, description: '', mats: [],
  sizes: grille.map(([size, widthCm, heightCm]) => ({ code: size, widthCm, heightCm, exact: true, matAllowed: false })),
  frames: cadres.map((frame) => ({ code: frame, label: frame })),
});
const prix = (code, grille, cadres) => grille.flatMap(([size, , , nu, encadre]) => cadres.map((frame) => (
  { support: code, size, frame, mat: null, price: frame === 'aucun' ? nu : encadre })));
const offre = {
  supports: [support('papier', PAPIER, CADRES), support('toile', TOILE, ['aucun', ...CADRES])],
  prices: [...prix('papier', PAPIER, CADRES), ...prix('toile', TOILE, ['aucun', ...CADRES])],
  reference: { support: 'papier', size: '30.5x20.3', frame: 'noir', mat: null, price: 119 },
};
const DEPART = { support: 'toile', size: '30x20', frame: 'aucun', mat: null };

test('(a) la présélection est la combinaison du prix de départ : toile 30x20 sans cadre, 89 €', () => {
  expect(defaultSelection(offre)).toEqual(DEPART);
  expect(findPrice(offre, defaultSelection(offre))).toBe(89);
  expect(Math.min(...offre.prices.map((p) => p.price))).toBe(89);
});

test('(b) une version de base plus chère est ignorée', () => {
  const chere = { support: 'toile', size: '150x100', frame: 'noir', mat: null, price: 539 };
  expect(defaultSelection({ ...offre, reference: chere })).toEqual(DEPART);
  expect(defaultSelection({ ...offre, reference: undefined })).toEqual(DEPART);
});

test('(c) à prix égal : ordre des supports, puis des formats, puis des cadres, quel que soit l’ordre des prix', () => {
  const egaux = (garder) => ({ ...offre, prices: offre.prices.filter(garder).map((p) => ({ ...p, price: 100 })).reverse() });
  expect(defaultSelection(egaux(() => true))).toEqual({ support: 'papier', size: '30.5x20.3', frame: 'noir', mat: null });
  expect(defaultSelection(egaux((p) => p.support === 'toile'))).toEqual(DEPART);
  expect(defaultSelection(egaux((p) => p.support === 'toile' && p.size !== '30x20' && p.frame !== 'aucun')))
    .toEqual({ support: 'toile', size: '45x30', frame: 'noir', mat: null });
});

test('(d) sans prix : première combinaison de l’offre ; sans offre : rien', () => {
  const premiere = { support: 'papier', size: '30.5x20.3', frame: 'noir', mat: null };
  expect(defaultSelection({ ...offre, prices: [] })).toEqual(premiere);
  expect(defaultSelection({ ...offre, prices: undefined })).toEqual(premiere);
  expect(defaultSelection({ supports: [], prices: [] })).toBeNull();
  expect(defaultSelection(null)).toBeNull();
});

test('(e) les liens des publicités gardent la priorité sur la présélection', () => {
  const base = defaultSelection(offre);
  expect(nextSelection(offre, base, { support: 'papier', size: '30.5x20.3', frame: 'chene' }))
    .toEqual({ support: 'papier', size: '30.5x20.3', frame: 'chene', mat: null });
  expect(nextSelection(offre, base, { frame: 'chene' })).toEqual({ ...DEPART, frame: 'chene' });
});

test('le passe-partout de la combinaison la moins chère est repris', () => {
  const p = { support: 'papier', size: '30.5x20.3', frame: 'noir', mat: 'blanc', price: 50 };
  expect(defaultSelection({ ...offre, prices: [...offre.prices, p] })).toEqual({ support: 'papier', size: '30.5x20.3', frame: 'noir', mat: 'blanc' });
});
