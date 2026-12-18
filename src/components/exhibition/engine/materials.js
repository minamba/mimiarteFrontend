import { Color, DoubleSide, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace } from 'three';

// Matériaux du moteur.
//  - Toiles : MeshBasicMaterial NON éclairé, toneMapped = false, texture sRGB, couleur blanche : l'image du catalogue
//    est affichée telle quelle, quels que soient les réglages du décor (règle des proportions et de fidélité).
//  - Décor : matériaux simples teintés par les réglages (enduit, bois, sol), tone mapping AgX appliqué par le rendu.

export const ARTWORK_COLOR = 0xffffff;

export const createArtworkMaterial = (texture) => {
  if (texture) texture.colorSpace = SRGBColorSpace;
  const material = new MeshBasicMaterial({ map: texture ?? null, color: ARTWORK_COLOR, toneMapped: false });
  material.name = 'artwork';
  return material;
};

// Température de couleur (K) → couleur RVB approchée (formule de Tanner Helland), pour le halo et l'ambiance.
export const kelvinToHex = (kelvin) => {
  const t = Math.min(Math.max(kelvin, 1000), 40000) / 100;
  const clamp = (v) => Math.round(Math.min(255, Math.max(0, v)));
  const r = t <= 66 ? 255 : clamp(329.698727446 * (t - 60) ** -0.1332047592);
  const g = t <= 66 ? clamp(99.4708025861 * Math.log(t) - 161.1195681661) : clamp(288.1221695283 * (t - 60) ** -0.0755148492);
  let b = 255;
  if (t < 66) b = t <= 19 ? 0 : clamp(138.5177312231 * Math.log(t - 10) - 305.0447927307);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
};

const shade = (hex, dl) => `#${new Color(hex).offsetHSL(0, 0, dl).getHexString()}`;

// Palette du décor à partir des réglages fusionnés (exhibitionConfig → settings).
export const decorPalette = (settings) => {
  const evening = settings.timeOfDay !== 'JOUR';
  return {
    plaster: settings.plaster,
    niche: shade(settings.plaster, -0.06),
    ceiling: shade(settings.plaster, 0.04),
    wood: settings.wood,
    floor: settings.floor,
    glass: settings.glass,
    light: kelvinToHex(settings.lightK),
    sky: evening ? '#e7cdb0' : '#dfe6ea',
    ground: evening ? '#a99a84' : '#c2bba9',
    sunIntensity: evening ? 1.1 : 2.2,
    sunColor: evening ? '#ffcf9e' : '#fff6ea',
    hemiIntensity: evening ? 0.9 : 1.3,
  };
};

// Matériaux du décor (un jeu par palette ; réutilisés par toutes les travées instanciées).
export const createDecorMaterials = (palette, { low = false } = {}) => {
  const std = (color, roughness, extra = {}) => new MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
  return {
    plaster: std(palette.plaster, 0.86),
    niche: std(palette.niche, 0.88),
    ceiling: std(palette.ceiling, 0.92, { side: DoubleSide }),
    wood: std(palette.wood, 0.6, { side: DoubleSide }),
    floor: std(palette.floor, low ? 0.7 : 0.6),
    glass: std(palette.glass, 0.05, { transparent: true, opacity: low ? 0.12 : 0.18, depthWrite: false, side: DoubleSide }),
    gravel: std('#d8d2c6', 0.95),
    ground: std(palette.ground, 0.95),
    slit: new MeshBasicMaterial({ color: '#f4f7f6' }),
  };
};
