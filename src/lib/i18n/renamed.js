import { tk } from './keys';

// Libellés renommés : un ancien texte encore envoyé par le serveur ou stocké en base est affiché sous son nouveau nom,
// puis traduit normalement par t(). Ainsi le site est juste dès la mise en ligne du front, sans toucher à la base,
// et les anciennes valeurs deviennent sans effet une fois corrigées dans l'admin (voir le compte rendu de la tâche).

// Sous-titre des cartes d'œuvre (Min's, 18/12/2026) : « tirage d'art », papier « beaux-arts » en français.
export const TECHNIQUE_LABEL = tk('Tirage d’art · papier beaux-arts, encadré ou sur toile');
// Description du support papier (catalogue du serveur, Mimiarte/Pricing/MimiarteCatalog.cs).
export const PAPER_DESCRIPTION = tk('Papier beaux-arts mat 230 g, cadre en bois et plexiglas de protection. Livré prêt à accrocher.');

// Technique des œuvres d'Alluvions telle qu'elle est en base (relevée en ligne le 18/12/2026, 7 langues).
const LEGACY_TECHNIQUES = [
  'Tirage d’art · papier Fine Art ou toile', // ancien défaut du code (front et serveur)
  "Impression d'art · papier Fine Art encadré ou toile",
  'Art print · framed Fine Art paper or canvas',
  'Fine art print · framed fine art paper or canvas',
  'Kunstdruck · Fine-Art-Papier gerahmt oder Leinwand',
  'Impresión artística · papel Fine Art enmarcado o lienzo',
  "Stampa d'arte · carta Fine Art incorniciata o tela",
  'طبعة فنية · ورق فاين آرت مؤطَّر أو قماش كانفاس',
  '艺术微喷 · 装框艺术纸或画布',
  '艺术微喷 · Fine Art 艺术纸（含框）或画布',
];

// Valeur française saisie par Min's en base (18/12/2026) : même texte que la clé, mais avec l'apostrophe droite.
// Reconnue comme la clé (apostrophe typographique) pour être traduite par les dictionnaires si elle arrive non traduite.
export const TECHNIQUE_LABEL_BASE_FR = "Tirage d'art · papier beaux-arts, encadré ou sur toile";

export const RENAMED = Object.freeze({
  ...Object.fromEntries(LEGACY_TECHNIQUES.map((old) => [old, TECHNIQUE_LABEL])),
  [TECHNIQUE_LABEL_BASE_FR]: TECHNIQUE_LABEL,
  'Papier fine art mat 230 g, cadre en bois et plexiglas de protection. Livré prêt à accrocher.': PAPER_DESCRIPTION,
});

// Nouveau nom d'un libellé (le libellé lui-même s'il n'a pas été renommé).
export const renamed = (key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(RENAMED, key) ? RENAMED[key] : key);
