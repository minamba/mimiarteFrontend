import { useEffect } from 'react';

// Fait apparaître en fondu les éléments marqués data-reveal (sous rootRef) quand ils entrent à l'écran.
// Sans IntersectionObserver (vieux navigateur, tests), tout est visible tout de suite.
// Styles : [data-reveal] / [data-reveal].is-visible (App.css) ; rien ne bouge si « réduire les animations ».
export default function useReveal(rootRef, deps = []) {
  useEffect(() => {
    const items = [...(rootRef.current?.querySelectorAll('[data-reveal]:not(.is-visible)') ?? [])];
    if (typeof IntersectionObserver === 'undefined') { items.forEach((el) => el.classList.add('is-visible')); return undefined; }
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
    }), { threshold: 0.04 });
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, deps);   // eslint-disable-line react-hooks/exhaustive-deps
}
