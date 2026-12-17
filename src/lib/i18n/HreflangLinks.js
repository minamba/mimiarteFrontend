import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { LANGUAGES, localizePath, splitLangPath } from './languages';

// Référencement : adresse de référence (canonical) et versions de la page dans les 7 langues (hreflang).
// À LA PREMIÈRE PAGE, le serveur a déjà placé toutes ces balises (marquées data-seo, avec titre, description, aperçu de
// partage et données structurées, voir Mimiarte/Services/Seo) : on n'y touche pas. Dès que le visiteur change de page dans
// le site, elles ne correspondent plus : on les retire et on pose celles de la nouvelle adresse. Rien pour l'admin.
const HreflangLinks = () => {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    const fromServer = first.current && document.querySelector('link[rel="canonical"][data-seo]');
    first.current = false;
    if (fromServer) return undefined;
    document.querySelectorAll('[data-seo]:not(title)').forEach((el) => el.remove());
    document.querySelectorAll('link[data-hreflang]').forEach((l) => l.remove());
    if (/^\/(admin|auth)(\/|$)/.test(pathname)) return undefined;
    const { rest } = splitLangPath(pathname);
    const origin = window.location.origin;
    const add = (attrs) => {
      const link = document.createElement('link');
      Object.entries(attrs).forEach(([k, v]) => { link[k] = v; });
      link.setAttribute('data-hreflang', '');
      document.head.appendChild(link);
    };
    const { lang } = splitLangPath(pathname);
    add({ rel: 'canonical', href: origin + localizePath(rest, lang) });
    LANGUAGES.forEach((l) => add({ rel: 'alternate', hreflang: l.code === 'zh' ? 'zh-Hans' : l.code, href: origin + localizePath(rest, l.code) }));
    add({ rel: 'alternate', hreflang: 'x-default', href: origin + localizePath(rest, 'fr') });
    return () => document.querySelectorAll('link[data-hreflang]').forEach((l) => l.remove());
  }, [pathname]);
  return null;
};

export default HreflangLinks;
