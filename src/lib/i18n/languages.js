// Langues du site public (choix de l'utilisateur, 2026-12-16). Le français est à la racine (/…), les autres
// ont leur préfixe d'adresse (/en/…, /de/…) pour le référencement. L'admin reste en français.
export const LANGUAGES = [
  { code: 'fr', label: 'Français', short: 'FR', dir: 'ltr', locale: 'fr-FR' },
  { code: 'en', label: 'English', short: 'EN', dir: 'ltr', locale: 'en-GB' },
  { code: 'de', label: 'Deutsch', short: 'DE', dir: 'ltr', locale: 'de-DE' },
  { code: 'es', label: 'Español', short: 'ES', dir: 'ltr', locale: 'es-ES' },
  { code: 'it', label: 'Italiano', short: 'IT', dir: 'ltr', locale: 'it-IT' },
  { code: 'ar', label: 'العربية', short: 'AR', dir: 'rtl', locale: 'ar' },
  { code: 'zh', label: '简体中文', short: '中文', dir: 'ltr', locale: 'zh-CN' },
];

export const DEFAULT_LANG = 'fr';
export const LANG_CODES = LANGUAGES.map((l) => l.code);
export const PREFIXED = LANG_CODES.filter((c) => c !== DEFAULT_LANG);
export const languageOf = (code) => LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];

// Pays → langue (détection automatique). Pays francophones → français ; pays non listés → anglais.
const BY_COUNTRY = {
  fr: ['FR', 'BE', 'LU', 'MC', 'CH', 'CA', 'SN', 'CI', 'CM', 'ML', 'BF', 'NE', 'TG', 'BJ', 'GA', 'CG', 'CD', 'GN', 'MG',
    'HT', 'DJ', 'KM', 'RW', 'BI', 'TD', 'CF', 'MA', 'DZ', 'TN', 'MR', 'RE', 'GP', 'MQ', 'GF', 'YT', 'NC', 'PF', 'PM', 'WF', 'SC', 'VU'],
  de: ['DE', 'AT', 'LI'],
  es: ['ES', 'MX', 'AR', 'CO', 'CL', 'PE', 'VE', 'EC', 'GT', 'CU', 'BO', 'DO', 'HN', 'PY', 'SV', 'NI', 'CR', 'PA', 'UY', 'PR', 'GQ'],
  it: ['IT', 'SM', 'VA'],
  ar: ['SA', 'AE', 'EG', 'IQ', 'JO', 'KW', 'LB', 'LY', 'OM', 'QA', 'SY', 'YE', 'BH', 'PS', 'SD', 'SO'],
  zh: ['CN', 'TW', 'HK', 'MO', 'SG'],
};
export const langForCountry = (country) => {
  const c = (country ?? '').toUpperCase();
  return Object.keys(BY_COUNTRY).find((l) => BY_COUNTRY[l].includes(c)) ?? 'en';
};

// « /en/artworks/x » → { lang: 'en', rest: '/artworks/x' } ; « /artworks/x » → { lang: 'fr', rest: '/artworks/x' }.
export const splitLangPath = (pathname) => {
  const m = (pathname ?? '/').match(/^\/([a-z]{2})(\/.*)?$/);
  if (m && PREFIXED.includes(m[1])) return { lang: m[1], rest: m[2] || '/' };
  return { lang: DEFAULT_LANG, rest: pathname || '/' };
};

// Adresses jamais préfixées (admin, retour de connexion, liens externes).
const UNPREFIXED = /^\/(admin|auth)(\/|$)/;

// Chemin interne dans une langue : « /cart » → « /de/cart » ; le français reste sans préfixe.
export const localizePath = (path, lang) => {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || UNPREFIXED.test(path)) return path;
  const { rest } = splitLangPath(path);
  if (!lang || lang === DEFAULT_LANG) return rest;
  return rest === '/' ? `/${lang}` : `/${lang}${rest}`;
};
