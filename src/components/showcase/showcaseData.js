import { toArtwork } from '../../lib/content/exhibitions';
import { placeholderFor } from '../../lib/content/homeData';

// Règles des vitrines (choix de l'utilisateur, 2026-12-16).
export const NEW_PERIOD_DAYS = 60;   // « Nouveautés » : œuvres mises en ligne ces 60 derniers jours…
export const NEW_MIN = 8;            // … complétées par les plus récentes s'il y en a moins de 8
export const NEW_MAX = 24;
export const FEATURED_FALLBACK = 8;  // « Nos coups de cœur » sans sélection de l'équipe : les plus récentes

// Œuvre en ligne et montrable (image présente), au format des cartes.
const card = (a, i = 0) => toArtwork(a, placeholderFor(a.collectionSlug), i);
const visible = (items) => (items ?? []).filter((a) => a.isPublished !== false && a.imagePath);
const publishedTime = (a) => new Date(a.publishedAt ?? a.createdAt ?? 0).getTime() || 0;
const byNewest = (a, b) => publishedTime(b) - publishedTime(a) || (b.id ?? 0) - (a.id ?? 0);

export const newArtworks = (items, now = Date.now()) => {
  const sorted = visible(items).sort(byNewest);
  const since = now - NEW_PERIOD_DAYS * 24 * 3600 * 1000;
  const recent = sorted.filter((a) => publishedTime(a) >= since);
  const list = recent.length >= NEW_MIN ? recent : sorted.slice(0, Math.max(NEW_MIN, recent.length));
  return list.slice(0, NEW_MAX).map((a, i) => ({ ...card(a, i), collection: a.collectionName, collectionSlug: a.collectionSlug }));
};

// Best-sellers : ordre donné par le serveur (ventes réelles) ; sinon coups de cœur de l'équipe ; sinon les plus récentes.
export const bestSellerList = (items, ranking) => {
  const all = visible(items);
  if (ranking?.ranked) {
    const byId = new Map(all.map((a) => [a.id, a]));
    const ranked = ranking.artworkIds.map((id) => byId.get(id)).filter(Boolean);
    if (ranked.length) return { mode: 'ventes', works: ranked.map((a, i) => ({ ...card(a, i), collection: a.collectionName, collectionSlug: a.collectionSlug })) };
  }
  const featured = all.filter((a) => a.isFeatured).sort(byNewest);
  const source = featured.length ? featured : all.sort(byNewest).slice(0, FEATURED_FALLBACK);
  return { mode: 'coups-de-coeur', works: source.map((a, i) => ({ ...card(a, i), collection: a.collectionName, collectionSlug: a.collectionSlug })) };
};

// Favoris (slugs gardés dans le navigateur), dans l'ordre où ils ont été ajoutés, du plus récent au plus ancien.
export const favoriteArtworks = (items, slugs) => {
  const bySlug = new Map(visible(items).map((a) => [a.slug, a]));
  return [...(slugs ?? [])].reverse().map((s) => bySlug.get(s)).filter(Boolean)
    .map((a, i) => ({ ...card(a, i), collection: a.collectionName, collectionSlug: a.collectionSlug }));
};
