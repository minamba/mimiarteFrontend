// Site anglais : le bouton d'achat de la fiche œuvre dit « Buy this print » (oui de Min's du 18/12/2026),
// plus « Buy this edition » (aucune édition ni tirage limité n'existe). Les autres langues ne changent pas.
const fs = require('fs');
const path = require('path');

const lire = (langue) => JSON.parse(fs.readFileSync(path.join(__dirname, `${langue}.json`), 'utf8'));
const MOT_EDITION = /\bedition\b/i;

const CLE = 'Acheter ce modèle';
const CLE_PRIX = 'Acheter ce modèle pour {price}';

test('le bouton d’achat anglais dit « Buy this print »', () => {
  const en = lire('en');
  expect(en[CLE]).toBe('Buy this print');
  expect(en[CLE_PRIX]).toBe('Buy this print for {price}');
});

test('le motif vise le mot entier « edition » (pas « expedition »)', () => {
  ['Buy this edition', 'Buy this Edition for {price}', 'EDITION'].forEach((s) => expect(MOT_EDITION.test(s)).toBe(true));
  ['Expedition', 'Free expedition', 'Buy this print', 'Editorial'].forEach((s) =>
    expect(MOT_EDITION.test(s)).toBe(false));
});

test('aucune valeur du dictionnaire anglais ne contient le mot « edition »', () => {
  const fautives = Object.entries(lire('en'))
    .filter(([, valeur]) => MOT_EDITION.test(valeur))
    .map(([cle, valeur]) => `${cle} → ${valeur}`);
  expect(fautives).toEqual([]);
});

test('les 5 autres langues gardent leur libellé d’achat', () => {
  const attendus = {
    de: ['Dieses Modell kaufen', 'Dieses Modell für {price} kaufen'],
    es: ['Comprar este modelo', 'Comprar este modelo por {price}'],
    it: ['Acquista questo modello', 'Acquista questo modello per {price}'],
    ar: ['شراء هذا النموذج', 'شراء هذا النموذج مقابل {price}'],
    zh: ['购买此款', '以 {price} 购买此款'],
  };
  Object.entries(attendus).forEach(([langue, [simple, avecPrix]]) => {
    const dico = lire(langue);
    expect([langue, dico[CLE]]).toEqual([langue, simple]);
    expect([langue, dico[CLE_PRIX]]).toEqual([langue, avecPrix]);
  });
});
