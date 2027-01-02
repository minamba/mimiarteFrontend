import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Texture, Vector3 } from 'three';
import { closeSeams, skirtGeometry } from './seams';
import { createLamps } from '../pictureLamps';
import { insetLight } from './lightEdges';
import { applyBakedLight } from './realisticFinish';
import { installSpots, readSpots } from './trackSpots';

const baked = (name) => Object.assign(new MeshBasicMaterial({ color: new Color(0.02, 0.02, 0.02) }), { name, lightMap: new Texture() });

test('tous les sols de marche sont cachés, pas seulement NAV_FLOOR', () => {
  const root = new Group();
  const meshes = ['NAV_FLOOR', 'NAV_PASSAGE', 'NAV_AUBE', 'COL_Mur'].map((name) => Object.assign(new Mesh(new PlaneGeometry(), new MeshStandardMaterial()), { name }));
  root.add(...meshes);
  applyBakedLight(root, new Map());
  expect(meshes.map((m) => m.visible)).toEqual([false, false, false, false]);
});

test('lisière : quatre bords pour un mur libre, aucune pour une pièce fermée, toujours derrière la surface', () => {
  const skirt = skirtGeometry(new PlaneGeometry(2, 2), { depth: 0.01 });
  expect(skirt.index.count / 3).toBe(8);
  const z = Array.from({ length: skirt.attributes.position.count }, (_, i) => skirt.attributes.position.getZ(i));
  expect(Math.max(...z)).toBe(0);
  expect(Math.min(...z)).toBeCloseTo(-0.01, 5);
  expect(skirtGeometry(new BoxGeometry(1, 1, 1))).toBeNull();
});

test('un sol se prolonge sous les murs qui le bordent', () => {
  const skirt = skirtGeometry(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), { under: 0.015 });
  skirt.computeBoundingBox();
  expect(skirt.boundingBox.max.x).toBeCloseTo(1.015, 5);
  expect(skirt.boundingBox.min.z).toBeCloseTo(-1.015, 5);
  expect(skirt.boundingBox.max.y).toBeCloseTo(0, 5);
});

test('les plantes et objets n’ont pas de lisière', () => {
  const root = new Group();
  root.add(Object.assign(new Mesh(new PlaneGeometry(), baked('Feuille|OBJETS')), { name: 'PATIO_OBJETS' }));
  expect(closeSeams(root)).toBe(0);
  root.add(Object.assign(new Mesh(new PlaneGeometry(), baked('Enduit|MUR')), { name: 'WALL_MUR' }));
  expect(closeSeams(root)).toBe(1);
});

test('la lumière est lue à l’intérieur de chaque zone', () => {
  const geometry = new PlaneGeometry(1, 1);
  geometry.setAttribute('uv1', new BufferAttribute(new Float32Array([0.2, 0.8, 0.8, 0.8, 0.2, 0.2, 0.8, 0.2]), 2));
  expect(insetLight(geometry, 100, 1.5)).toBe(4);
  const { uv1 } = geometry.attributes;
  expect([uv1.getX(0), uv1.getY(0), uv1.getX(3), uv1.getY(3)].map((v) => Number(v.toFixed(3)))).toEqual([0.215, 0.785, 0.785, 0.215]);
});

test('spot simplifié : retrouvé, retiré et remplacé par un projecteur tourné vers l’œuvre', () => {
  const root = new Group();
  const aim = new Vector3(0, -1, 1).normalize();
  const place = new Vector3(1, 3, 2);
  const turn = (geometry, at) => new Mesh(geometry.rotateX(Math.PI / 2), null).translateOnAxis(new Vector3(), 0) && geometry
    .lookAt(aim).translate(...place.clone().addScaledVector(aim, at));
  const lens = new Mesh(turn(new CylinderGeometry(0.025, 0.025, 0.0015, 14), 0.07125), Object.assign(new MeshBasicMaterial(), { name: 'Lentille|DIVERS' }));
  const body = new Mesh(turn(new CylinderGeometry(0.032, 0.032, 0.14, 14), 0), baked('Acier noir|DIVERS'));
  const ceiling = new Mesh(new PlaneGeometry(6, 6).rotateX(Math.PI / 2).translate(0, 3.14, 0), baked('Enduit|PLAFOND'));
  root.add(lens, body, ceiling);
  const [found] = readSpots(lens);
  expect(found.aim.dot(aim)).toBeGreaterThan(0.999);
  expect(found.place.distanceTo(place)).toBeLessThan(0.002);
  expect(installSpots(root)).toBe(1);
  expect(lens.visible).toBe(false);
  expect(body.geometry.index.count).toBe(0);
  const metal = root.getObjectByName('PROJECTEURS').geometry;
  metal.computeBoundingBox();
  expect(metal.boundingBox.max.y).toBeCloseTo(3.14, 2);   // posé contre le plafond, ni dessous ni au travers
});

test('l’eau d’un bassin remonte jusqu’au pied des murs', () => {
  const skirt = skirtGeometry(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), { bank: 0.016 });
  skirt.computeBoundingBox();
  expect(skirt.boundingBox.max.y).toBeCloseTo(0.016, 5);
});

test('un spot sans œuvre est éteint', () => {
  expect(createLamps().lampPlace.value.every((place) => place.w === 0)).toBe(true);
});
