import { useEffect, useState } from 'react';

// Lumière ADAPTATIVE de n'importe quelle exposition (présentes et futures importées) : tout est lu sur la photo de la
// scène, sans réglage à la main. La photo montre le mur NU à l'endroit du tableau : sa luminosité, point par point,
// est la lumière que le tableau reçoit vraiment (cône d'un spot, jour d'une fenêtre, coin d'ombre).
//  - motif de lumière : le tableau s'éclaire et s'assombrit dans les mêmes proportions que le mur derrière lui ;
//  - niveau : mur sombre derrière le tableau = pièce tamisée = tableau tamisé (jamais en dessous de MIN_LEVEL) ;
//  - sources de lumière : les zones les plus claires de la photo (fenêtres, lampes) donnent, vues depuis le tableau,
//    le sens des ombres, la force et la couleur de la lumière (reflet de la plaque en laiton) ;
//  - ambiance : un reflet très léger de la couleur du mur (pièce chaude ou froide).
// Les réglages faits à la main (lightByPlate) restent prioritaires pour le sens de l'ombre.

// Luminosité du mur (0–1) à partir de laquelle le tableau est montré à plein éclat.
export const FULL_LIGHT = .55;
// Dans la pièce la plus sombre, la partie la mieux éclairée du tableau garde au moins cette part de son éclat…
export const MIN_LEVEL = .66;
// …et son coin le plus sombre au moins celle-ci (l'œuvre reste lisible).
export const FLOOR = .4;
// Relief du jeu de lumière : 1 = strictement proportionnel au mur ; au-dessus, cônes et dégradés se lisent mieux.
export const RELIEF = 1.4;
// Part de lumière qui tombe toujours d'en haut dans une pièce, ajoutée à celle des sources repérées sur la photo.
export const FROM_ABOVE = .45;

// Taille de travail : la réduction de la photo moyenne déjà le grain du mur (aucun filtre de canvas : Safari ne les
// gère pas tous), puis un lissage large efface planches, joints et veines — on garde la lumière, pas la matière.
export const LIGHT_W = 280, LIGHT_H = 158;
const SMOOTH_RADIUS = 4, SMOOTH_PASSES = 3;
const cache = new Map();          // base + plaque -> Promise<{ rgba, light, wall }>

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

// Luminosité lissée (0–1) d'une image RGBA width × height : moyenne glissante horizontale puis verticale, répétée.
export const smoothLight = (rgba, width, height) => {
  let a = new Float32Array(width * height), b = new Float32Array(width * height);
  for (let i = 0; i < a.length; i++) a[i] = (.2126 * rgba[i * 4] + .7152 * rgba[i * 4 + 1] + .0722 * rgba[i * 4 + 2]) / 255;
  const span = SMOOTH_RADIUS * 2 + 1;
  const pass = (src, dst, count, step, lines, lineStep) => {
    for (let l = 0; l < lines; l++) {
      const start = l * lineStep;
      let sum = 0;
      // Bords prolongés (pas de bande sombre au bord de la photo).
      for (let k = -SMOOTH_RADIUS; k <= SMOOTH_RADIUS; k++) sum += src[start + Math.max(0, Math.min(count - 1, k)) * step];
      for (let i = 0; i < count; i++) {
        dst[start + i * step] = sum / span;
        sum += src[start + Math.min(count - 1, i + SMOOTH_RADIUS + 1) * step] - src[start + Math.max(0, i - SMOOTH_RADIUS) * step];
      }
    }
  };
  for (let p = 0; p < SMOOTH_PASSES; p++) {
    pass(a, b, width, 1, height, width);       // lignes
    pass(b, a, height, width, width, 1);       // colonnes
  }
  return a;
};

const analyse = async (base, plate) => {
  const photo = await loadImage(base + plate + '.webp?v=bare-stone');   // même adresse que la visite : déjà en cache
  const canvas = document.createElement('canvas');
  canvas.width = LIGHT_W; canvas.height = LIGHT_H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(photo, 0, 0, LIGHT_W, LIGHT_H);
  const data = ctx.getImageData(0, 0, LIGHT_W, LIGHT_H);
  const rgba = new Uint8ClampedArray(data.data);                // couleurs du mur (ambiance)
  const light = smoothLight(rgba, LIGHT_W, LIGHT_H);            // lumière reçue par le mur
  // Calque posé sur le tableau : la lumière du mur, avec le relief voulu.
  for (let i = 0; i < light.length; i++) {
    data.data[i * 4] = data.data[i * 4 + 1] = data.data[i * 4 + 2] = Math.round(255 * Math.pow(light[i], RELIEF));
    data.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  return { rgba, light, wall: canvas.toDataURL('image/png') };
};

export const roomLightFor = (base, plate) => {
  const key = base + plate;
  if (!cache.has(key)) cache.set(key, analyse(base, plate).catch(() => null));
  return cache.get(key);
};

// Zones les plus claires de la photo (10 % des points) : là où sont les sources de lumière et ce qu'elles éclairent
// le plus. Calculé une fois par scène.
const sourceCache = new WeakMap();
const sourcesOf = (room) => {
  const key = room.light;
  if (sourceCache.has(key)) return sourceCache.get(key);
  const sorted = Float32Array.from(key).sort();
  const threshold = sorted[Math.floor((sorted.length - 1) * .9)];
  const index = [], weight = [];
  for (let k = 0; k < key.length; k++) if (key[k] > threshold) { index.push(k); weight.push(key[k] - threshold); }
  const found = { index, weight };
  sourceCache.set(key, found);
  return found;
};

// Lumière d'un tableau (et de sa plaque). room = { rgba, light } (LIGHT_W × LIGHT_H) ; rectangle en coordonnées de
// la photo (roomWidth × roomHeight).
export const sampleLight = ({ rgba, light }, { x, y, width, height }, roomWidth, roomHeight) => {
  const sx = LIGHT_W / roomWidth, sy = LIGHT_H / roomHeight;
  const col = (v) => Math.max(0, Math.min(LIGHT_W - 1, v)), row = (v) => Math.max(0, Math.min(LIGHT_H - 1, v));

  // 1. Mur DERRIÈRE le tableau : la lumière qu'il reçoit. Sa zone la mieux éclairée (95e centile) sert de référence.
  const behind = [];
  let red = 0, green = 0, blue = 0;
  for (let j = row(Math.floor(y * sy)); j <= row(Math.ceil((y + height) * sy)); j++)
    for (let i = col(Math.floor(x * sx)); i <= col(Math.ceil((x + width) * sx)); i++) {
      const k = j * LIGHT_W + i;
      behind.push(light[k]); red += rgba[k * 4]; green += rgba[k * 4 + 1]; blue += rgba[k * 4 + 2];
    }
  if (!behind.length) return null;
  behind.sort((p, q) => p - q);
  const peak = Math.max(.08, behind[Math.floor((behind.length - 1) * .95)]);
  // Mur clair : la zone la mieux éclairée du tableau est à 100 %. Mur sombre : tout le tableau baisse avec la pièce.
  const ref = Math.max(peak, Math.min(FULL_LIGHT, peak / MIN_LEVEL));
  // Calque = lumière du mur ^ RELIEF. « gain » ramène sa zone la mieux éclairée au niveau voulu (peak / ref) ;
  // « floor » (avant gain) empêche le coin le plus sombre de descendre sous FLOOR.
  const gain = (peak / ref) / Math.pow(peak, RELIEF);

  // 2. SOURCES de lumière de la scène, vues depuis le tableau : les zones les plus claires de la photo (fenêtres,
  // lampes, murs sous un spot), chacune comptant d'autant plus qu'elle est claire et proche (loi en 1/d²).
  const px = (x + width / 2) * sx, py = (y + height / 2) * sy;
  let vx = 0, vy = 0, total = 0, sr = 0, sg = 0, sb = 0;
  const { index, weight } = sourcesOf({ rgba, light });
  for (let s = 0; s < index.length; s++) {
    const k = index[s], dx = (k % LIGHT_W) - px, dy = Math.floor(k / LIGHT_W) - py;
    const d2 = dx * dx + dy * dy + 25, w = weight[s] / d2, d = Math.sqrt(d2);
    vx += w * dx / d; vy += w * dy / d; total += w;
    sr += w * rgba[k * 4]; sg += w * rgba[k * 4 + 1]; sb += w * rgba[k * 4 + 2];
  }
  // (ux, uy) pointe vers la lumière ; sa longueur dit si elle vient franchement d'un côté (1) ou de partout (0).
  const ux = total ? vx / total : 0, uy = total ? vy / total : 0;
  const power = Math.min(1, Math.hypot(ux, uy));
  // Dans une pièce, la lumière tombe aussi d'en haut (plafonniers, ciel par les fenêtres) : léger a priori.
  // Sens de l'ombre = à l'opposé de la lumière ; angle CSS (180° = vers le bas, 90° = vers la droite).
  const direction = (Math.atan2(-ux, uy - FROM_ABOVE) * 180 / Math.PI + 360) % 360;
  const shade = Math.min(.3, .1 + power * .16);
  // Couleur de la lumière (blanc froid d'une baie vitrée, blanc chaud d'un spot), ramenée à sa pleine intensité.
  const top = Math.max(1, sr, sg, sb);
  const lightColor = total ? 'rgb(' + [sr, sg, sb].map(c => Math.round(c / top * 255)).join(' ') + ')' : 'rgb(255 244 224)';

  // 3. Ambiance : un reflet TRÈS léger de la couleur du mur derrière le tableau (pièce chaude ou froide), bridé pour
  // ne jamais fausser les couleurs de l'œuvre ni du cadre. Gris 128 = neutre (aucun effet).
  const avg = Math.max(1, (red + green + blue) / 3);
  const tint = 'rgb(' + [red, green, blue].map(c => Math.round(128 + Math.max(-20, Math.min(20, (c / avg - 1) * 150)))).join(' ') + ')';

  return { direction, shade, tint, gain, floor: Math.min(1, FLOOR / gain), lightColor, power };
};

// null : analyse en cours ; false : photo illisible (on garde alors l'ancien éclairage) ; sinon { rgba, light, wall }.
export const useRoomLight = (base, plate) => {
  const [state, setState] = useState(null);
  useEffect(() => {
    let alive = true;
    setState(null);
    if (typeof document === 'undefined') return undefined;
    roomLightFor(base, plate).then((result) => { if (alive) setState(result || false); });
    return () => { alive = false; };
  }, [base, plate]);
  return state;
};
