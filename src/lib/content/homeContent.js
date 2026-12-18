// Contenu de la page d'accueil.
// Provisoire : ces données viendront ensuite de l'API (collections, œuvres mises en avant).
//
// IMAGES : déposer les fichiers dans public/images/ puis renseigner `image`
// (ex. image: '/images/abstrait.jpg'). Tant que `image` vaut null, un visuel
// de remplacement en CSS est affiché (classe `art--<placeholder>`).
//
// TEXTES : marqués tk() et traduits à l'affichage avec t(texte) (noms de collections : données, non traduits).
import { tk } from '../i18n/keys';

export const hero = {
  eyebrow: tk('Galerie d’art contemporain'),
  title: [tk('L’art d’exception'), tk('pour des intérieurs')],
  titleAccent: tk('uniques'),
  text: tk('Découvrez des tableaux contemporains sélectionnés avec soin pour sublimer votre espace.'),
  cta: { label: tk('Explorer les collections'), to: '/collections' },
  alt: tk('Grand tableau de montagnes au soleil couchant, tons or et orangés, accroché dans un salon contemporain baigné de lumière dorée'),
};

export const reassurance = [
  { icon: 'diamond', label: tk('Qualité muséale') },
  { icon: 'truck', label: tk('Livraison internationale') },
  { icon: 'shield', label: tk('Satisfaction garantie') },
];

// Liste de secours si l'Api ne renvoie aucune collection : VIDE, volontairement (18/12/2026). Les anciennes
// collections de démonstration (Abstrait, Portraits, Nature, Urbain, Minimaliste, Coloré) ont été retirées du site :
// les montrer ici donnerait des liens vers des pages qui n'existent plus. Sans collection, la grille ne s'affiche pas.
export const collections = [];

// Bannière « Nouvelle collection » : Alluvions (collection en ligne, id 8). L'image est celle d'une œuvre publiée
// (« Laisse de crue »), servie par l'Api sous /media. Une image envoyée depuis Admin › Accueil reste prioritaire.
export const featuredCollection = {
  eyebrow: tk('Nouvelle collection'),
  title: 'Alluvions',
  text: tk('Ce que l’eau laisse derrière elle : la terre portée par le courant, déposée en séchant, et ce liseré de pigment qui marque l’endroit où l’eau s’est arrêtée. Des impressions d’art aux tons de terre, d’indigo et de vert-de-gris.'),
  cta: { label: tk('Découvrir la collection'), to: '/collections/alluvions' },
  // Bouton « Entrer dans l’exposition » : null = masqué. L'exposition d'Alluvions (L'Hémicycle) n'est pas encore
  // publiée (Api : EXPOSITION_ABSENTE le 18/12/2026) ; mettre 'alluvions' quand elle répondra en ligne.
  exhibition: null,
  image: '/media/artworks/e4bcf3e410bb4ad786d55fa91b81ae39.webp',
  placeholder: 'alluvions',
  alt: tk('Laisse de crue, œuvre de la collection Alluvions : une ligne bleu nuit granuleuse monte en diagonale entre des lavis crème et des couches ocre et vert-de-gris'),
};

export const quote = {
  text: tk('Une sélection d’œuvres contemporaines pour des intérieurs qui ont du caractère.'),
  signature: [tk('La sélection'), 'Mimiarte'],
};
