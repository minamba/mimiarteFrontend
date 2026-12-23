import { useEffect, useState } from 'react';
import { getArtworkPromotion, getCardPromotions, getPromotionsHome } from '../api/promotionApi';
import { useLang } from '../i18n/I18nProvider';

// Promotions en vigueur de l'accueil, lues une fois par langue et gardées 60 s.
const homeCache = new Map();
const TTL = 60 * 1000;
const loadHome = (lang) => {
  const hit = homeCache.get(lang);
  if (hit && Date.now() - hit.at < TTL) return hit.promise;
  const promise = getPromotionsHome(lang).then(({ data }) => data);
  homeCache.set(lang, { at: Date.now(), promise });
  promise.catch(() => homeCache.delete(lang));
  return promise;
};
export const resetPromotionsCache = () => { homeCache.clear(); artworkCache.clear(); cardsCache.clear(); };

// { known, visual, countdown } : known = réponse reçue (ou en échec : héros normal, jamais de blocage).
export function usePromotionsHome() {
  const lang = useLang();
  const [state, setState] = useState({ known: false, visual: null, countdown: null });
  useEffect(() => {
    let alive = true;
    loadHome(lang)
      .then((d) => alive && setState({ known: true, visual: d?.visual ?? null, countdown: d?.countdown ?? null }))
      .catch(() => alive && setState({ known: true, visual: null, countdown: null }));
    return () => { alive = false; };
  }, [lang]);
  return state;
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
