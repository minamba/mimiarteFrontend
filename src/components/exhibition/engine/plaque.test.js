import { lookedAt } from './LookedAtHint';
import { plaqueWidth } from './brassPlaque';

const at = (index, x, z) => ({ index, center: { x, y: 1.6, z }, normal: { x: 0, y: 0, z: 1 } });
const eye = { x: 0, y: 1.6, z: 0 };

test('la flèche va à l’œuvre la plus au centre du regard, de face et assez proche', () => {
  const items = [at(0, 0.3, -3), at(1, 2, -3)];
  expect(lookedAt(items, eye, { x: 0, y: 0, z: -1 }).index).toBe(0);
  expect(lookedAt(items, eye, { x: 0.55, y: 0, z: -0.835 }).index).toBe(1);
  expect(lookedAt(items, eye, { x: 0, y: 0, z: 1 })).toBeNull();
  expect(lookedAt([at(0, 0, -9)], eye, { x: 0, y: 0, z: -1 })).toBeNull();
  expect(lookedAt([{ ...at(0, 0, -3), normal: { x: 1, y: 0, z: 0 } }], eye, { x: 0, y: 0, z: -1 })).toBeNull();
});

test('la plaque reste plus étroite que l’œuvre', () => {
  [[0.3, 0.4], [1, 1.4], [2, 1.2]].forEach(([w, h]) => {
    expect(plaqueWidth(w, h)).toBeLessThan(w * 0.61);
    expect(plaqueWidth(w, h)).toBeLessThanOrEqual(0.56);
  });
});
