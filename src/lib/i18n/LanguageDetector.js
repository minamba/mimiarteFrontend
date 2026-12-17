import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getVisitorCountry } from './currency';
import { DEFAULT_LANG, LANG_CODES, langForCountry, localizePath, splitLangPath } from './languages';

const KEY = 'mimiarte.langue';
const BOT = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|embedly|whatsapp|telegram|lighthouse/i;

export const saveLangChoice = (lang) => {
  try { window.localStorage.setItem(KEY, lang); } catch { /* navigation privée */ }
};
const savedLang = () => {
  try { const l = window.localStorage.getItem(KEY); return LANG_CODES.includes(l) ? l : null; } catch { return null; }
};

/**
 * Langue de la première visite (choix de l'utilisateur, 2026-12-16) : d'après le PAYS du visiteur (pays francophones →
 * français, Allemagne → allemand, etc. ; autres pays → anglais). Ensuite, le choix est gardé. Seules les adresses SANS
 * préfixe (français) sont redirigées : un lien /de/… partagé s'ouvre toujours en allemand. Jamais pour les robots
 * d'indexation (chaque langue a ses propres adresses pour Google). L'admin et le retour de connexion ne sont pas touchés.
 */
const LanguageDetector = () => {
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    if (BOT.test(navigator.userAgent ?? '') || /^\/(admin|auth)(\/|$)/.test(pathname)) return;
    const { lang: urlLang, rest } = splitLangPath(pathname);
    const go = (lang) => {
      if (lang && lang !== DEFAULT_LANG && urlLang === DEFAULT_LANG) navigate(localizePath(rest, lang) + search + hash, { replace: true });
    };

    const saved = savedLang();
    if (saved) { go(saved); return; }
    // Arrivée par une adresse d'une autre langue : c'est ce choix qu'on garde.
    if (urlLang !== DEFAULT_LANG) { saveLangChoice(urlLang); return; }

    // Pays du visiteur (demandé une seule fois : sert aussi à la monnaie des prix indicatifs).
    getVisitorCountry().then((country) => {
      if (!country) return;   // pays inconnu : on reste en français
      const lang = langForCountry(country);
      saveLangChoice(lang);
      go(lang);
    });
  }, [pathname, search, hash, navigate]);

  return null;
};

export default LanguageDetector;
