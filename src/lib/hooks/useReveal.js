import { useEffect } from 'react';

// Fait apparaître en fondu les éléments marqués data-reveal (sous rootRef) quand ils entrent à l'écran.
// Sans IntersectionObserver (vieux navigateur, tests), tout est visible tout de suite.
// Styles : [data-reveal] / [data-reveal].is-visible (App.css) ; rien ne bouge si « réduire les animations ».
export default function useReveal(rootRef, deps = []) {
  useEffect(() => {
    const root = rootRef.current;
    const pending = (node) => [
      ...(node.matches?.('[data-reveal]:not(.is-visible)') ? [node] : []),
      ...(node.querySelectorAll?.('[data-reveal]:not(.is-visible)') ?? []),
    ];
    const items = [...(root?.querySelectorAll('[data-reveal]:not(.is-visible)') ?? [])];
    if (typeof IntersectionObserver === 'undefined') { items.forEach((el) => el.classList.add('is-visible')); return undefined; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
    }), { threshold: 0.04 });
    items.forEach((el) => io.observe(el));
    // Éléments ajoutés APRÈS coup sans que les dépendances changent (ex. retour de l'admin : la liste publique remplace
    // une collection dépubliée, même nombre de cartes) : on les observe aussi, sinon ils restent invisibles.
    const mo = root && typeof MutationObserver !== 'undefined'
      ? new MutationObserver((records) => records.forEach((r) => r.addedNodes.forEach((n) => {
        if (n.nodeType === 1) pending(n).forEach((el) => io.observe(el));
      })))
      : null;
    mo?.observe(root, { childList: true, subtree: true });
    return () => { io.disconnect(); mo?.disconnect(); };
  }, deps);   // eslint-disable-line react-hooks/exhaustive-deps
}
