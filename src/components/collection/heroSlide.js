// Bannière d'une page de collection (HeroWall de CollectionPage.js) : diaporama des œuvres en « cover ».
// B014 / B015 (signalement d'Adam du 24/12/2026, collection Japon · Deux silences, mobile 390 × 844).

const clamp = (v, min, max, fallback) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);

// B014 : point de cadrage MOBILE de l'œuvre (imageFraming.mobile, réglé dans l'admin de l'œuvre). Seules les variables
// --chero-mx / --chero-my sont posées ; elles ne sont lues que dans la règle mobile (max-width: 750px) de .chero__slide :
// le rendu sur ordinateur ne change pas (object-position: center 42 %). Sans cadrage mobile : aucun style (rendu actuel).
export const heroSlideStyle = (framing) => {
  const m = framing?.mobile;
  if (!m || (!Number.isFinite(m.x) && !Number.isFinite(m.y))) return undefined;
  return { '--chero-mx': `${clamp(m.x, 0, 100, 50)}%`, '--chero-my': `${clamp(m.y, 0, 100, 42)}%` };
};

// B015 : largeur réellement affichée de l'image. En « cover » dans un bloc plus haut que large (téléphone), l'image est
// agrandie à la HAUTEUR du bloc : largeur affichée = hauteur × proportion, bien plus que 100vw (Pin 2:1 : ≈ 2 170 px CSS
// pour un écran de 390 px). Le bloc fait au moins 100svh (CSS .chero) ; 100vh ≥ 100svh, donc jamais sous-estimé.
// Ordinateur (plus de 750 px) : « 100vw » comme avant (rendu inchangé).
export const heroSlideSizes = (ratio) => {
  const r = Number.isFinite(ratio) && ratio > 0 ? ratio : 1.33;
  return `(max-width: 750px) max(100vw, ${Math.round(r * 100)}vh), 100vw`;
};

// Règle CSS à ajouter APRÈS la règle actuelle de .chero__slide (même fichier) :
export const HERO_SLIDE_MOBILE_CSS = `@media (max-width: 750px) {
  .chero__slide { object-position: var(--chero-mx, 50%) var(--chero-my, 42%); }
}`;
