import { FLOAT_FRAME, floatingGeometry, isFloatingFrame } from './printOptions';

// Cadre flottant de la toile (remarque d'Omar du 23/12) : baguette, joint creux sombre, puis la toile, à l'échelle.

test('seule la toile encadrée, sans passe-partout, a un cadre flottant', () => {
  ['black', 'wood', 'white', 'darkwood'].forEach((tone) => expect(isFloatingFrame('toile', tone)).toBe(true));
  expect(isFloatingFrame('toile', 'none')).toBe(false);
  expect(isFloatingFrame('papier', 'black')).toBe(false);
  expect(isFloatingFrame('toile', 'black', true)).toBe(false);
  expect(isFloatingFrame(undefined, 'black')).toBe(false);
});

test('joint de 5 à 10 mm, baguette visible', () => {
  expect(FLOAT_FRAME.jointCm).toBeGreaterThanOrEqual(0.5);
  expect(FLOAT_FRAME.jointCm).toBeLessThanOrEqual(1);
  expect(FLOAT_FRAME.baguetteCm).toBeGreaterThan(0);
});

const pct = (v) => Number(v.replace('%', '')) / 100;

test.each([[30, 40], [60, 80], [100, 50], [50, 50], [20, 120]])('toile %i × %i cm : cotes à l’échelle, proportions exactes', (w, h) => {
  const { baguetteCm: B, jointCm: J } = FLOAT_FRAME;
  const f = floatingGeometry(w, h);
  const W = w + 2 * (B + J);
  const H = h + 2 * (B + J);
  expect(f.ratio).toBeCloseTo(W / H, 9);
  // Joint : entre le bord intérieur de la baguette et la toile, J cm de chaque côté.
  expect((pct(f.canvasX) - pct(f.jointX)) * W).toBeCloseTo(J, 2);
  expect((pct(f.canvasY) - pct(f.jointY)) * H).toBeCloseTo(J, 2);
  expect(pct(f.jointX) * W).toBeCloseTo(B, 2);
  expect(pct(f.jointY) * H).toBeCloseTo(B, 2);
  // La toile garde exactement ses proportions (règle des proportions exactes) : écart < 0,1 %.
  const canvasRatio = (W * (1 - 2 * pct(f.canvasX))) / (H * (1 - 2 * pct(f.canvasY)));
  expect(Math.abs(canvasRatio / (w / h) - 1)).toBeLessThan(0.001);
});
