import { DEFAULT_TECHNIQUE } from './printOptions';
import { collections as staticCollections } from './homeContent';
import { placeholderFor } from './homeData';
import { mediaUrl, thumbnailSrcSet } from '../images/media';
import { tk } from '../i18n/keys';

// Expositions virtuelles : une exposition par collection.
//
// PROVISOIRE : l'Api ne gère pas encore les œuvres. La première œuvre de chaque exposition
// reprend la couverture réelle de la collection (si elle a été envoyée depuis l'admin) ;
// les suivantes sont des visuels de démonstration. Quand l'entité « Œuvre » existera,
// il suffira de remplacer `artworksFor` par les œuvres de la collection.

// Ambiance de la salle selon l'univers (couleur des murs, du sol, teinte de la lumière).
const AMBIANCES = {
  abstract: { wall: '#2b2621', floor: '#3a2a1e', light: '255, 214, 150' },
  portrait: { wall: '#33261f', floor: '#2f2119', light: '255, 205, 160' },
  nature: { wall: '#272c25', floor: '#3b2b1c', light: '255, 226, 170' },
  urban: { wall: '#25272b', floor: '#2b2b2b', light: '220, 228, 255' },
  minimal: { wall: '#3a3631', floor: '#4a3a2a', light: '255, 236, 205' },
  colorful: { wall: '#291f29', floor: '#33231b', light: '255, 210, 170' },
};

// Textes marqués tk() : traduits à l'affichage avec t(texte) (tagline, intro).
const STORIES = {
  abstract: [tk('Au-delà des formes.'), tk('Des compositions où la matière, l’or et le geste dialoguent librement.')],
  portrait: [tk('Des regards qui racontent.'), tk('Visages et silhouettes saisis dans la lumière, entre force et douceur.')],
  nature: [tk('Une invitation à l’évasion.'), tk('Des paysages qui respirent : lumières du soir, horizons et grands espaces.')],
  urban: [tk('La ville comme terrain de jeu.'), tk('Lignes, béton et lumières : l’énergie des villes en grand format.')],
  minimal: [tk('L’essentiel, rien de plus.'), tk('Des œuvres épurées qui apportent calme et équilibre à un intérieur.')],
  colorful: [tk('La couleur en liberté.'), tk('Des œuvres vibrantes qui réveillent un mur et donnent le ton à toute une pièce.')],
};

const TITLES = {
  abstract: ['Éclat doré', 'Équilibre', 'Matières en mouvement', 'Fragments de lumière', 'Résonance'],
  portrait: ['Regard d’ambre', 'Silhouette', 'L’attente', 'Profil doré', 'Mémoire'],
  nature: ['Dunes d’or', 'Montagnes de brume', 'Lisière', 'Soir d’été', 'Le grand calme'],
  urban: ['Ville endormie', 'Lignes de fuite', 'Béton et lumière', 'Passage', 'Néons'],
  minimal: ['Architecture du silence', 'Point d’équilibre', 'Blanc cassé', 'Courbe', 'Essentiel'],
  colorful: ['Fête des couleurs', 'Lumière d’Orient', 'Éclats', 'Rythmes', 'Carnaval'],
};

// Commentaires de la visite guidée (un par position dans le parcours).
const NOTES = [
  tk('Première œuvre du parcours : laissez la lumière guider votre regard avant d’entrer dans les détails.'),
  tk('Remarquez comment les couleurs se répondent d’un bord à l’autre de la toile.'),
  tk('De loin, c’est la composition qui parle ; de près, la matière se révèle.'),
  tk('Une œuvre qui trouve naturellement sa place dans un salon, une entrée ou un bureau.'),
  tk('L’œuvre qui conclut la visite, accrochée seule au fond de la salle pour qu’on s’y attarde.'),
];

// Proportions variées (largeur / hauteur) pour un accrochage vivant.
const RATIOS = [0.8, 1.4, 0.75, 1.25, 1.5];

const slugify = (text) => text
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const artworksFor = (collection, placeholder) => {
  const titles = TITLES[placeholder] ?? TITLES.abstract;
  return titles.map((title, i) => ({
    slug: `${collection.slug}-${slugify(title)}`,
    title,
    image: i === 0 ? collection.image : null,
    alt: i === 0 && collection.image ? (collection.alt || title) : title,
    framing: i === 0 ? collection.framing : null,
    placeholder,
    variant: i,                     // déclinaison du visuel de démonstration
    ratio: i === 0 && collection.image ? 1.33 : RATIOS[i],
    technique: DEFAULT_TECHNIQUE,
    note: i === titles.length - 1 ? NOTES[NOTES.length - 1] : NOTES[i % (NOTES.length - 1)],
  }));
};

// Vraies œuvres (Api) → format attendu par la salle 3D, la mise en situation et la page de collection.
const NOTE_MAX = 140;
const firstSentence = (text) => {
  if (!text) return '';
  const end = text.search(/[.!?…](\s|$)/);
  const sentence = end > 0 ? text.slice(0, end + 1) : text;
  return sentence.length > NOTE_MAX ? `${sentence.slice(0, NOTE_MAX - 1).trimEnd()}…` : sentence;
};
export const toArtwork = (a, placeholder = 'abstract', index = 0) => ({
  id: a.id,
  slug: a.slug,
  title: a.title,
  description: a.description ?? '',
  image: mediaUrl(a.imagePath),
  // Vignettes pour les cartes et grilles seulement ; la page de l'œuvre, le zoom et la 3D gardent `image` (pleine taille).
  srcSet: thumbnailSrcSet(a.imageThumbnails, a.imagePath, a.imageWidth),
  alt: a.imageAlt || a.title,
  framing: a.imageFraming ?? null,
  placeholder,
  variant: index,
  ratio: a.imageWidth && a.imageHeight ? a.imageWidth / a.imageHeight : 1.33,
  technique: a.technique || DEFAULT_TECHNIQUE,
  // « À partir de » : plus petit prix réellement proposé, calculé par le serveur comme l'offre (null : rien à vendre).
  // Jamais `a.price` (prix de base papier encadré, souvent plus cher que la toile sans cadre).
  fromPrice: a.fromPrice ?? null,
  note: firstSentence(a.description),
  real: true,
});

// Ambiance et textes d'une collection qui n'a pas de visuel de démonstration propre (slug → univers).
// Horizons (seule entrée jusqu'au 18/12/2026) a été retirée du site : plus aucune correspondance.
const SLUG_THEMES = {};

const toExhibition = (c, preview = {}, artworks = []) => {
  const placeholder = placeholderFor(c.slug);
  const theme = SLUG_THEMES[c.slug] ?? placeholder;
  const override = c.id != null ? preview[`collection:${c.id}`] : null;
  const collection = {
    id: c.id,
    slug: c.slug,
    name: c.name,
    image: override?.src ?? mediaUrl(c.coverImagePath) ?? c.image ?? null,
    alt: override?.alt ?? c.coverAlt ?? '',
    framing: override?.framing ?? c.coverFraming ?? null,
  };
  const [tagline, intro] = STORIES[theme] ?? STORIES.abstract;
  const real = artworks.filter((a) => a.collectionId === c.id && a.imagePath)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  return {
    ...collection,
    placeholder,
    tagline,
    intro: c.description || intro,
    ambiance: AMBIANCES[theme] ?? AMBIANCES.abstract,
    // Vraies œuvres publiées si la collection en a, sinon visuels de démonstration.
    artworks: real.length ? real.map((a, i) => toArtwork(a, placeholder, i)) : artworksFor(collection, placeholder),
    hasRealArtworks: real.length > 0,
  };
};

// Toutes les expositions (une par collection), dans l'ordre des collections.
// artworks : œuvres publiées (store « artwork ») ; vides = visuels de démonstration.
export const exhibitionList = (apiItems, preview, artworks) =>
  (apiItems?.length ? apiItems : staticCollections).map((c) => toExhibition(c, preview, artworks));

export const exhibitionBySlug = (apiItems, slug, artworks) =>
  exhibitionList(apiItems, undefined, artworks).find((e) => e.slug === slug) ?? null;
