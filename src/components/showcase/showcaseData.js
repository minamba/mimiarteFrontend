import { toArtwork } from '../../lib/content/exhibitions';
import { placeholderFor } from '../../lib/content/homeData';

// Règles des vitrines (choix de l'utilisateur, 2026-12-16).
export const NEW_PERIOD_DAYS = 60;   // « Nouveautés » : œuvres mises en ligne ces 60 derniers jours, sans complément
export const NEW_MAX = 60;           // garde-fou (une page de 60 jours dépasse rarement ce nombre)
export const FEATURED_FALLBACK = 8;  // « Nos coups de cœur » sans sélection de l'équipe : les plus récentes

// Œuvre en ligne et montrable (image présente), au format des cartes.
const card = (a, i = 0) => toArtwork(a, placeholderFor(a.collectionSlug), i);
const visible = (items) => (items ?? []).filter((a) => a.isPublished !== false && a.imagePath);
const publishedTime = (a) => new Date(a.publishedAt ?? a.createdAt ?? 0).getTime() || 0;
const byNewest = (a, b) => publishedTime(b) - publishedTime(a) || (b.id ?? 0) - (a.id ?? 0);

// « La sélection Mimiarte » (accueil, demande de l'utilisateur 2026-12-19) : les places sont réparties entre les
// collections, à tour de rôle, en prenant chaque fois l'œuvre la plus récente pas encore choisie de la collection.
// 1 collection → ses 4 dernières ; 2 → 2 + 2 ; 3 → 2 + 1 + 1 ; 4 ou plus → la dernière de chacune des 4 plus actives.
// Une collection qui n'a plus d'œuvre laisse sa place aux autres. Collections départagées par leur œuvre la plus récente.
// Aucune œuvre publiée (donc aucune collection) : liste vide, la section ne s'affiche pas.
export const selectionByCollection = (items, size = 4) => {
  const groups = new Map();
  visible(items).sort(byNewest).forEach((a) => {
    const key = a.collectionId ?? a.collectionSlug ?? 'sans-collection';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(a);
  });
  const queues = [...groups.values()];   // ordre d'insertion = collection à l'œuvre la plus récente d'abord
  const picked = [];
  for (let round = 0; picked.length < size && queues.some((q) => q.length > round); round += 1) {
    for (const q of queues) {
      if (picked.length >= size) break;
      if (q[round]) picked.push(q[round]);
    }
  }
  return picked.map((a, i) => ({ ...card(a, i), collection: a.collectionName, collectionSlug: a.collectionSlug }));
};

// Nouveautés (maquette « Nouveautés », 19/12/2026) : UNIQUEMENT les œuvres publiées ces 60 derniers jours, des plus
// récentes aux plus anciennes — plus de complément par des œuvres plus anciennes (la page annonce « Les 60 derniers
// jours »). Liste vide : la page propose de visiter les collections. publishedAt : date de première publication.
export const newArtworks = (items, now = Date.now()) => {
  const since = now - NEW_PERIOD_DAYS * 24 * 3600 * 1000;
  return visible(items).sort(byNewest).filter((a) => publishedTime(a) >= since).slice(0, NEW_MAX)
    .map((a, i) => ({ ...card(a, i), collection: a.collectionName, collectionSlug: a.collectionSlug, isFeatured: Boolean(a.isFeatured), publishedAt: a.publishedAt ?? a.createdAt ?? null }));
};

// Bandeau des nouveautés : jusqu'à 3 œuvres de la liste, les coups de cœur de l'équipe d'abord, puis les plus récentes.
export const newHighlights = (works, size = 3) => [...works.filter((w) => w.isFeatured), ...works.filter((w) => !w.isFeatured)].slice(0, size);

// Regroupement par mois de publication (clé « 2026-12 »), dans l'ordre de la liste (plus récents d'abord).
export const groupByMonth = (works) => {
  const groups = [];
  works.forEach((w) => {
    const d = w.publishedAt ? new Date(w.publishedAt) : null;
    const key = d && !Number.isNaN(d.getTime()) ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` : 'sans-date';
    let g = groups.find((x) => x.key === key);
    if (!g) { g = { key, date: d, works: [] }; groups.push(g); }
    g.works.push(w);
  });
  return groups;
};

// Coups de cœur : les œuvres marquées « coup de cœur » dans l'admin (la plus récente est « à l'honneur ») ;
// sans sélection de l'équipe, les plus récentes.
export const coupsDeCoeurList = (items) => {
  const all = visible(items);
  const featured = all.filter((a) => a.isFeatured).sort(byNewest);
  const source = featured.length ? featured : all.sort(byNewest).slice(0, FEATURED_FALLBACK);
  return source.map((a, i) => ({ ...card(a, i), collection: a.collectionName, collectionSlug: a.collectionSlug }));
};

// Page Coups de cœur : l'œuvre « à l'honneur » (bouton étoile de l'admin, une seule à la fois) en tête si elle est
// en ligne, sinon le coup de cœur le plus récent ; puis les autres coups de cœur, sans la répéter.
export const coupsDeCoeurSelection = (items) => {
  const list = coupsDeCoeurList(items);
  const honored = visible(items).find((a) => a.isHonored);
  if (!honored) return { honor: list[0] ?? null, others: list.slice(1) };
  const honor = list.find((w) => w.id === honored.id)
    ?? { ...card(honored, 0), collection: honored.collectionName, collectionSlug: honored.collectionSlug };
  return { honor, others: list.filter((w) => w.id !== honored.id) };
};

// Best-sellers : ordre donné par le serveur (ventes réelles), jamais complété par des ventes fictives : autant de places
// que d'œuvres vendues encore en ligne. Sans vente : les coups de cœur.
export const bestSellerList = (items, ranking) => {
  if (ranking?.ranked) {
    const byId = new Map(visible(items).map((a) => [a.id, a]));
    const ranked = ranking.artworkIds.map((id) => byId.get(id)).filter(Boolean);
    if (ranked.length) return { mode: 'ventes', works: ranked.map((a, i) => ({ ...card(a, i), collection: a.collectionName, collectionSlug: a.collectionSlug })) };
  }
  return { mode: 'coups-de-coeur', works: coupsDeCoeurList(items) };
};

// Favoris (slugs gardés dans le navigateur), dans l'ordre où ils ont été ajoutés, du plus récent au plus ancien.
export const favoriteArtworks = (items, slugs) => {
  const bySlug = new Map(visible(items).map((a) => [a.slug, a]));
  return [...(slugs ?? [])].reverse().map((s) => bySlug.get(s)).filter(Boolean)
    .map((a, i) => ({ ...card(a, i), collection: a.collectionName, collectionSlug: a.collectionSlug }));
};
