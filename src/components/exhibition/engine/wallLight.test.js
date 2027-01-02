import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Texture, Vector3 } from 'three';
import { LIGHT_GRID, sampleWallLight, smoothLight, dropRelief } from './wallLight';
import { createLitArtworkMaterial, levelFor } from './litMaterials';
import { lampAt, lampFor, lampPower } from './pictureLamps';
import { createFrameGeometry, FRAME } from './woodFrame';

// Image de lumière 2 × 1 : gauche noire, droite blanche.
const image = { width: 2, height: 1, x: 0, y: 0, full: [2, 1], data: new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]) };
const wall = (z, turn = 0) => {
  const geometry = new PlaneGeometry(4, 4).rotateY(turn).translate(0, 0, z);
  geometry.setAttribute('uv1', geometry.attributes.uv);
  const lightMap = new Texture();
  return new Mesh(geometry, new MeshBasicMaterial({ lightMap, lightMapIntensity: 6 * Math.PI }));
};
const place = { center: new Vector3(0, 0, 0), right: new Vector3(1, 0, 0), normal: new Vector3(0, 0, 1), width: 1, height: 1 };
const at = (light, x, y) => light[(y * LIGHT_GRID + x) * 3];

test('la toile reçoit la lumière du mur situé derrière elle, à sa place', () => {
  const light = sampleWallLight(new Group().add(wall(-0.05)), place, () => image);
  expect(at(light, 1, 12)).toBe(0);
  expect(at(light, LIGHT_GRID - 2, 12)).toBeCloseTo(6, 4);
  // bord net : l'ombre garde son tracé sur la toile
  expect(at(light, LIGHT_GRID / 2 - 2, 12)).toBe(0);
  expect(at(light, LIGHT_GRID / 2 + 1, 12)).toBeCloseTo(6, 4);
  const soft = smoothLight(light);
  expect(at(soft, LIGHT_GRID - 2, 12)).toBeCloseTo(6, 4);
});

test('mur devant la toile, trop loin ou vu de dos : ignoré', () => {
  [wall(0.5), wall(-2), wall(-0.05, Math.PI)].forEach((mesh) => {
    expect(sampleWallLight(new Group().add(mesh), place, () => image)).toBeNull();
  });
});

test('le niveau d’une toile suit la salle sans jamais l’éteindre ni la délaver', () => {
  expect(levelFor(0.001)).toBe(0.7);
  expect(levelFor(50)).toBe(1.04);
  expect(levelFor(0.3)).toBeLessThan(levelFor(0.8));
  expect(lampFor(1, 1).x).toBeGreaterThan(0);
});

test('spot de l’œuvre : plein au centre, éteint loin du faisceau, discret là où la salle éclaire déjà', () => {
  const lamp = lampFor(1);
  expect(lampAt(lamp, 0, 0)).toBeCloseTo(1, 5);
  expect(lampAt(lamp, 3, 0)).toBe(0);
  expect(lampAt(lamp, 0.4, 0)).toBeCloseTo(lampAt(lamp, -0.4, 0), 6);
  expect(lampPower(1, 3)).toBeLessThan(lampPower(1, 1.2));
});

test('toile éclairée : image entière du catalogue, sans tone mapping ni couleur ajoutée', () => {
  const texture = new Texture();
  const m = createLitArtworkMaterial(texture, { light: { texture: new Texture(), mean: 1, side: 0 }, width: 1, height: 1 });
  expect(m).toBeInstanceOf(MeshStandardMaterial);
  expect(m.emissiveMap).toBe(texture);
  expect(m.toneMapped).toBe(false);
  expect(m.color.getHex()).toBe(0);
});

test('le cadre ne recouvre jamais la toile et tourne ses faces vers l’extérieur', () => {
  const g = createFrameGeometry(1, 2);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i += 1) {
    expect(Math.max(Math.abs(p.getX(i)) - 0.5, Math.abs(p.getY(i)) - 1)).toBeGreaterThanOrEqual(FRAME.gap - 1e-6);
  }
  const [a, b, c] = [0, 1, 2].map(() => new Vector3());
  for (let t = 0; t < g.index.count; t += 3) {
    [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, g.index.getX(t + k)));
    const face = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const side = [0, 1, 2].reduce((v, k) => v.add(new Vector3().fromBufferAttribute(n, g.index.getX(t + k))), new Vector3());
    expect(face.dot(side)).toBeGreaterThan(0);
  }
});

test('joint de brique effacé de la toile, bord du soleil gardé net', () => {
  const light = new Float32Array(LIGHT_GRID * LIGHT_GRID * 3);
  for (let y = 0; y < LIGHT_GRID; y += 1) {
    for (let x = 0; x < LIGHT_GRID; x += 1) {
      const sun = x < LIGHT_GRID / 2 ? 1 : 4;
      light.fill(y === 40 || y === 41 ? sun * 0.5 : sun, (y * LIGHT_GRID + x) * 3, (y * LIGHT_GRID + x) * 3 + 3);
    }
  }
  const clean = dropRelief(light, 1, 1);
  const value = (x, y) => clean[(y * LIGHT_GRID + x) * 3];
  expect([value(10, 40), value(10, 41), value(80, 40)]).toEqual([1, 1, 4]);
  expect([value(LIGHT_GRID / 2 - 1, 10), value(LIGHT_GRID / 2, 10)]).toEqual([1, 4]);
});
