import { tk } from './keys';

// Libellés du catalogue renvoyés par le serveur (Mimiarte/Pricing/MimiarteCatalog.cs), traduits à l'affichage par t().
// À GARDER IDENTIQUES au serveur : un libellé ajouté là-bas doit l'être ici pour être traduit.
export const CATALOG_LABELS = [
  tk('Tirage d’art encadré'),
  tk('Papier beaux-arts mat 230 g, cadre en bois et plexiglas de protection. Livré prêt à accrocher.'),
  tk('Toile'),
  tk('Toile 340 g tendue sur châssis en bois : rendu peinture, sans reflet. Avec ou sans cadre flottant.'),
  tk('Noir'), tk('Chêne naturel'), tk('Blanc'), tk('Chêne foncé'),
  tk('Passe-partout blanc'), tk('Sans passe-partout'),
  tk('Sans cadre'), tk('Cadre flottant noir'), tk('Cadre flottant chêne'), tk('Cadre flottant blanc'), tk('Cadre flottant chêne foncé'),
  tk('Cadre noir'), tk('Cadre chêne naturel'), tk('Cadre blanc'), tk('Cadre chêne foncé'),
];
