import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react';
import { MeshBasicMaterial, SRGBColorSpace, Texture } from 'three';
import FIXTURE from '../__fixtures__/exposition-defaut.json';
import { DEFAULTS, toEngineConfig, toThree } from '../../../lib/content/exhibitionConfig';
import { chooseMode, extremitiesFirst, hangingZ, placeArtworks, sizeFor } from './placeArtworks';
import { ARTWORK_COLOR, createArtworkMaterial, createDecorMaterials, decorPalette } from './materials';
import { cameraForView } from './cameras';
import { buildEngineModel } from './model';
import { fitToFile } from './Artwork';
import Decor, { GLB_DECOR_LOADER, pickDecor } from './scene/Decor';
import { bayModule, ceilingAt, rotations } from './scene/ProceduralScene';

// Réponse publique telle que l'API la renvoie (config = JSON de l'exposition par défaut, réglages fusionnés).
const response = (artworks, settings = {}, extra = {}) => ({
  exhibition: { code: 'X', slug: 'x', title: { fr: 'X' }, isDefault: true, sceneKind: 'Procedural', sceneUrl: null,
    thumbnailPath: null, configVersion: '1.0.0', config: FIXTURE, settings, ...extra },
  collection: { id: 9, slug: 'abstrait' },
  artworks,
});
// Œuvres publiées du catalogue (ordre = ordre du catalogue). Pixels variés : 4:3, 3:4, 1:1, 2:1.
const PX = [[4000, 3000], [3000, 4000], [3000, 3000], [4000, 2000]];
const arts = (n) => Array.from({ length: n }, (_, i) => ({
  id: 100 + i, slug: `oeuvre-${i}`, title: `Œuvre ${i}`, imagePath: `/media/o${i}.jpg`, isPublished: true,
  imageWidth: PX[i % 4][0], imageHeight: PX[i % 4][1], collectionId: 9, sortOrder: i,
}));
const config = (settings) => toEngineConfig(response([], settings));

// ---------------------------------------------------------------- adaptateur JSON → configuration

test('adaptateur : géométrie, modes, emplacements, caméras, navigation et règles lus dans le JSON, rien de manquant', () => {
  const c = config();
  expect(c.missing).toEqual([]);
  expect(c.sceneKind).toBe('Procedural');
  expect(c.sceneUrl).toBeNull();
  expect(c.geometry).toMatchObject({ bayAngleDeg: 12.966, artWallApothem: 22, glassApothem: 13, ceilingArtWall: 5.6, ceilingGlass: 7, nicheDepth: 1.2 });
  expect(Object.keys(c.modes)).toEqual(['S', 'M', 'L', 'XL']);
  expect(c.modes.XL).toMatchObject({ bays: 13, h: 6, n: [10, 13] });
  expect(c.slots).toHaveLength(13);
  expect(c.slots.find((s) => s.bay === 0)).toMatchObject({ role: 'SIGNATURE', maxWidth: 3, maxHeight: 1.9 });
  expect(c.navigation.start).toBe(FIXTURE.navigation.start);
  expect(c.navigation.eyeHeight).toBe(1.65);
  expect(c.navigation.tour[0]).toBe(FIXTURE.navigation.start);
  expect(c.rules).toEqual({
    hangingCenter: 1.55, tallThreshold: 1.5, tallBottom: 0.8, targetArea: 1, signatureArea: 1.6,
    overflowMax: 20, overflowGap: 0.4, overflowMaxWidth: 1.9, minimumArtworks: 2,
  });
  expect(c.settings).toMatchObject({ plaster: '#D3CABD', wood: '#B48A60', floor: '#CFC7B8', lightK: 3500, timeOfDay: 'JOUR', capacityMode: 'AUTO' });
});

test('adaptateur : réglages fusionnés appliqués (preset → couleur), valeur hors liste = défaut du JSON', () => {
  const c = config({ plaster: 'CHAUX_ARDOISE', artLightTemperature_K: 4000, capacityMode: 'XL', featuredArtwork: 102, timeOfDay: 'NUIT' });
  expect(c.settings).toMatchObject({ plaster: '#5F605D', lightK: 4000, capacityMode: 'XL', featuredArtwork: 102, timeOfDay: 'JOUR' });
});

test('adaptateur : réponse vide → valeurs par défaut sûres et champs absents signalés (aucune erreur)', () => {
  const c = toEngineConfig({ exhibition: {} });
  expect(c.sceneKind).toBe('Procedural');
  expect(c.geometry.bayAngleDeg).toBe(DEFAULTS.bayAngleDeg);
  expect(c.rules.minimumArtworks).toBe(2);
  expect(c.missing).toEqual(expect.arrayContaining(['config', 'dimensions', 'capacityModes', 'cameras', 'navigation', 'sceneKind']));
  expect(toThree({ x: 1, y: 2, z: 3 })).toEqual([1, 3, -2]);
});

// ---------------------------------------------------------------- placeArtworks

test('placeArtworks N = 1 : pas de salle 3D (minimum)', () => {
  const r = placeArtworks(arts(1), config());
  expect(r.reason).toBe('MINIMUM');
  expect(r.placements).toEqual([]);
});

test.each([
  [2, 'S', [0, -1], [1], []],
  [5, 'M', [0, -1, -2, 2, 1], [], []],
  [9, 'L', [0, -1, -2, -3, -4, 4, 3, 2, 1], [], []],
  [13, 'XL', [0, -1, -2, -3, -4, -5, -6, 6, 5, 4, 3, 2, 1], [], []],
])('placeArtworks N = %i : mode %s, ordre de visite, alcôves', (n, mode, bays, alcoves, doubled) => {
  const r = placeArtworks(arts(n), config());
  expect(r.mode).toBe(mode);
  expect(r.placements.map((p) => p.bay)).toEqual(bays);
  expect(r.alcoves).toEqual(alcoves);
  expect(r.doubled).toEqual(doubled);
  // Ordre du catalogue : la 1re (signature par défaut) en travée 0, les suivantes dans l'ordre.
  expect(r.placements.map((p) => p.artwork.id)).toEqual(arts(n).map((a) => a.id));
  expect(r.placements[0]).toMatchObject({ bay: 0, role: 'SIGNATURE' });
});

test('placeArtworks N = 17 : XL, deux œuvres par travée aux extrémités (est puis ouest), 0,40 m entre elles, ≤ 1,9 m', () => {
  const c = config();
  const r = placeArtworks(arts(17), c);
  expect(r.mode).toBe('XL');
  expect(r.placements).toHaveLength(17);
  expect(r.doubled).toEqual([6, -6, 5, -5]);
  r.doubled.forEach((bay) => {
    const [a, b] = r.placements.filter((p) => p.bay === bay);
    expect([a.side, b.side]).toEqual(['left', 'right']);
    expect(Math.max(a.width, b.width)).toBeLessThanOrEqual(1.9);
    const gap = Math.hypot(a.center.x - b.center.x, a.center.y - b.center.y) - a.width / 2 - b.width / 2;
    expect(gap).toBeCloseTo(0.4, 3);
  });
  expect(new Set(r.placements.map((p) => p.artwork.id)).size).toBe(17);
});

test('placeArtworks N = 21 : 20 œuvres dans la salle, la 21e hors salle', () => {
  const r = placeArtworks(arts(21), config());
  expect(r.mode).toBe('XL');
  expect(r.placements).toHaveLength(20);
  expect(r.left.map((a) => a.id)).toEqual([120]);
  expect(r.doubled).toEqual([6, -6, 5, -5, 4, -4, 3]);
});

test('alcôves : jamais en travée 0 ni côte à côte au centre, pour tout N de 2 à 13', () => {
  const c = config();
  for (let n = 2; n <= 13; n += 1) {
    const r = placeArtworks(arts(n), c);
    const h = c.modes[r.mode].h;
    expect(r.alcoves).not.toContain(0);
    r.alcoves.forEach((k) => expect(Math.abs(k)).toBeGreaterThanOrEqual(h - 1));
    expect(r.placements.length + r.alcoves.length).toBe(c.modes[r.mode].bays);
  }
  expect(extremitiesFirst(4)).toEqual([4, -4, 3, -3, 2, -2, 1, -1]);
});

test('œuvre signature : réglage featuredArtwork, sinon la 1re du catalogue ; mode forcé seulement s’il convient', () => {
  const c = config({ featuredArtwork: 103, capacityMode: 'M' });
  const r = placeArtworks(arts(5), c);
  expect(r.placements[0].artwork.id).toBe(103);
  expect(r.placements.map((p) => p.artwork.id)).toEqual([103, 100, 101, 102, 104]);
  expect(chooseMode(5, c.modes, 'S')).toBe('M');      // S ne peut pas tenir 5 œuvres
  expect(chooseMode(16, c.modes, 'L')).toBe('XL');
  expect(chooseMode(8, c.modes, 'L')).toBe('L');
});

test('aucune œuvre de démonstration : le moteur ne montre que les œuvres publiées de la réponse', () => {
  const model = buildEngineModel(response([...arts(3), { id: 999, slug: 'brouillon', title: 'Brouillon', imagePath: '/media/b.jpg', isPublished: false }]));
  expect(model.artworks.map((a) => a.slug)).toEqual(['oeuvre-0', 'oeuvre-1', 'oeuvre-2']);
  expect(model.artworks.every((a) => a.real === true && a.image)).toBe(true);
  expect(buildEngineModel(response(arts(1)))).toBeNull();     // 1 œuvre : ancienne salle
  expect(buildEngineModel(response([]))).toBeNull();
});

// ---------------------------------------------------------------- toiles fidèles

test.each([
  ['verticale 3:4', 3000, 4000],
  ['carrée', 3000, 3000],
  ['2:1', 4000, 2000],
  ['grand fichier 2:3', 4096, 6144],
])('ratio exact (%s) : hauteur = largeur × px H / px L, écart 0 %%', (_, w, h) => {
  const s = sizeFor({ area: 1, pxW: w, pxH: h, maxW: 2.6, maxH: 1.7 });
  expect(Math.abs(s.height / s.width - h / w) / (h / w)).toBeLessThan(1e-12);
  const r = placeArtworks([{ id: 1, imageWidth: w, imageHeight: h }, { id: 2, imageWidth: w, imageHeight: h }], config());
  r.placements.forEach((p) => expect(Math.abs(p.height / p.width - h / w) / (h / w)).toBeLessThan(1e-12));
  // La toile recalcule avec les pixels du fichier chargé : même ratio exact.
  const f = fitToFile(r.placements[0], w, h, config().rules);
  expect(Math.abs(f.height / f.width - h / w) / (h / w)).toBeLessThan(1e-12);
});

test('bornes du mur et accrochage : centre à 1,55 m ; grande œuvre (> 1,50 m) : bas à 0,80 m', () => {
  const rules = config().rules;
  const tall = sizeFor({ area: 1.6, pxW: 2000, pxH: 3000, maxW: 3, maxH: 1.9 });
  expect(tall.height).toBeGreaterThan(1.5);
  expect(hangingZ(tall.height, rules)).toBeCloseTo(0.8 + tall.height / 2, 9);
  expect(hangingZ(0.9, rules)).toBe(1.55);
  const wide = sizeFor({ area: 4, pxW: 4000, pxH: 1000, maxW: 2.6, maxH: 1.7 });
  expect(wide.width).toBe(2.6);
  expect(wide.height).toBeCloseTo(0.65, 12);
});

test('matériau des toiles : non éclairé, toneMapped === false, texture sRGB, couleur blanche', () => {
  const texture = new Texture();
  const m = createArtworkMaterial(texture);
  expect(m).toBeInstanceOf(MeshBasicMaterial);
  expect(m.toneMapped).toBe(false);
  expect(m.map).toBe(texture);
  expect(texture.colorSpace).toBe(SRGBColorSpace);
  expect(m.color.getHex()).toBe(0xffffff);
});

test('réglage d’enduit : change le décor, jamais la couleur des toiles', () => {
  const grege = createDecorMaterials(decorPalette(config().settings));
  const ardoise = createDecorMaterials(decorPalette(config({ plaster: 'CHAUX_ARDOISE' }).settings));
  expect(grege.plaster.color.getHexString()).not.toBe(ardoise.plaster.color.getHexString());
  expect(ardoise.plaster.color.getHexString()).toBe(new MeshBasicMaterial({ color: '#5F605D' }).color.getHexString());
  expect(createArtworkMaterial(new Texture()).color.getHex()).toBe(ARTWORK_COLOR);
  expect(ARTWORK_COLOR).toBe(0xffffff);
});

// ---------------------------------------------------------------- décor et caméras

test('décor : sceneKind GLB sans chargeur, sans empreinte ou sceneUrl vide → décor procédural', () => {
  expect(typeof GLB_DECOR_LOADER).toBe('function');   // E4 : chargeur GLB en morceau paresseux
  const loader = () => Promise.resolve({ default: () => null });
  const scene = { sha256: 'a'.repeat(64) };
  expect(pickDecor({ sceneKind: 'Procedural' })).toBe('Procedural');
  expect(pickDecor({ sceneKind: 'Glb', sceneUrl: '/scenes/a.glb', scene }, null)).toBe('Procedural');   // pas de chargeur
  expect(pickDecor({ sceneKind: 'Glb', sceneUrl: '/scenes/a.glb' }, loader)).toBe('Procedural');        // pas d'empreinte
  expect(pickDecor({ sceneKind: 'Glb', sceneUrl: null, scene }, loader)).toBe('Procedural');
  expect(pickDecor(toEngineConfig(response([], {}, { sceneKind: 'Glb', sceneUrl: '   ' })), loader)).toBe('Procedural');
  expect(pickDecor({ sceneKind: 'Glb', sceneUrl: '/scenes/a.glb', scene }, loader)).toBe('Glb');
});

test('décor : GLB en échec de chargement → repli sur le décor procédural sans casser la page', async () => {
  const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
  const Procedural = () => <p>décor procédural</p>;
  render(<Decor config={{ sceneKind: 'Glb', sceneUrl: '/scenes/absent.glb', scene: { sha256: 'a'.repeat(64) } }} loader={() => Promise.reject(new Error('404'))}
    procedural={Procedural} />);
  expect(await screen.findByText('décor procédural')).toBeInTheDocument();
  await new Promise((r) => setTimeout(r, 20));
  expect(screen.getByText('décor procédural')).toBeInTheDocument();
  spy.mockRestore();
});

test('décor procédural : module de travée lu dans la géométrie (facette de 5,0 m, plafond 5,6 → 7,0 m)', () => {
  const g = config().geometry;
  const m = bayModule(g);
  m.facet.computeBoundingBox();
  expect(m.facet.boundingBox.max.x - m.facet.boundingBox.min.x).toBeCloseTo(5.0, 2);
  expect(ceilingAt(g, 22)).toBeCloseTo(5.6, 9);
  expect(ceilingAt(g, 13)).toBeCloseTo(7.0, 9);
  expect(rotations([0, 12.966])).toHaveLength(2);
});

test('caméras : départ, vue d’ensemble et emplacement lus dans cameras / navigation', () => {
  const c = config();
  const layout = placeArtworks(arts(13), c);
  const start = FIXTURE.cameras.find((x) => x.id === FIXTURE.navigation.start);
  expect(cameraForView('intro', c, layout).position).toEqual(toThree(start.position_m));
  const second = c.navigation.tour[1];
  expect(cameraForView('overview', c, layout).position).toEqual(toThree(FIXTURE.cameras.find((x) => x.id === second).position_m));
  // Œuvre 0 (travée 0) : la caméra du JSON qui regarde la niche.
  const slot0 = FIXTURE.cameras.find((x) => Math.abs(x.lookAt_m?.y - 23.155) < 0.01 && x.lookAt_m.x === 0);
  expect(cameraForView(0, c, layout).position).toEqual(toThree(slot0.position_m));
});

// ---------------------------------------------------------------- un seul moteur : aucun nom d'exposition

test('un seul moteur : aucun nom ni code d’exposition dans engine/ ni dans l’adaptateur', () => {
  const files = [];
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).forEach((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) walk(p);
    else if (/\.js$/.test(d.name) && !/\.test\.js$/.test(d.name)) files.push(p);
  });
  walk(__dirname);
  files.push(path.join(__dirname, '../../../lib/content/exhibitionConfig.js'));
  expect(files.length).toBeGreaterThanOrEqual(9);
  const forbidden = /EXPO-[A-Z]|H[ée]micycle|Hemicycle|Alluvions|Horizons|ALV-\d/i;
  const found = files.filter((f) => forbidden.test(fs.readFileSync(f, 'utf8'))).map((f) => path.basename(f));
  expect(found).toEqual([]);
});
