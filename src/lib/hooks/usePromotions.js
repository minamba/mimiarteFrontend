import { useEffect, useState } from 'react';
import { getArtworkPromotion, getCardPromotions, getPromoBanner } from '../api/promotionApi';
import { useLang } from '../i18n/I18nProvider';

// Bandeau des promotions (sous la navigation) : lu une fois par langue et gardé 60 s, comme les cartes.
// La dernière réponse est aussi gardée dans le navigateur : au chargement suivant, le bandeau s'affiche tout de suite
// (pas de saut de la page quand la réponse arrive), puis il est remplacé par la réponse fraîche.
const TTL = 60 * 1000;
const bannerCache = new Map();
export const BANNER_STORAGE_KEY = 'mimiarte.bandeau';
const readStoredBanner = (lang) => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(`${BANNER_STORAGE_KEY}.${lang}`));
    return Array.isArray(saved?.items) ? saved.items : null;
  } catch { return null; }
};
const storeBanner = (lang, items) => {
  try { window.localStorage.setItem(`${BANNER_STORAGE_KEY}.${lang}`, JSON.stringify({ items })); } catch { /* stockage indisponible */ }
};
const loadBanner = (lang) => {
  const hit = bannerCache.get(lang);
  if (hit && Date.now() - hit.at < TTL) return hit.promise;
  const promise = getPromoBanner(lang).then(({ data }) => (Array.isArray(data?.items) ? data.items.filter((i) => i?.text) : []));
  bannerCache.set(lang, { at: Date.now(), promise });
  promise.then((items) => storeBanner(lang, items), () => bannerCache.delete(lang));
  return promise;
};
export const resetPromotionsCache = () => { bannerCache.clear(); artworkCache.clear(); cardsCache.clear(); };

// Promotions du bandeau (tableau, vide = pas de bandeau). Api muette : la dernière réponse connue, sinon rien.
export function usePromoBanner() {
  const lang = useLang();
  const [items, setItems] = useState(() => readStoredBanner(lang) ?? []);
  useEffect(() => {
    let alive = true;
    setItems(readStoredBanner(lang) ?? []);
    loadBanner(lang).then((list) => alive && setItems(list)).catch(() => {});
    return () => { alive = false; };
  }, [lang]);
  return items;
}

const artworkCache = new Map();
const loadArtwork = (slug, lang) => {
  const key = `${lang}|${slug}`;
  const hit = artworkCache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.promise;
  const promise = getArtworkPromotion(slug, lang).then(({ data }) => data);
  artworkCache.set(key, { at: Date.now(), promise });
  promise.catch(() => artworkCache.delete(key));
  return promise;
};

// Remise de chaque combinaison d'une œuvre (null : aucune offre ou Api muette → prix normal).
export function useArtworkPromotion(slug) {
  const lang = useLang();
  const [promo, setPromo] = useState(null);
  useEffect(() => {
    if (!slug) return undefined;
    let alive = true;
    setPromo(null);
    loadArtwork(slug, lang).then((d) => alive && setPromo(d?.prices?.length ? d : null)).catch(() => alive && setPromo(null));
    return () => { alive = false; };
  }, [slug, lang]);
  return promo;
}

// Cartes des listes : UNE lecture par langue pour toutes les listes de la page, gardée 60 s.
const cardsCache = new Map();
const EMPTY_CARDS = { artworks: new Map(), collections: new Map() };
const byId = (list) => new Map((list ?? []).map((c) => [c.id, c]));
const loadCards = (lang) => {
  const hit = cardsCache.get(lang);
  if (hit && Date.now() - hit.at < TTL) return hit.promise;
  const promise = getCardPromotions(lang).then(({ data }) => ({ artworks: byId(data?.artworks), collections: byId(data?.collections) }));
  cardsCache.set(lang, { at: Date.now(), promise });
  promise.catch(() => cardsCache.delete(lang));
  return promise;
};

// { artworks: Map(id → { price, reference, mention }), collections: Map(id → …) } ; vide tant que rien n'est reçu ou en échec
// (les cartes gardent alors leur prix normal : jamais de blocage).
export function useCardPromotions() {
  const lang = useLang();
  const [cards, setCards] = useState(EMPTY_CARDS);
  useEffect(() => {
    let alive = true;
    loadCards(lang).then((d) => alive && setCards(d)).catch(() => alive && setCards(EMPTY_CARDS));
    return () => { alive = false; };
  }, [lang]);
  return cards;
}

// Remise de la combinaison choisie (même clé que findPrice de printOptions.js).
export const findPromo = (promo, sel) => (promo && sel
  ? promo.prices.find((p) => p.support === sel.support && p.size === sel.size && p.frame === sel.frame
    && (p.mat ?? null) === (sel.mat ?? null)) ?? null
  : null);

// Temps restant jusqu'à la VRAIE date de fin (jamais une fausse urgence) ; null si passée ou absente.
export const remaining = (endsAt, now = Date.now()) => {
  const end = endsAt ? Date.parse(endsAt) : NaN;
  if (!Number.isFinite(end) || end <= now) return null;
  const minutes = Math.floor((end - now) / 60000);
  return { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), minutes: minutes % 60 };
};
