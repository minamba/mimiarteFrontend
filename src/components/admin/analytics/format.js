// Mise en forme des chiffres de fréquentation (page admin).

const numberFmt = new Intl.NumberFormat('fr-FR');
const decimalFmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });
const euroFmt = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const dayFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const longDayFmt = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export const formatNumber = (n) => numberFmt.format(n ?? 0);
export const formatDecimal = (n) => decimalFmt.format(n ?? 0);
export const formatEuros = (n) => euroFmt.format(n ?? 0);
// Jours « AAAA-MM-JJ » (jours de Paris) : affichés tels quels, sans décalage horaire.
export const formatDay = (iso) => (iso ? dayFmt.format(new Date(`${iso}T00:00:00Z`)) : '');
export const formatLongDay = (iso) => (iso ? longDayFmt.format(new Date(`${iso}T00:00:00Z`)) : '');

// Part en pourcentage : « 42 % », « 3,5 % », « < 0,1 % ».
export const share = (part, total) => (total > 0 ? (part / total) * 100 : 0);
export const formatShare = (part, total) => {
  const p = share(part, total);
  if (p === 0) return '0 %';
  if (p < 0.1) return '< 0,1 %';
  return `${p < 10 ? decimalFmt.format(Math.round(p * 10) / 10) : numberFmt.format(Math.round(p))} %`;
};

// Évolution par rapport à la période précédente, en % arrondi. null si la période précédente était vide.
export const evolution = (current, previous) => {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
};

let regionNames = null;
try {
  regionNames = new Intl.DisplayNames(['fr'], { type: 'region' });
} catch {
  regionNames = null;
}

// Nom du pays en français.
export const countryLabel = (code) => {
  if (!code) return 'Pays inconnu';
  if (code === 'LOCAL') return 'Réseau local';
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
};

// Drapeau emoji à partir du code ISO (deux « lettres régionales » Unicode).
export const countryFlag = (code) => {
  if (!code) return '🌐';
  if (code === 'LOCAL') return '🏠';
  if (!/^[A-Z]{2}$/.test(code)) return '🏳️';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
};

export const DEVICE_LABELS = { mobile: 'Mobile', tablette: 'Tablette', ordinateur: 'Ordinateur' };
export const deviceLabel = (d) => DEVICE_LABELS[d] ?? 'Inconnu';

// Libellés lisibles des pages du site.
const PAGE_LABELS = {
  '/': 'Accueil',
  '/collections': 'Collections',
  '/expositions': 'Expositions',
  '/artworks': 'Toutes les œuvres',
  '/cart': 'Panier',
  '/account': 'Espace client',
  '/search': 'Recherche',
  '/wishlist': 'Favoris',
  '/about': 'À propos',
};
export const pageLabel = (path) => PAGE_LABELS[path] ?? null;
