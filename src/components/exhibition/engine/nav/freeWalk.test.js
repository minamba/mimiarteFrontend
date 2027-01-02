/** @jest-environment node */
import path from 'path';
import { nodesFromGltfJson, readGlbCameras } from '../glbSlots';
import { pavilionZone } from '../pavilion';
import { buildNavigation } from './buildNavigation';
import { NavController } from './navController';
import { walkInput } from './freeWalk';
import { pointClearance } from './solids';
import { readGlb } from './__testutils__/readGlb';

const codes = (...c) => walkInput(new Set(c));

test('mêmes places de touches en AZERTY et QWERTY, flèches comprises', () => {
  expect(codes('KeyW')).toMatchObject({ forward: 1, side: 0, turn: 0 });
  expect(codes('ArrowUp')).toMatchObject({ forward: 1 });
  expect(codes('KeyA', 'KeyS')).toMatchObject({ forward: -1, side: -1 });
  expect(codes('ArrowLeft', 'ShiftLeft')).toMatchObject({ turn: 1, run: true });
  expect(codes('KeyW', 'KeyS')).toMatchObject({ forward: 0 });
  expect(codes('KeyP')).toMatchObject({ forward: 0, side: 0, turn: 0 });
});

describe('dans le pavillon', () => {
  let graph; let cameras;
  beforeAll(async () => {
    const { root, json } = await readGlb(path.resolve('public/exhibitions/pavillon-chene.glb'));
    const nodes = nodesFromGltfJson(json);
    cameras = readGlbCameras(nodes);
    graph = buildNavigation({ root, nodes, cameras }).graph;
  });
  const start = (position, lookAt) => {
    const c = new NavController({ graph });
    c.jump({ view: 1, position, lookAt, fov: 50 });
    c.update(0.01);
    return c;
  };
  const setup = { eyeHeight: 1.65, zone: pavilionZone };

  test('avance, s’arrête en douceur, et la même œuvre redevient une destination', () => {
    const view = { view: 1, position: [0, 1.65, -11], lookAt: [0, 1.65, -13], fov: 50 };
    const c = start(view.position, [5, 1.65, -11]);
    c.walkFree(codes('KeyW'), setup);
    for (let i = 0; i < 60; i += 1) c.update(1 / 60);
    expect(c.position[0]).toBeGreaterThan(1);
    c.walkFree(codes(), setup);
    let u; for (let i = 0; i < 90; i += 1) u = c.update(1 / 60);
    expect(u.busy).toBe(false);
    expect(c.goTo(view).status).toBe('marche');
  });

  test('ne traverse jamais un mur, une vitre ni le banc, et ne sort pas de la zone', () => {
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const c = start([0, 1.65, -10.6], [0, 1.65, -13]);
    const keys = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ShiftLeft'];
    let far = 0;
    for (let i = 0; i < 6000; i += 1) {
      if (i % 40 === 0) c.walkFree(codes('KeyW', keys[Math.floor(rnd() * 8)], keys[Math.floor(rnd() * 8)]), setup);
      c.update(1 / 30);
      const [x, , z] = c.position;
      far = Math.max(far, Math.hypot(x, z + 10.6));
      expect(pointClearance(graph.index, [x, z], 1).distance).toBeGreaterThanOrEqual(0.299);
      expect(pavilionZone(x, z)).toBe(true);
    }
    expect(far).toBeGreaterThan(5);
  });

  test('la porte ouverte laisse passer de la cour à la galerie', () => {
    const c = start([0, 1.65, -5], [0, 1.65, -13]);
    c.walkFree(codes('ArrowUp'), setup);
    for (let i = 0; i < 180; i += 1) c.update(1 / 60);
    expect(c.position[2]).toBeLessThan(-9.5);
  });
});
