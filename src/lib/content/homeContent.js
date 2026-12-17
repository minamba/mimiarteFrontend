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

// L'ordre compte : 3 cartes en haut, 3 en bas (étroite, large, étroite) sur grand écran.
export const collections = [
  { slug: 'abstrait', name: 'Abstrait', image: null, placeholder: 'abstract' },
  { slug: 'portraits', name: 'Portraits', image: null, placeholder: 'portrait' },
  { slug: 'nature', name: 'Nature', image: null, placeholder: 'nature' },
  { slug: 'urbain', name: 'Urbain', image: null, placeholder: 'urban' },
  { slug: 'minimaliste', name: 'Minimaliste', image: null, placeholder: 'minimal' },
  { slug: 'colore', name: 'Coloré', image: null, placeholder: 'colorful' },
];

export const featuredCollection = {
  eyebrow: tk('Nouvelle collection'),
  title: 'Horizons',
  text: tk('Des paysages inspirants qui invitent à l’évasion et à la sérénité.'),
  cta: { label: tk('Découvrir la collection'), to: '/collections/horizons' },
  exhibition: 'horizons',   // exposition virtuelle ouverte par le bouton « Entrer dans l’exposition » (même collection que le titre et cta.to)
  image: null,
  placeholder: 'horizons',
  alt: tk('Tableau de coucher de soleil sur la mer dans un salon lumineux'),
};

export const quote = {
  text: tk('Une sélection d’œuvres contemporaines pour des intérieurs qui ont du caractère.'),
  signature: [tk('La sélection'), 'Mimiarte'],
};
