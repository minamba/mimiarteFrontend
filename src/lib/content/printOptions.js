// Outils d'affichage des options d'achat. Les options et les prix viennent du serveur
// (GET /api/artworks/slug/{slug}/offer) : ce fichier ne calcule aucun prix.
import { tk } from '../i18n/keys';
import { getLang } from '../i18n/I18nProvider';
import { languageOf } from '../i18n/languages';
import { formatMoneyIn } from '../i18n/format';
import { TECHNIQUE_LABEL } from '../i18n/renamed';

// Teinte du cadre dessiné sur la fiche œuvre, selon nos codes de cadre.
export const FRAME_TONES = { noir: 'black', chene: 'wood', blanc: 'white', 'chene-fonce': 'darkwood', aucun: 'none' };

// Cadre flottant (toile) : la toile ne touche pas la baguette, un joint creux de la couleur du cadre les sépare.
// Dessin à l'échelle, en cm réels : face visible de la baguette et largeur du joint (≈ 5 mm chez Printumo).
export const FLOAT_FRAME = { baguetteCm: 1.2, jointCm: 0.5 };
// Seule la toile encadrée (sans passe-partout) a un cadre flottant ; le papier garde le cadre classique.
export const isFloatingFrame = (support, tone, mat = false) => support === 'toile' && tone !== 'none' && !mat;
// Géométrie du cadre flottant pour une toile de w × h cm : proportions du tout, retraits (en % du tout)
// de la baguette (bord intérieur de la baguette) et de la toile. La toile garde exactement ses proportions.
export const floatingGeometry = (w, h, { baguetteCm, jointCm } = FLOAT_FRAME) => {
  const W = w + 2 * (baguetteCm + jointCm);
  const H = h + 2 * (baguetteCm + jointCm);
  const pct = (cm, total) => `${((cm / total) * 100).toFixed(3)}%`;
  return {
    ratio: W / H,
    jointX: pct(baguetteCm, W), jointY: pct(baguetteCm, H),
    canvasX: pct(baguetteCm + jointCm, W), canvasY: pct(baguetteCm + jointCm, H),
  };
};

// Passe-partout : même largeur sur les 4 côtés (l'image est très légèrement recadrée, comme en atelier),
// environ 6 % du grand côté, entre 3 et 7 cm. Il n'est vendu que sur les formats A (√2) et carrés :
// on ne l'affiche jamais ailleurs (exposition, pièces), pour rester fidèle à ce qui peut être commandé.
export const matCm = (longCm) => Math.min(7, Math.max(3, Math.round(longCm * 0.06 * 2) / 2));
export const matAllowedFor = (ratio) => {
  if (!ratio) return false;
  const r = ratio >= 1 ? ratio : 1 / ratio;
  return Math.abs(r - 1) <= 0.03 || Math.abs(r / Math.SQRT2 - 1) <= 0.03;
};

// Technique affichée quand l'œuvre n'en a pas (même texte que le serveur) : traduite à l'affichage par t(valeur).
export const DEFAULT_TECHNIQUE = TECHNIQUE_LABEL;

// Textes traduits à l'affichage par t(valeur).
export const DELIVERY_TEXT = [
  tk('Chaque œuvre est imprimée et encadrée à la commande dans un atelier européen, puis expédiée en livraison suivie.'),
  tk('La livraison est offerte dans l’Union européenne.'),
  tk('Une question ou un souci à la réception ? Écrivez-nous : nous trouvons une solution avec vous.'),
];

// Nombres et prix au format de la langue courante (dans un composant, préférer useFormat()).
const num = (v, locale) => new Intl.NumberFormat(locale ?? languageOf(getLang()).locale, { maximumFractionDigits: 1 }).format(v);

// « 70 × 50 cm » (largeur × hauteur, dans le sens de l'œuvre). locale : celle de useFormat() dans un composant.
export const sizeLabel = (size, locale) => (size ? `${num(size.widthCm, locale)} × ${num(size.heightCm, locale)} cm` : '');

// Prix d'une combinaison (null si elle n'est pas vendue).
export const findPrice = (offer, sel) => offer?.prices?.find((p) => p.support === sel.support && p.size === sel.size
  && p.frame === sel.frame && (p.mat ?? null) === (sel.mat ?? null))?.price ?? null;

// Choix par défaut : la combinaison la moins chère de l'offre, celle du prix « À partir de » des cartes.
// À prix égal : la première dans l'ordre des supports, puis des formats, puis des cadres de l'offre.
export const defaultSelection = (offer) => {
  const supports = offer?.supports ?? [];
  const prices = offer?.prices ?? [];
  const sold = supports.flatMap((s) => s.sizes.flatMap((z) => s.frames.flatMap((f) => prices.filter(
    (p) => p.support === s.code && p.size === z.code && p.frame === f.code))));
  const best = sold.reduce((min, p) => (min && min.price <= p.price ? min : p), null);
  if (best) return { support: best.support, size: best.size, frame: best.frame, mat: best.mat ?? null };
  const s = supports[0];
  return s ? { support: s.code, size: s.sizes[0]?.code, frame: s.frames[0]?.code, mat: null } : null;
};

// Applique un changement en gardant une combinaison valide (format, cadre et passe-partout du support).
export const nextSelection = (offer, sel, patch) => {
  const next = { ...sel, ...patch };
  const support = offer.supports.find((s) => s.code === next.support) ?? offer.supports[0];
  next.support = support.code;
  if (!support.sizes.some((z) => z.code === next.size)) next.size = support.sizes[0].code;
  if (!support.frames.some((f) => f.code === next.frame)) next.frame = support.frames[0].code;
  const size = support.sizes.find((z) => z.code === next.size);
  if (!size.matAllowed || !support.mats.some((m) => m.code === next.mat)) next.mat = null;
  // Combinaison non vendue (ex. passe-partout sur un cadre qui n'en a pas) : on retire le passe-partout.
  if (next.mat && findPrice(offer, next) == null) next.mat = null;
  return next;
};

// Libellés lisibles d'un choix (panier, récapitulatif).
export const describeSelection = (offer, sel) => {
  const support = offer.supports.find((s) => s.code === sel.support);
  const size = support?.sizes.find((z) => z.code === sel.size);
  const frame = support?.frames.find((f) => f.code === sel.frame);
  const mat = support?.mats.find((m) => m.code === sel.mat);
  return {
    support, size, frame, mat,
    dimensions: sizeLabel(size),
    summary: [support?.label, sizeLabel(size), frame?.label, mat?.label].filter(Boolean).join(' · '),
  };
};

export const formatPrice = (value) => (value == null ? null : formatMoneyIn(getLang(), value));
