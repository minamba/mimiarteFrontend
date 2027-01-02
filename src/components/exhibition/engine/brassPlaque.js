import { CanvasTexture, SRGBColorSpace } from 'three';

// Plaque en laiton brossé posée SOUS l'œuvre : mêmes proportions, métal, rivets et gravure que .hybrid__plaque
// (HybridRoom.css), dessinés ici sur un canvas puisque le CSS ne s'applique pas à un objet de la salle 3D.
const W = 1024;
const EM = W / 10.8;
const H = Math.round(EM * 3.3);
export const PLAQUE_RATIO = W / H;

/** Largeur (m) selon la toile : environ 36 % de l'œuvre, lisible sous une petite, discrète sous une grande. */
export const plaqueWidth = (width, height) => Math.min(width * 0.6, 0.56, Math.max(0.36, Math.max(width, height) * 0.36));

const engrave = (ctx, text, y, maxWidth) => {
  const d = EM * 0.018;
  [['rgba(255,238,200,.4)', d], ['rgba(24,12,2,.4)', -d * 0.6], ['#1d1006', 0]].forEach(([color, dy]) => {
    ctx.fillStyle = color;
    ctx.fillText(text, W / 2, y + dy, maxWidth);
  });
};

export const createPlaqueTexture = (title, collection) => {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const gradient = (x1, y1, stops) => {
    const g = ctx.createLinearGradient(0, 0, x1, y1);
    stops.forEach(([at, color]) => g.addColorStop(at, color));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  gradient(0, H, [[0, '#dcb36c'], [0.4, '#cb9d55'], [0.66, '#ba8b47'], [1, '#9f7335']]);
  // Reflet du spot, étiré par le brossage ; puis le côté opposé, dans la pénombre.
  gradient(W, H * 0.3, [[0.1, 'rgba(255,232,180,0)'], [0.45, 'rgba(255,232,180,.25)'], [0.64, 'rgba(255,240,205,.6)'],
    [0.82, 'rgba(255,232,180,.22)'], [1, 'rgba(255,232,180,0)']]);
  gradient(W * 0.25, H, [[0.1, 'rgba(40,23,6,0)'], [1, 'rgba(40,23,6,.26)']]);
  let seed = 11;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 900; i += 1) {
    ctx.fillStyle = random() > 0.5 ? `rgba(255,244,208,${0.1 * random()})` : `rgba(70,45,14,${0.12 * random()})`;
    ctx.fillRect(random() * W * 1.2 - W * 0.2, random() * H, W * (0.15 + random() * 0.6), 1);
  }
  // Chant biseauté : arêtes claires vers la lumière, sombres à l'opposé.
  const b = EM * 0.06;
  ctx.fillStyle = 'rgba(255,244,214,.8)';
  ctx.fillRect(0, 0, W, b);
  ctx.fillRect(0, 0, b * 0.5, H);
  ctx.fillStyle = 'rgba(60,38,12,.75)';
  ctx.fillRect(0, H - b, W, b);
  ctx.fillRect(W - b * 0.5, 0, b * 0.5, H);
  const inset = EM * 0.3;
  [[inset, inset], [W - inset, inset], [inset, H - inset], [W - inset, H - inset]].forEach(([x, y]) => {
    const r = EM * 0.125;
    const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.35, 0, x, y, r);
    [[0, '#fff6d8'], [0.34, '#dcb975'], [0.68, '#9a733a'], [0.86, '#553b1d'], [1, 'rgba(42,27,10,.5)']]
      .forEach(([at, color]) => g.addColorStop(at, color));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  });
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic 700 ${Math.min(1, 17 / title.length) * EM}px Georgia, serif`;
  engrave(ctx, title, H * (collection ? 0.3 : 0.4), W - EM * 1.1);
  if (collection) {
    ctx.font = `italic 600 ${EM * 0.74}px Georgia, serif`;
    engrave(ctx, collection, H * 0.58, W - EM * 1.1);
  }
  ctx.font = `700 ${EM * 0.42}px Arial, sans-serif`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${EM * 0.11}px`;
  engrave(ctx, 'STUDIO MIMIARTE', H * (collection ? 0.81 : 0.72), W - EM * 1.4);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};
