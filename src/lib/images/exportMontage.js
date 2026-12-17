import { toCanvas as rawToCanvas } from 'html-to-image';

// html-to-image : juste après le chargement de la page, la capture sort parfois vide (les images du SVG
// intermédiaire ne sont pas encore décodées). On vérifie le résultat et on recommence quelques fois si besoin.
const looksBlank = (canvas) => {
  const ctx = canvas.getContext('2d');
  let first = null;
  for (let i = 1; i <= 5; i += 1) {
    for (let j = 1; j <= 5; j += 1) {
      const px = ctx.getImageData(Math.floor((canvas.width * (0.2 + i * 0.1))), Math.floor((canvas.height * (0.2 + j * 0.1))), 1, 1).data;
      const key = px.join(',');
      if (first === null) first = key;
      else if (key !== first) return false;
    }
  }
  return true;
};

const toCanvas = async (node, options) => {
  let canvas = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    if (attempt) await new Promise((resolve) => { setTimeout(resolve, 250 * attempt); });
    canvas = await rawToCanvas(node, options);
    if (!looksBlank(canvas)) return canvas;
  }
  return canvas;
};

// Transforme la mise en situation affichée (photo + tableau) en image JPEG téléchargeable,
// à la résolution d'origine de la photo, avec une discrète signature Mimiarte en bas à droite.
// Tout se passe dans le navigateur : la photo du visiteur n'est envoyée nulle part.
// Les éléments marqués de la classe `no-export` (poignée, astuces) sont exclus.

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

const sign = (canvas, caption) => {
  const ctx = canvas.getContext('2d');
  const unit = canvas.width / 100;
  const pad = unit * 1.1;
  const brand = 'MIMIARTE';
  ctx.font = `600 ${unit * 1.35}px "Playfair Display", Georgia, serif`;
  const brandW = ctx.measureText(brand).width;
  ctx.font = `400 ${unit * 1.05}px Inter, system-ui, sans-serif`;
  const captionW = caption ? ctx.measureText(caption).width : 0;
  const w = Math.max(brandW, captionW) + pad * 2;
  const h = pad * 2 + unit * 1.35 + (caption ? unit * 1.6 : 0);
  const x = canvas.width - w - unit * 1.5;
  const y = canvas.height - h - unit * 1.5;

  ctx.fillStyle = 'rgba(16, 13, 10, 0.62)';
  roundRect(ctx, x, y, w, h, unit * 0.6);
  ctx.fill();
  ctx.textBaseline = 'top';
  ctx.fillStyle = '#d3b47a';
  ctx.font = `600 ${unit * 1.35}px "Playfair Display", Georgia, serif`;
  ctx.fillText(brand, x + pad, y + pad);
  if (caption) {
    ctx.fillStyle = 'rgba(247, 244, 237, 0.88)';
    ctx.font = `400 ${unit * 1.05}px Inter, system-ui, sans-serif`;
    ctx.fillText(caption, x + pad, y + pad + unit * 1.75);
  }
};

const slug = (text) => text
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// La capture HTML → image aplatit les transformations 3D (perspective). Quand l'œuvre est inclinée,
// on capture la pièce sans l'œuvre, puis l'œuvre à plat (avec son cadre et son ombre), et on la redessine
// en perspective : chaque point est projeté avec la matrice 3D réelle de l'élément, maille par maille.
const project = (m, x, y) => {
  const p = new DOMPoint(x, y, 0, 1).matrixTransform(m);
  return { x: p.x / p.w, y: p.y / p.w };
};

// Dessine le triangle (s0, s1, s2) de l'image source sur le triangle (d0, d1, d2) du canevas (transformation affine).
const drawTriangle = (ctx, img, s0, s1, s2, d0, d1, d2) => {
  // Léger agrandissement du triangle de destination pour masquer les coutures entre mailles.
  const cx = (d0.x + d1.x + d2.x) / 3;
  const cy = (d0.y + d1.y + d2.y) / 3;
  const grow = (d) => {
    const dx = d.x - cx; const dy = d.y - cy; const len = Math.hypot(dx, dy) || 1;
    return { x: d.x + (dx / len) * 0.6, y: d.y + (dy / len) * 0.6 };
  };
  const [e0, e1, e2] = [grow(d0), grow(d1), grow(d2)];
  const den = s0.x * (s2.y - s1.y) - s1.x * s2.y + s2.x * s1.y + (s1.x - s2.x) * s0.y;
  if (Math.abs(den) < 1e-9) return;
  const a = -(s0.y * (d2.x - d1.x) - s1.y * d2.x + s2.y * d1.x + (s1.y - s2.y) * d0.x) / den;
  const b = (s1.y * d2.y + s0.y * (d1.y - d2.y) - s2.y * d1.y + (s2.y - s1.y) * d0.y) / den;
  const c = (s0.x * (d2.x - d1.x) - s1.x * d2.x + s2.x * d1.x + (s1.x - s2.x) * d0.x) / den;
  const d = -(s1.x * d2.y + s0.x * (d1.y - d2.y) - s2.x * d1.y + (s2.x - s1.x) * d0.y) / den;
  const e = (s0.x * (s2.y * d1.x - s1.y * d2.x) + s0.y * (s1.x * d2.x - s2.x * d1.x) + (s2.x * s1.y - s1.x * s2.y) * d0.x) / den;
  const f = (s0.x * (s2.y * d1.y - s1.y * d2.y) + s0.y * (s1.x * d2.y - s2.x * d1.y) + (s2.x * s1.y - s1.x * s2.y) * d0.y) / den;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(e0.x, e0.y); ctx.lineTo(e1.x, e1.y); ctx.lineTo(e2.x, e2.y);
  ctx.closePath();
  ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  ctx.drawImage(img, 0, 0);
  ctx.restore();
};

const warpOnto = async (canvas, art, pixelRatio) => {
  const w = art.offsetWidth;
  const h = art.offsetHeight;
  const margin = Math.ceil(Math.max(w, h) * 0.04) + 2;       // place pour le cadre (dessiné en ombre portée CSS)
  // Cadre : anneau opaque autour de l'œuvre (box-shadow « spread »). Les ombres douces, semi-transparentes,
  // laisseraient voir le maillage : on les retire ici et on les redessine d'un seul tenant plus bas.
  const cs = getComputedStyle(art);
  const frameless = art.classList.contains('myroom__art--frame-none');
  const ring = frameless ? 0 : w * 0.014 + 1;
  const frameColor = cs.getPropertyValue('--frame').trim() || '#1b1714';
  const flat = await toCanvas(art, {
    pixelRatio,
    width: w + margin * 2,
    height: h + margin * 2,
    skipFonts: true,
    filter: (el) => !el.classList?.contains('no-export'),
    // La bibliothèque impose width/height au clone : on lui rend sa vraie taille et on le décale de la marge.
    // (en position absolue, le clone sort de la zone capturée : on le remet dans le flux).
    style: { position: 'static', margin: '0', width: `${w}px`, height: `${h}px`, backfaceVisibility: 'visible', willChange: 'auto', transform: `translate(${margin}px, ${margin}px)`,
      boxShadow: ring ? `0 0 0 ${ring}px ${frameColor}` : 'none' },
  });
  // Matrice réelle de l'œuvre, autour de son centre (transform-origin par défaut), dans le repère de la scène.
  const m = new DOMMatrix(cs.transform);
  const ox = art.offsetLeft + w / 2;
  const oy = art.offsetTop + h / 2;
  const toCanvasPoint = (x, y) => {                           // x, y : coordonnées dans la capture à plat (px CSS)
    const p = project(m, x - margin - w / 2, y - margin - h / 2);
    return { x: (ox + p.x) * pixelRatio, y: (oy + p.y) * pixelRatio };
  };
  const ctx = canvas.getContext('2d');
  // Ombre portée sous l'œuvre, projetée avec elle.
  const outer = [[margin - ring, margin - ring], [margin + w + ring, margin - ring], [margin + w + ring, margin + h + ring], [margin - ring, margin + h + ring]]
    .map(([x, y]) => toCanvasPoint(x, y));
  const size = Math.hypot(outer[1].x - outer[0].x, outer[1].y - outer[0].y);
  ctx.save();
  ctx.beginPath();
  outer.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
  ctx.shadowBlur = size * 0.07;
  ctx.shadowOffsetY = size * 0.035;
  ctx.shadowOffsetX = frameless ? size * 0.01 : 0;
  ctx.fillStyle = frameless ? 'rgba(0, 0, 0, 0.25)' : frameColor;
  ctx.fill();
  ctx.restore();
  const W = w + margin * 2;
  const H = h + margin * 2;
  const N = 24;
  for (let i = 0; i < N; i += 1) {
    for (let j = 0; j < N; j += 1) {
      const x0 = (W * i) / N; const x1 = (W * (i + 1)) / N;
      const y0 = (H * j) / N; const y1 = (H * (j + 1)) / N;
      const s = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x: x * pixelRatio, y: y * pixelRatio }));
      const d = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => toCanvasPoint(x, y));
      drawTriangle(ctx, flat, s[0], s[1], s[2], d[0], d[1], d[2]);
      drawTriangle(ctx, flat, s[0], s[2], s[3], d[0], d[2], d[3]);
    }
  }
};

// Fabrique l'image du montage (JPEG) : sert à l'aperçu comme au téléchargement, pour un rendu identique.
// warp : l'élément de l'œuvre, s'il peut être incliné en perspective.
export async function renderMontage(node, { width, caption, warp }) {
  const rect = node.getBoundingClientRect();
  const pixelRatio = Math.min(4, Math.max(1, (width || rect.width) / rect.width));
  const tilted = warp && !new DOMMatrix(getComputedStyle(warp).transform).is2D;
  const canvas = await toCanvas(node, {
    pixelRatio,
    backgroundColor: '#1a1612',
    skipFonts: true,               // inutile ici (la signature est dessinée à part) et évite les erreurs CORS des polices Google
    filter: (el) => !el.classList?.contains('no-export') && !(tilted && el === warp),
    style: { borderRadius: '0', boxShadow: 'none', animation: 'none' },
  });
  if (tilted) await warpOnto(canvas, warp, pixelRatio);
  sign(canvas, caption);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  if (!blob) throw new Error('export');
  return blob;
}

// Enregistre l'image sur l'appareil du visiteur.
export function saveMontage(blob, title) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `mimiarte-${slug(title || 'mise-en-situation')}.jpg`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default async function exportMontage(node, { width, title, caption }) {
  saveMontage(await renderMontage(node, { width, caption }), title);
}
