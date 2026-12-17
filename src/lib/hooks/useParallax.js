import { useEffect, useRef } from 'react';

// Parallaxe légère : écrit dans --p la position de l'élément dans la fenêtre,
// de -1 (il entre par le bas) à 1 (il sort par le haut), 0 quand il est centré.
// Le CSS s'en sert pour décaler l'image et le texte. Désactivée si l'utilisateur réduit les animations.
export default function useParallax() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;

    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      if (rect.bottom < 0 || rect.top > vh) return;           // hors écran : rien à calculer
      const progress = ((vh / 2) - (rect.top + rect.height / 2)) / ((vh + rect.height) / 2);
      el.style.setProperty('--p', Math.max(-1, Math.min(1, progress)).toFixed(4));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return ref;
}
