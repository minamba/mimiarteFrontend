import { tk } from '../../lib/i18n/keys';

// Pays de livraison proposés (noms marqués tk() : traduits à l'affichage avec t(nom)) (code ISO à 2 lettres, comme en base).
export const COUNTRIES = [
  ['FR', tk('France')],
  ['BE', tk('Belgique')],
  ['CH', tk('Suisse')],
  ['LU', tk('Luxembourg')],
  ['MC', tk('Monaco')],
  ['DE', tk('Allemagne')],
  ['AT', tk('Autriche')],
  ['ES', tk('Espagne')],
  ['IT', tk('Italie')],
  ['NL', tk('Pays-Bas')],
  ['PT', tk('Portugal')],
  ['IE', tk('Irlande')],
  ['DK', tk('Danemark')],
  ['SE', tk('Suède')],
  ['FI', tk('Finlande')],
  ['NO', tk('Norvège')],
  ['PL', tk('Pologne')],
  ['GR', tk('Grèce')],
  ['GB', tk('Royaume-Uni')],
  ['US', tk('États-Unis')],
  ['CA', tk('Canada')],
  ['AU', tk('Australie')],
  ['BG', tk('Bulgarie')],
  ['CY', tk('Chypre')],
  ['HR', tk('Croatie')],
  ['EE', tk('Estonie')],
  ['HU', tk('Hongrie')],
  ['LV', tk('Lettonie')],
  ['LT', tk('Lituanie')],
  ['RO', tk('Roumanie')],
  ['SK', tk('Slovaquie')],
  ['SI', tk('Slovénie')],
  ['CZ', tk('Tchéquie')],
];

// t (facultatif) : traduction du nom (useT() dans un composant).
export const countryName = (code, t = (x) => x) => {
  const name = COUNTRIES.find(([c]) => c === code)?.[1];
  return name ? t(name) : code;
};
