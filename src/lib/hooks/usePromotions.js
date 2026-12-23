import { useEffect, useState } from 'react';
import { getArtworkPromotion, getPromotionsHome } from '../api/promotionApi';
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
export const resetPromotionsCache = () => { homeCache.clear(); artworkCache.clear(); };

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
const loadArtwork = (slug) => {
  const hit = artworkCache.get(slug);
  if (hit && Date.now() - hit.at < TTL) return hit.promise;
  const promise = getArtworkPromotion(slug).then(({ data }) => data);
  artworkCache.set(slug, { at: Date.now(), promise });
  promise.catch(() => artworkCache.delete(slug));
  return promise;
};

// Remise de chaque combinaison d'une œuvre (null : aucune offre ou Api muette → prix normal).
export function useArtworkPromotion(slug) {
  const [promo, setPromo] = useState(null);
  useEffect(() => {
    if (!slug) return undefined;
    let alive = true;
    setPromo(null);
    loadArtwork(slug).then((d) => alive && setPromo(d?.prices?.length ? d : null)).catch(() => alive && setPromo(null));
    return () => { alive = false; };
  }, [slug]);
  return promo;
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
