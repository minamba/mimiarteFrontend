import { sampleLight, smoothLight, LIGHT_W, LIGHT_H, FLOOR, MIN_LEVEL, RELIEF } from './roomLight';

// Lumière adaptative : tout vient de la photo de la scène (mur nu derrière le tableau), pour toute exposition.
const room = (fn) => {
  const rgba = new Uint8ClampedArray(LIGHT_W * LIGHT_H * 4);
  for (let j = 0; j < LIGHT_H; j++) for (let i = 0; i < LIGHT_W; i++) {
    const [r, g, b] = fn(i / LIGHT_W, j / LIGHT_H), k = (j * LIGHT_W + i) * 4;
    rgba[k] = r; rgba[k + 1] = g; rgba[k + 2] = b; rgba[k + 3] = 255;
  }
  return { rgba, light: smoothLight(rgba, LIGHT_W, LIGHT_H) };
};
const frame = { x: 700, y: 300, width: 300, height: 200 };
const sample = (fn) => sampleLight(room(fn), frame, 1672, 941);
// Éclat (0–1) d'un point du tableau dont le mur, derrière, a la luminosité v.
const level = (light, v) => Math.max(light.floor, Math.pow(v, RELIEF)) * light.gain;

test('fenêtre à droite : l’ombre part vers la gauche (et un peu vers le bas), lumière franche et froide', () => {
  const light = sample((u) => (u > .9 ? [225, 238, 255] : [90, 90, 90]));
  expect(light.direction).toBeGreaterThan(225);
  expect(light.direction).toBeLessThan(275);
  expect(light.power).toBeGreaterThan(.7);
  const [r, , b] = light.lightColor.match(/\d+/g).map(Number);
  expect(b).toBe(255);
  expect(r).toBeLessThan(b);
});

test('deux fenêtres, une de chaque côté : aucune ne l’emporte, la lumière tombe d’en haut', () => {
  const light = sample((u) => (u < .08 || u > .94 ? [240, 240, 240] : [90, 90, 90]));
  expect(light.direction).toBeGreaterThan(140);
  expect(light.direction).toBeLessThan(220);
  expect(light.power).toBeLessThan(.5);
});

test('lampe au plafond : l’ombre part vers le bas, ambiance chaude mais bridée', () => {
  const light = sample((u, v) => [250 - v * 110, 200 - v * 110, 140 - v * 110]);
  expect(light.direction > 150 && light.direction < 210).toBe(true);
  const [r, g, b] = light.tint.match(/\d+/g).map(Number);
  expect(r).toBeGreaterThan(b);
  [r, g, b].forEach((c) => expect(Math.abs(c - 128)).toBeLessThanOrEqual(20));
});

test('mur clair et uniforme : le tableau garde tout son éclat', () => {
  const light = sample(() => [200, 200, 200]);
  expect(level(light, 200 / 255)).toBeCloseTo(1, 1);
});

test('pièce sombre : le tableau est tamisé, sans tomber sous les planchers', () => {
  const light = sample(() => [60, 60, 60]);
  expect(level(light, 60 / 255)).toBeCloseTo(MIN_LEVEL, 1);
  expect(level(light, 0)).toBeCloseTo(FLOOR, 2);
});

test('cône de spot : le tableau est plus clair là où le mur l’est', () => {
  const light = sample((u, v) => { const l = v < .45 ? 170 : 70; return [l, l, l]; });
  expect(level(light, 170 / 255)).toBeGreaterThan(level(light, 70 / 255) + .25);
});

test('lissage : une rayure fine du mur (joint de planche) ne se reporte pas sur le tableau', () => {
  const { light } = room((u) => { const l = Math.round(u * LIGHT_W) % 12 === 0 ? 20 : 120; return [l, l, l]; });
  const row = Array.from({ length: 60 }, (_, i) => light[80 * LIGHT_W + 100 + i]);
  expect(Math.max(...row) - Math.min(...row)).toBeLessThan(.02);
});
