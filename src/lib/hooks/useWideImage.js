import { useEffect, useState } from 'react';

// Proportions (largeur / hauteur) d'une image, une fois chargée.
export function useImageRatio(src) {
  const [ratio, setRatio] = useState(null);
  useEffect(() => {
    setRatio(null);
    if (!src) return undefined;
    let alive = true;
    const img = new Image();
    img.onload = () => { if (alive && img.naturalHeight) setRatio(img.naturalWidth / img.naturalHeight); };
    img.src = src;
    return () => { alive = false; };
  }, [src]);
  return ratio;
}

// Indique si une image est proportionnellement plus large que son cadre.
// Sert à la bannière : on ne rogne jamais les côtés d'un tableau.
//   - image plus large que le cadre → affichée en entier (contain), fond flouté au-dessus / au-dessous ;
//   - sinon → elle remplit la largeur (cover), seuls le haut et le bas peuvent être coupés (réglables dans l'admin).
export default function useWideImage(boxRef, src) {
  const imgRatio = useImageRatio(src);
  const [boxRatio, setBoxRatio] = useState(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;   // navigateur ancien / tests
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setBoxRatio(width / height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [boxRef, src]);

  return Boolean(imgRatio && boxRatio && imgRatio > boxRatio * 1.01);
}
