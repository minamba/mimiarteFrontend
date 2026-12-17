import { collections as staticCollections } from './homeContent';
import { mediaUrl } from '../images/media';

// Visuel de remplacement CSS par collection (tant qu'aucune couverture n'est envoyée).
const PLACEHOLDERS = Object.fromEntries(staticCollections.map((c) => [c.slug, c.placeholder]));
export const placeholderFor = (slug) => PLACEHOLDERS[slug] ?? 'abstract';

export const HOME_COLLECTION_COUNT = 6;

// Les 6 premières collections (ordre d'affichage) apparaissent sur l'accueil.
// Menu « Collections » de la barre de navigation : les 6 premières collections dans l'ordre de l'admin
// (choix de l'utilisateur) ; les autres sont accessibles par « Toutes les collections ».
export const NAV_COLLECTION_COUNT = 6;
export const navCollections = (apiItems) =>
  (apiItems?.length ? apiItems : staticCollections).slice(0, NAV_COLLECTION_COUNT).map((c) => ({ slug: c.slug, name: c.name }));

// Si l'Api ne répond pas, on garde la liste statique pour que la page reste belle.
// preview : surcharges de l'aperçu en direct de l'éditeur (images/cadrages non enregistrés).
// count : nombre de collections gardées (grille de l'accueil : 6 ; page « Toutes les collections » : Infinity).
export const homeCollections = (apiItems, preview = {}, count = HOME_COLLECTION_COUNT) => {
  const source = apiItems?.length ? apiItems.slice(0, count) : staticCollections;
  return source.map((c) => {
    const override = c.id != null ? preview[`collection:${c.id}`] : null;
    return {
      id: c.id,
      slug: c.slug,
      name: c.name,
      image: override?.src ?? mediaUrl(c.coverImagePath) ?? c.image ?? null,
      alt: override?.alt ?? c.coverAlt ?? '',
      framing: override?.framing ?? c.coverFraming ?? null,
      placeholder: placeholderFor(c.slug),
    };
  });
};
