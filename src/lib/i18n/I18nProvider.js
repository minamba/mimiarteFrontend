import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useLocation } from 'react-router-dom';
import { DEFAULT_LANG, languageOf, splitLangPath } from './languages';
import { renamed } from './renamed';

// Dictionnaires chargés à la demande (un fichier par langue : le français n'en a pas, c'est la langue source).
const LOADERS = {
  en: () => import('../../locales/en.json'),
  de: () => import('../../locales/de.json'),
  es: () => import('../../locales/es.json'),
  it: () => import('../../locales/it.json'),
  ar: () => import('../../locales/ar.json'),
  zh: () => import('../../locales/zh.json'),
};
const cache = { fr: {} };

// Langue courante, aussi pour le code hors composants (formats de prix et de dates).
let currentLang = DEFAULT_LANG;
export const getLang = () => currentLang;

// « {count} œuvres » + { count: 3 } → « 3 œuvres ».
const fill = (text, vars) => (vars ? text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m)) : text);

// Recherche dans un dictionnaire ; libellé composé renvoyé par le serveur (« Tirage d’art encadré · Cadre noir ») :
// chaque morceau est traduit séparément.
// Un ancien libellé (renamed.js) est d'abord remplacé par son nouveau nom.
const lookup = (dict, rawKey) => {
  const key = renamed(rawKey);
  if (typeof key !== 'string') return key;
  if (dict?.[key] != null) return dict[key];
  if (dict && key.includes(' · ')) return key.split(' · ').map((part) => dict[part] ?? part).join(' · ');
  return key;
};

// Traduction hors composant (rarement utile) : dictionnaire déjà chargé, sinon le français.
export const translate = (key, vars, lang = currentLang) => fill(lookup(cache[lang], key), vars);

const I18nContext = createContext({ lang: DEFAULT_LANG, t: (k, v) => fill(renamed(k), v), ready: true });

// Le texte FRANÇAIS sert de clé : t('Ajouter au panier'). Traduction absente → le français s'affiche (rien ne casse).
export const I18nProvider = ({ children }) => {
  const { pathname } = useLocation();
  const { lang } = splitLangPath(pathname);
  const [dicts, setDicts] = useState(cache);

  // Pendant le rendu (et pas dans un effet) : les composants enfants lancent leurs appels à l'Api AVANT les effets du
  // parent ; la langue doit déjà être dans l'en-tête, sinon une page ouverte en /en/… recevrait les œuvres en français.
  currentLang = lang;
  if (axios.defaults.headers.common['Accept-Language'] !== lang) axios.defaults.headers.common['Accept-Language'] = lang;

  useEffect(() => {
    const info = languageOf(lang);
    document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
    document.documentElement.dir = info.dir;
    if (!cache[lang] && LOADERS[lang]) {
      LOADERS[lang]().then((m) => {
        cache[lang] = m.default ?? m;
        setDicts({ ...cache });
      }).catch(() => { cache[lang] = {}; setDicts({ ...cache }); });
    }
  }, [lang]);

  const t = useCallback((key, vars) => fill(lookup(dicts[lang], key), vars), [dicts, lang]);
  const value = useMemo(() => ({ lang, t, ready: Boolean(dicts[lang]) }), [lang, t, dicts]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = () => useContext(I18nContext);
export const useT = () => useContext(I18nContext).t;
export const useLang = () => useContext(I18nContext).lang;
