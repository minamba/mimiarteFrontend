import fs from 'fs';
import path from 'path';
import { createHash, webcrypto } from 'crypto';
import { TextDecoder, TextEncoder } from 'util';
import { useEffect } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import {
  AgXToneMapping, BoxGeometry, BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, SRGBColorSpace, Texture,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import HEMICYCLE from '../__fixtures__/exposition-defaut.json';
import ALV_V7 from './__fixtures__/alluvions-v7-cadres.json';
import {
  isSafeSceneUrl, readDisplayFormatCm, readExposureEv, SCENE_HARD_CAP_BYTES, toEngineConfig,
} from '../../../lib/content/exhibitionConfig';
import {
  checkStructure, FRAME_MAX_BORDER_M, FRAME_RATIO_TOLERANCE, frameFits, glbLayout, hangOnGlbSlots, nodesFromGltfJson, nodesFromObject3D, readGlbCameras,
  readGlbSlots,
} from './glbSlots';
import { fetchVerifiedGlb, parseGlb, pickVariant, SceneLoadError } from './loaders';
import { buildCollider, eyeAt, settleView, stepTo } from './collision';
import {
  fitFrameToCanvas, frameBoxInSlot, hiddenFrames, lightmapTextureIndex, prepareGlbScene, reportHiddenFrames,
} from './scene/glbPrepare';
import { applyGlbFrame, fitToFile } from './Artwork';
import { FORMAT_RATIO_TOLERANCE, sizeFor } from './placeArtworks';
import { loadGlbDecor } from './scene/GlbScene';
import Decor, { pickDecor } from './scene/Decor';
import { createArtworkMaterial } from './materials';
import { applyRendererSettings } from './ExhibitionEngine';

// Décor GLB du moteur unique (E4) : configuration, emplacements, lumière cuite, collisions, repli procédural.
// GLB de test : blockout-v2.glb (copie du blockout d'une exposition, Y-up, sans UV ni lightmap) et
// scene-minimale.glb (scripts/glb-test/fabriquer-glb-minimal.mjs : NAV_FLOOR, WALL_A/B, COL_A, 2 ART_, LM_TEST).

global.TextDecoder = global.TextDecoder ?? TextDecoder;
global.TextEncoder = global.TextEncoder ?? TextEncoder;

const fixture = (name) => fs.readFileSync(path.join(__dirname, '__fixtures__', name));
const BLOCKOUT = fixture('blockout-v2.glb');
const MINIMAL = fixture('scene-minimale.glb');
const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const glbJson = (buf) => JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8'));
const asArrayBuffer = (buf) => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

// JSON d'exposition minimal (sans nom d'exposition) : emplacements nommés, caméras, visite, règles.
const EXPO = {
  artworks: [
    { id: 'ART_TEST-001', catalogSlug: 'aube', catalogId: 11, role: 'SIGNATURE' },
    { id: 'ART_TEST-002', catalogSlug: 'reserve-non-publiee', catalogId: 99 },
  ],
  cameras: [{ id: 'CAM_ENTREE', position_m: { x: 0, y: -4, z: 1.65 }, lookAt_m: { x: 0, y: 5, z: 1.6 }, verticalFov_deg: 50 }],
  navigation: { start: 'CAM_ENTREE', eyeHeight_m: 1.65, collisionMargin_m: 0.45, guidedTour: ['CAM_ENTREE', 'CAM_TEST-002', 'CAM_TEST-001'] },
};
const scene = (over = {}) => ({ kind: 'glb', url: '/media/expositions/test/scene-8fdea15d3e60.glb', sha256: sha(MINIMAL), bytes: MINIMAL.length, ...over });
const resp = (exhibition = {}, config = EXPO) => ({ exhibition: { sceneKind: 'Procedural', sceneUrl: null, config, settings: {}, ...exhibition }, artworks: [] });
const art = (id, slug, w = 3000, h = 4000) => ({ id, slug, imagePath: `/media/${slug}.jpg`, imageWidth: w, imageHeight: h, isPublished: true });

// ---------------------------------------------------------------- configuration

test('config : bloc scene valide (API) → décor GLB, empreinte et taille gardées, budget par défaut', () => {
  const c = toEngineConfig(resp({ scene: scene() }));
  expect(c.sceneKind).toBe('Glb');
  expect(c.scene).toMatchObject({ kind: 'glb', url: scene().url, sha256: sha(MINIMAL), bytes: MINIMAL.length });
  expect(c.scene.budget).toEqual({ desktopBytes: 4 * 1024 * 1024, mobileBytes: 2.5 * 1024 * 1024, timeoutS: 20 });
  expect(c.sceneUrl).toBe(scene().url);
  expect(c.navigation.collisionMargin).toBe(0.45);
  expect(c.artworkRefs[0]).toMatchObject({ slot: 'ART_TEST-001', catalogSlug: 'aube', catalogId: 11, role: 'SIGNATURE' });
  expect(pickDecor(c)).toBe('Glb');
  // bloc scene du JSON de l'exposition, variante mobile
  const j = toEngineConfig(resp({}, { ...EXPO, scene: scene({ mobile: scene({ url: '/media/expositions/test/m.glb' }) }) }));
  expect(j.scene.mobile.url).toBe('/media/expositions/test/m.glb');
});

test.each([
  ['https://autre-site.example/scene.glb'],
  ['//autre-site.example/scene.glb'],
  ['/media/expositions/../../secret.glb'],
  ['data:model/gltf-binary;base64,AAAA'],
  ['/media/expositions/test/scene.gltf'],
])('config : URL refusée (%s) → procédural, signalé', (url) => {
  expect(isSafeSceneUrl(url)).toBe(false);
  const c = toEngineConfig(resp({ scene: scene({ url }) }));
  expect(c.sceneKind).toBe('Procedural');
  expect(c.missing).toContain('scene.url');
  expect(pickDecor(c)).toBe('Procedural');
});

test('config : sha256 absent ou faux, sceneKind Glb d’E1 sans empreinte → procédural, signalé', () => {
  expect(toEngineConfig(resp({ scene: scene({ sha256: undefined }) })).missing).toContain('scene.sha256');
  expect(toEngineConfig(resp({ scene: scene({ sha256: 'xyz' }) })).sceneKind).toBe('Procedural');
  const e1 = toEngineConfig(resp({ sceneKind: 'Glb', sceneUrl: '/media/expositions/test/a.glb' }));
  expect(e1.sceneKind).toBe('Procedural');
  expect(e1.missing).toContain('scene.sha256');
});

test('config : exposition sans scene (JSON par défaut) → strictement procédurale, rien de signalé en plus', () => {
  const c = toEngineConfig(resp({}, HEMICYCLE));
  expect(c.sceneKind).toBe('Procedural');
  expect(c.sceneUrl).toBeNull();
  expect(c.scene.kind).toBe('procedural');
  expect(c.missing).toEqual([]);
  expect(pickDecor(c)).toBe('Procedural');
});

// ---------------------------------------------------------------- emplacements et caméras

test('glbSlots : blockout-v2 (Y-up) → ART_ALV-002 à (0 ; 1,6 ; −5,46) ± 1 cm (position_m du JSON), tourné vers l’entrée', () => {
  // Le JSON de l'exposition place la toile à y = 5,46 (lookAt des caméras : 5,45) ; le GLB en float32 : −5,4600000381.
  const nodes = nodesFromGltfJson(glbJson(BLOCKOUT));
  const n = nodes.find((x) => x.name === 'ART_ALV-002');
  expect(Math.abs(n.position[0] - 0)).toBeLessThanOrEqual(0.01);
  expect(Math.abs(n.position[1] - 1.6)).toBeLessThanOrEqual(0.01);
  expect(Math.abs(n.position[2] - -5.46)).toBeLessThanOrEqual(0.01);
  expect(Math.abs(n.position[2] - -5.45)).toBeLessThanOrEqual(0.0101);   // valeur de la fiche, à 1 cm (arrondi float32)
  const slots = readGlbSlots(nodes);
  expect(slots.map((s) => s.name)).toEqual(['ART_ALV-002', 'ART_ALV-008']);
  const s = slots[0];
  expect(s.center.z).toBeCloseTo(1.6, 2);       // repère du JSON : Z vers le haut
  expect(s.facing).toEqual({ x: 0, y: -1 });    // regarde le visiteur (vers l'entrée)
  const st = checkStructure(nodes);
  expect(st).toMatchObject({ ok: true, nav: false });
  expect(st.warnings.join(' ')).toMatch(/NAV_FLOOR absent/);
  expect(readGlbCameras(nodes).map((c) => c.id)).toEqual(expect.arrayContaining(['CAM_00_ENTREE', 'CAM_01_HALL', 'CAM_ALV-002']));
});

test('glbSlots : scène minimale → 2 emplacements, faces vers la salle, NAV_FLOOR et caméra du GLB', () => {
  const nodes = nodesFromGltfJson(glbJson(MINIMAL));
  const slots = readGlbSlots(nodes);
  expect(slots).toEqual([
    { name: 'ART_TEST-001', center: { x: 0, y: 4.96, z: 1.6 }, facing: { x: 0, y: -1 } },
    { name: 'ART_TEST-002', center: { x: 4.96, y: 0, z: 1.5 }, facing: { x: -1, y: 0 } },
  ]);
  expect(checkStructure(nodes)).toMatchObject({ ok: true, nav: true, slots: 2 });
  const cams = readGlbCameras(nodes, toEngineConfig(resp()).cameras);
  expect(cams[0]).toMatchObject({ id: 'CAM_ENTREE', position: { x: 0, y: -4, z: 1.65 }, fov: 50 });
  expect(checkStructure([{ name: 'WALL_A' }]).ok).toBe(false);   // ni ART_* ni sol
});

test('accrochage : par catalogSlug / catalogId, œuvres sans emplacement sur les libres (ordre de visite), débordement compté', () => {
  const config = toEngineConfig(resp());
  const slots = readGlbSlots(nodesFromGltfJson(glbJson(MINIMAL)));
  // « aube » a son emplacement ; « reserve-non-publiee » n'est pas publiée → son emplacement est libre.
  const r = hangOnGlbSlots([art(5, 'autre'), art(11, 'aube'), art(6, 'troisieme', 4000, 2000)], slots, config);
  expect(r.placements.map((p) => [p.slot, p.artwork.slug, p.index])).toEqual([['ART_TEST-002', 'autre', 0], ['ART_TEST-001', 'aube', 1]]);
  expect(r.left.map((a) => a.slug)).toEqual(['troisieme']);
  const aube = r.placements.find((p) => p.slot === 'ART_TEST-001');
  expect(aube.role).toBe('SIGNATURE');
  expect(aube.height / aube.width).toBeCloseTo(4000 / 3000, 9);   // ratio du fichier réel, jamais étiré
  expect(aube.fixedZ).toBe(true);
  expect(aube.center).toEqual({ x: 0, y: 4.96, z: 1.6 });
  // par catalogId seul
  const byId = hangOnGlbSlots([art(11, 'slug-renomme')], slots, config);
  expect(byId.placements[0].slot).toBe('ART_TEST-001');
  // une seule œuvre publiée : l'autre emplacement reste VIDE (aucune œuvre de démonstration)
  const one = hangOnGlbSlots([art(11, 'aube')], slots, config);
  expect(one.placements).toHaveLength(1);
  expect(one.emptySlots).toEqual(['ART_TEST-002']);
  // chargement : la toile la plus proche du départ d'abord
  const ranked = hangOnGlbSlots([art(5, 'autre'), art(11, 'aube')], slots, config, { x: 4, y: 0 });
  expect(ranked.placements.find((p) => p.slot === 'ART_TEST-002').loadRank).toBe(0);
});

test('moteur : accrochage GLB tiré du modèle (index = vue de la page), caméras du GLB, chargement depuis le départ', () => {
  const config = toEngineConfig(resp());
  const nodes = nodesFromGltfJson(glbJson(MINIMAL));
  const base = { placements: [art(11, 'aube'), art(5, 'autre'), art(6, 'troisieme')].map((a, index) => ({ artwork: a, index })) };
  const cams = readGlbCameras(nodes, config.cameras);
  const layout = glbLayout(base, readGlbSlots(nodes), { ...config, cameras: cams });
  expect(layout.mode).toBe('GLB');
  expect(layout.placements.map((p) => [p.index, p.slot])).toEqual([[0, 'ART_TEST-001'], [1, 'ART_TEST-002']]);
  expect(layout.left.map((a) => a.slug)).toEqual(['troisieme']);
  // départ CAM_ENTREE (0 ; −4) : ART_TEST-002 (4,96 ; 0) est plus proche que ART_TEST-001 (0 ; 4,96)
  expect(layout.placements.find((p) => p.slot === 'ART_TEST-002').loadRank).toBe(0);
});

// ---------------------------------------------------------------- lumière cuite

const lmMesh = (name, withUv1 = true, extras = { mimiarte_lightmap: 'LM_TEST' }) => {
  const g = new PlaneGeometry(1, 1);
  if (withUv1) g.setAttribute('uv1', new BufferAttribute(new Float32Array(8), 2));
  const m = new MeshStandardMaterial({ color: '#d4c9bc' });
  m.userData = { ...extras };
  const mesh = new Mesh(g, m);
  mesh.name = name;
  return mesh;
};

test('lumière cuite : lightmap sur UV1 (channel === 1), matériau simple, aucune lumière du GLB, toile du GLB retirée', () => {
  const root = new Group();
  const wall = lmMesh('WALL_A');
  const light = new PointLight('#fff', 10); light.name = 'L_SPOT';
  const slot = new Group(); slot.name = 'ART_TEST-001';
  const frame = new Mesh(new BoxGeometry(1, 1, 0.03), new MeshStandardMaterial()); frame.name = 'FRAME_TEST-001';
  const canvas = new Mesh(new PlaneGeometry(1, 1), new MeshStandardMaterial()); canvas.name = 'TOILE_TEST-001';
  slot.add(frame, canvas);
  const nav = lmMesh('NAV_FLOOR');
  root.add(wall, light, slot, nav);
  const lm = new Texture();
  const r = prepareGlbScene(root, new Map([['LM_TEST', lm]]));
  expect(wall.material).toBeInstanceOf(MeshBasicMaterial);
  expect(wall.material.lightMap).toBe(lm);
  expect(lm.channel).toBe(1);
  expect(wall.material.color.getHexString()).toBe('d4c9bc');
  let lights = 0;
  root.traverse((o) => { if (o.isLight) lights += 1; });
  expect(lights).toBe(0);
  expect(r.removedLights).toBe(1);
  expect(slot.getObjectByName('TOILE_TEST-001')).toBeUndefined();
  expect(slot.getObjectByName('FRAME_TEST-001')).toBe(frame);
  expect(nav.visible).toBe(false);
  const shadows = [];
  root.traverse((o) => { if (o.isMesh && (o.castShadow || o.receiveShadow)) shadows.push(o.name); });
  expect(shadows).toEqual([]);
});

test('lumière cuite : GLB sans lightmap → Lambert + ambiance douce signalée ; UV1 absente → pas de lightmap', () => {
  const root = new Group();
  const plain = lmMesh('WALL_B', false, {});
  const noUv1 = lmMesh('WALL_C', false);
  root.add(plain, noUv1);
  const r = prepareGlbScene(root, new Map([['LM_TEST', new Texture()]]));
  expect(r.baked).toBe(false);
  expect(plain.material.type).toBe('MeshLambertMaterial');
  expect(noUv1.material.lightMap ?? null).toBeNull();
  expect(r.warnings.join(' ')).toMatch(/UV1 absente/);
  expect(r.warnings.join(' ')).toMatch(/ambiance douce/);
});

test('toiles fidèles inchangées : MeshBasicMaterial, toneMapped === false, sRGB', () => {
  const m = createArtworkMaterial(new Texture());
  expect(m).toBeInstanceOf(MeshBasicMaterial);
  expect(m.toneMapped).toBe(false);
  expect(m.map.colorSpace).toBe('srgb');
});

// ---------------------------------------------------------------- collisions

const room = () => {
  const root = new Group();
  const floor = new Mesh(new PlaneGeometry(10, 10).rotateX(-Math.PI / 2), new MeshBasicMaterial()); floor.name = 'NAV_FLOOR';
  const step = new Mesh(new BoxGeometry(2, 0.2, 2).translate(3, 0.1, 3), new MeshBasicMaterial()); step.name = 'NAV_FLOOR';
  const wall = new Mesh(new PlaneGeometry(10, 3).translate(0, 1.5, -4), new MeshBasicMaterial()); wall.name = 'COL_A';
  const visible = new Mesh(new PlaneGeometry(10, 3).translate(0, 1.5, -4.5), new MeshBasicMaterial()); visible.name = 'WALL_A';
  root.add(floor, step, wall, visible);
  prepareGlbScene(root);
  return buildCollider(root);
};

test('collisions : COL_* prioritaire sur WALL_*, le mur arrête à la marge, le sol est suivi, hors du sol refusé', () => {
  const c = room();
  expect(c.walls.map((w) => w.name)).toEqual(['COL_A']);
  expect(eyeAt(c, 0, 0, 1.65)).toBeCloseTo(1.65, 6);
  expect(eyeAt(c, 3, 3, 1.65)).toBeCloseTo(1.85, 6);                 // marche de 20 cm : yeux relevés
  const blocked = stepTo(c, [0, 1.65, 0], [0, 1.65, -6], { margin: 0.45, eyeHeight: 1.65 });
  expect(blocked.blocked).toBe(true);
  expect(blocked.position[2]).toBeCloseTo(-3.55, 6);                  // mur à −4, marge 0,45
  const free = stepTo(c, [0, 1.65, 0], [2, 1.65, 2], { margin: 0.45, eyeHeight: 1.65 });
  expect(free).toMatchObject({ blocked: false, refused: false });
  expect(stepTo(c, [0, 1.65, 0], [0, 1.65, 9], {}).refused).toBe(true);   // hors du sol
  // point de vue calculé derrière un mur : ramené devant
  const v = settleView(c, { position: [0, 1.6, -7], lookAt: [0, 1.6, 1] }, { margin: 0.45, eyeHeight: 1.65 });
  expect(v.position[2]).toBeCloseTo(-3.55, 6);
});

test('collisions : sans COL_*, les murs WALL_* servent', () => {
  const root = new Group();
  const wall = new Mesh(new PlaneGeometry(4, 3), new MeshBasicMaterial()); wall.name = 'WALL_X';
  root.add(wall);
  expect(buildCollider(root).walls).toEqual([wall]);
});

// ---------------------------------------------------------------- chargement et repli

const stream = (buf, size = 4096) => ({
  getReader: () => {
    let at = 0;
    return { read: async () => (at >= buf.length ? { done: true } : { done: false, value: new Uint8Array(buf.subarray(at, (at += size))) }) };
  },
});
const okFetch = (buf) => jest.fn(async () => ({ ok: true, status: 200, headers: { get: () => String(buf.length) }, body: stream(buf) }));
const opts = (fetchImpl, extra = {}) => ({ fetchImpl, subtle: webcrypto.subtle, resolveUrl: (u) => u, ...extra });

test('chargement : flux avec progression réelle, sha256 vérifié avant analyse', async () => {
  const progress = [];
  const buf = await fetchVerifiedGlb(pickVariant(scene(), false), opts(okFetch(MINIMAL), { onProgress: (p) => progress.push(p) }));
  expect(buf.byteLength).toBe(MINIMAL.length);
  expect(progress.length).toBeGreaterThan(1);
  expect(progress[progress.length - 1]).toBe(1);
});

test.each([
  ['404', () => jest.fn(async () => ({ ok: false, status: 404, headers: { get: () => null } })), scene(), 'HTTP'],
  ['sha256 différent', () => okFetch(MINIMAL), scene({ sha256: 'b'.repeat(64) }), 'SHA256'],
  ['octets annoncés > plafond', () => okFetch(MINIMAL), scene({ bytes: SCENE_HARD_CAP_BYTES + 1 }), 'PLAFOND'],
  ['réseau', () => jest.fn(async () => { throw new Error('hors ligne'); }), scene(), 'RESEAU'],
])('repli : %s → SceneLoadError %s', async (_, makeFetch, sc, code) => {
  const f = makeFetch();
  await expect(fetchVerifiedGlb(pickVariant(sc, false), opts(f))).rejects.toMatchObject({ code });
});

test('repli : octets annoncés au-delà du plafond → aucun téléchargement', async () => {
  const f = okFetch(MINIMAL);
  await expect(fetchVerifiedGlb(pickVariant(scene({ bytes: SCENE_HARD_CAP_BYTES + 1 }), false), opts(f))).rejects.toMatchObject({ code: 'PLAFOND' });
  expect(f).not.toHaveBeenCalled();
});

test('repli : délai dépassé → DELAI', async () => {
  const hang = jest.fn((url, { signal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error('aborted')))));
  await expect(fetchVerifiedGlb(pickVariant(scene(), false), opts(hang, { timeoutMs: 30 }))).rejects.toMatchObject({ code: 'DELAI' });
});

test('quitter pendant la lecture du décor termine les deux promesses du lecteur', async () => {
  const controller = new AbortController();
  const fetchImpl = jest.fn(async (_, { signal }) => {
    const closed = new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(new DOMException('annulé', 'AbortError')));
    });
    const read = () => {
      controller.abort();
      return Promise.reject(new DOMException('lecture annulée', 'AbortError'));
    };
    return { ok: true, body: { getReader: () => ({ closed, read }) } };
  });
  const options = opts(fetchImpl, { signal: controller.signal });
  await expect(fetchVerifiedGlb(pickVariant(scene(), false), options)).rejects.toMatchObject({ code: 'ANNULE' });
  await expect(fetchVerifiedGlb(pickVariant(scene(), false), options)).rejects.toMatchObject({ code: 'ANNULE' });
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});

test('repli : octets reçus au-delà du plafond en cours de flux → PLAFOND', async () => {
  const f = jest.fn(async () => ({ ok: true, status: 200, headers: { get: () => null }, body: stream(MINIMAL, 1000) }));
  await expect(fetchVerifiedGlb(pickVariant(scene({ bytes: null }), false), opts(f, { maxBytes: 2000 }))).rejects.toMatchObject({ code: 'PLAFOND' });
});

test('repli : GLB corrompu → ANALYSE', async () => {
  const bad = Buffer.from(MINIMAL); bad.write('XXXX', 0, 'ascii');
  await expect(parseGlb(asArrayBuffer(bad), new GLTFLoader())).rejects.toBeInstanceOf(SceneLoadError);
  await expect(parseGlb(asArrayBuffer(bad.subarray(0, 40)), new GLTFLoader())).rejects.toMatchObject({ code: expect.stringMatching(/ANALYSE|EXTENSION/) });
});

test('variante mobile choisie sur petit écran si elle existe, budget signalé', () => {
  const sc = toEngineConfig(resp({ scene: scene({ bytes: 5 * 1024 * 1024, mobile: scene({ url: '/media/expositions/t/m.glb', bytes: 3 * 1024 * 1024 }) }) })).scene;
  expect(pickVariant(sc, true)).toMatchObject({ url: '/media/expositions/t/m.glb', mobile: true, overBudget: true });
  expect(pickVariant(sc, false)).toMatchObject({ mobile: false, overBudget: true });
  expect(pickVariant({ ...sc, mobile: undefined }, true).mobile).toBe(false);
});

test('chaîne complète : blockout-v2 → vérifié, analysé, emplacements et sol (FLOOR_*) ; toile du GLB retirée', async () => {
  const sc = { kind: 'glb', url: '/media/expositions/t/b.glb', sha256: sha(BLOCKOUT), bytes: BLOCKOUT.length, budget: { timeoutS: 20 } };
  const d = await loadGlbDecor({ scene: sc, mobile: false, loader: new GLTFLoader(), fetchOptions: opts(okFetch(BLOCKOUT)) });
  expect(d.slots.map((s) => s.name)).toEqual(['ART_ALV-002', 'ART_ALV-008']);
  expect(d.collider.floors.length).toBeGreaterThan(0);
  expect(d.baked).toBe(false);
  expect(d.warnings.join(' ')).toMatch(/NAV_FLOOR absent/);
  expect(d.root.getObjectByName('TOILE_ALV-002')).toBeUndefined();
  expect(d.root.getObjectByName('FRAME_ALV-002')).toBeDefined();
  let lights = 0;
  d.root.traverse((o) => { if (o.isLight) lights += 1; });
  expect(lights).toBe(0);
});

test('chaîne complète : sha256 faux → rien n’est analysé', async () => {
  const loader = new GLTFLoader();
  const parse = jest.spyOn(loader, 'parse');
  await expect(loadGlbDecor({ scene: scene({ sha256: 'c'.repeat(64) }), loader, fetchOptions: opts(okFetch(MINIMAL)) }))
    .rejects.toMatchObject({ code: 'SHA256' });
  expect(parse).not.toHaveBeenCalled();
});

test('repli dans le moteur : le décor GLB signale une erreur → décor procédural, statut et code pour l’admin', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  const Failing = ({ onFail }) => {
    useEffect(() => { onFail(new SceneLoadError('SHA256', 'empreinte différente')); }, [onFail]);
    return <p>décor glb</p>;
  };
  const statuses = [];
  const config = toEngineConfig(resp({ scene: scene() }));
  render(<Decor config={config} loader={() => Promise.resolve({ default: Failing })}
    procedural={() => <p>décor procédural</p>} onStatus={(s) => statuses.push(s)} />);
  expect(await screen.findByText('décor procédural')).toBeInTheDocument();
  await waitFor(() => expect(statuses[statuses.length - 1]).toEqual({ decor: 'procedural', error: 'SHA256' }));
  expect(warn.mock.calls[0][0]).toMatch(/SHA256/);
  warn.mockRestore();
});

test('GLB de test : scène minimale déterministe (< 30 Ko), blockout-v2 identique à la source', () => {
  expect(MINIMAL.length).toBeLessThan(30 * 1024);
  expect(sha(MINIMAL)).toBe('8fdea15d3e60bbb2ef5050e6cac10f2e34554ec5082642d68780e20c2c36a49a');
  expect(sha(BLOCKOUT)).toBe('df785bac5da3353487bb45d1198cb14d0ea69059aff4967e9020314b24dc1502');
  const j = glbJson(MINIMAL);
  expect(j.materials[0].extras.mimiarte_lightmap).toBe('LM_TEST');
  expect(Object.keys(j.meshes[0].primitives[0].attributes)).toEqual(['POSITION', 'NORMAL', 'TEXCOORD_0', 'TEXCOORD_1']);
});

// ---------------------------------------------------------------- cadre FRAME_* contre la toile réelle (réserve 2 d'Omar)

test('cadre : même format → gardé ; bornes 2,9 % gardé / 3,1 % masqué (une seule constante, 3 %)', () => {
  expect(FRAME_RATIO_TOLERANCE).toBe(0.03);
  expect(FRAME_MAX_BORDER_M).toBe(0.1);
  const toile = { w: 1, h: 1 };
  expect(frameFits({ w: 1.1, h: 1.1, cx: 0, cy: 0 }, toile)).toMatchObject({ keep: true, reason: null });
  // bordure 5 cm fixée par la hauteur ; ouverture (fw − 0,1) / 1 = 1,029 puis 1,031
  const keep = frameFits({ w: 1.129, h: 1.1, cx: 0, cy: 0 }, toile);
  expect(keep.gap).toBeCloseTo(0.029, 9);
  expect(keep.keep).toBe(true);
  const hide = frameFits({ w: 1.131, h: 1.1, cx: 0, cy: 0 }, toile);
  expect(hide.gap).toBeCloseTo(0.031, 9);
  expect(hide).toMatchObject({ keep: false, reason: 'format différent (écart 3,10 % > 3 %)' });
});

test('cadre : portrait dans un cadre paysage (capture 3), toile qui déborde, bordure > 10 cm → masqué', () => {
  expect(frameFits({ w: 1.5, h: 1.1, cx: 0, cy: 0 }, { w: 0.75, h: 1 }).keep).toBe(false);
  expect(frameFits({ w: 1, h: 1, cx: 0, cy: 0 }, { w: 1.1, h: 0.9 })).toMatchObject({ keep: false, reason: 'la toile déborde du cadre' });
  expect(frameFits({ w: 1.3, h: 1.3, cx: 0, cy: 0 }, { w: 1, h: 1 })).toMatchObject({ keep: false, reason: 'bordure de 15,0 cm > 10 cm' });
  expect(frameFits({ w: 1.2, h: 1.2, cx: 0, cy: 0 }, { w: 1, h: 1 }).keep).toBe(true);   // 10 cm pile : gardé
  expect(frameFits(null, { w: 1, h: 1 }).keep).toBe(false);
  expect(frameFits({ w: 1.1, h: 1.1 }, { w: 0, h: 1 }).keep).toBe(false);
});

// Emplacement three tourné (comme ART_ALV-008) avec un cadre décentré de 3 cm / −2 cm, enfant de l'emplacement.
const slotWithFrame = (fw, fh, cx = 0, cy = 0) => {
  const root = new Group();
  const slot = new Group();
  slot.name = 'ART_T-1';
  slot.position.set(4, 1.5, -9);
  slot.rotation.set(0, -2.09, 0);
  const frame = new Mesh(new BoxGeometry(fw, fh, 0.03), new MeshBasicMaterial());
  frame.name = 'FRAME_T-1';
  frame.position.set(cx, cy, 0.01);
  slot.add(frame);
  root.add(slot);
  root.updateMatrixWorld(true);
  return { root, slot, frame };
};

test('cadre : décentré de l’emplacement → gardé, recentré sur la toile par translation seule (jamais d’échelle)', () => {
  const { slot, frame } = slotWithFrame(1.1, 1.1, 0.03, -0.02);
  const box = frameBoxInSlot(slot, frame);
  expect(box.w).toBeCloseTo(1.1, 6);
  expect(box.h).toBeCloseTo(1.1, 6);
  expect(box.cx).toBeCloseTo(0.03, 6);
  expect(box.cy).toBeCloseTo(-0.02, 6);
  const d = fitFrameToCanvas(slot, { w: 1, h: 1 });
  expect(d).toHaveLength(1);
  expect(d[0]).toMatchObject({ frame: 'FRAME_T-1', keep: true });
  expect(frame.visible).toBe(true);
  const after = frameBoxInSlot(slot, frame);
  expect(after.cx).toBeCloseTo(0, 6);
  expect(after.cy).toBeCloseTo(0, 6);
  expect(after.w).toBeCloseTo(1.1, 6);   // même taille : rien d'étiré
  expect(after.h).toBeCloseTo(1.1, 6);
  expect(frame.position.z).toBeCloseTo(0.01, 9);   // profondeur inchangée
  expect(frame.scale.toArray()).toEqual([1, 1, 1]);
  // toile d'un autre format ensuite : masqué, toujours sans échelle
  fitFrameToCanvas(slot, { w: 1.2, h: 0.6 });
  expect(frame.visible).toBe(false);
  expect(frame.scale.toArray()).toEqual([1, 1, 1]);
});

test('cadre : signalement console + data-frames-hidden (nombre de cadres masqués) sur la salle', () => {
  const info = jest.spyOn(console, 'info').mockImplementation(() => {});
  const { slot } = slotWithFrame(1.5, 1.1);
  const el = document.createElement('div');
  applyGlbFrame(slot, { w: 0.75, h: 1 }, el);
  expect(el.getAttribute('data-frames-hidden')).toBe('1');
  expect(info.mock.calls[0][0]).toMatch(/cadre FRAME_T-1 masqué : format différent/);
  applyGlbFrame(slot, { w: 0.75, h: 1 }, el);   // même décision : pas de doublon
  expect(el.getAttribute('data-frames-hidden')).toBe('1');
  expect(info).toHaveBeenCalledTimes(1);
  applyGlbFrame(slot, { w: 1.4, h: 1.0 }, el);  // toile au format du cadre : de nouveau visible
  expect(el.getAttribute('data-frames-hidden')).toBe('0');
  expect(applyGlbFrame(new Group(), { w: 1, h: 1 }, el)).toBeNull();   // emplacement sans cadre
  info.mockRestore();
});

test('cadre : blockout-v2, image d’un autre format que FRAME_ALV-002 → masqué ; au bon format → visible', async () => {
  const sc = { kind: 'glb', url: '/media/expositions/t/b.glb', sha256: sha(BLOCKOUT), bytes: BLOCKOUT.length, budget: { timeoutS: 20 } };
  const d = await loadGlbDecor({ scene: sc, mobile: false, loader: new GLTFLoader(), fetchOptions: opts(okFetch(BLOCKOUT)) });
  const slot = d.slots.find((s) => s.name === 'ART_ALV-002');
  expect(slot.node.name).toBe('ART_ALV-002');
  const frame = d.root.getObjectByName('FRAME_ALV-002');
  expect(frame.visible).toBe(false);   // masqué dès le chargement : décision en attente de l'image
  const box = frameBoxInSlot(slot.node, frame);
  expect(box.w).toBeCloseTo(1.092, 3);   // cadre portrait 1,092 × 1,442 m du blockout
  expect(box.h).toBeCloseTo(1.442, 3);
  // l'accrochage transmet le nœud de l'emplacement à la toile
  const layout = hangOnGlbSlots([art(1, 'paysage', 4000, 3000)], d.slots, toEngineConfig(resp()));
  expect(layout.placements[0].node).toBe(slot.node);
  const p = layout.placements[0];
  expect(fitFrameToCanvas(p.node, { w: p.width, h: p.height })[0].keep).toBe(false);   // paysage dans un cadre portrait
  expect(frame.visible).toBe(false);
  expect(fitFrameToCanvas(slot.node, { w: 0.992, h: 1.342 })[0].keep).toBe(true);     // ouverture du cadre, bordure 5 cm
  expect(frame.visible).toBe(true);
  expect(frame.scale.toArray()).toEqual([1, 1, 1]);
});

// ---------------------------------------------------------------- 2e contrôle d'Omar : aucun cadre visible sans décision

test('cadre : écart affiché avec 2 décimales et la virgule (3,01 % masqué)', () => {
  // bordure 5 cm fixée par la hauteur ; ouverture (1,1301 − 0,1) / 1 = 1,0301
  const d = frameFits({ w: 1.1301, h: 1.1, cx: 0, cy: 0 }, { w: 1, h: 1 });
  expect(d).toMatchObject({ keep: false, reason: 'format différent (écart 3,01 % > 3 %)' });
});

// GLB fabriqué en mémoire (nœuds seuls, sans maillage) : en-tête + morceau JSON aligné sur 4 octets.
const glbFromNodes = (nodes) => {
  const kids = nodes.flatMap(({ children: c = [] }) => c);   // nœuds enfants : hors de la liste de la scène
  const json = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i).filter((i) => !kids.includes(i)) }], nodes }));
  const pad = (4 - (json.length % 4)) % 4;
  const chunk = Buffer.concat([json, Buffer.alloc(pad, 0x20)]);
  const head = Buffer.alloc(20);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + chunk.length, 8);
  head.writeUInt32LE(chunk.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([head, chunk]);
};

test('cadre orphelin : FRAME_X-1 frère de ART_X-1 (non parenté) → masqué, signalé, compté dans data-frames-hidden', async () => {
  const info = jest.spyOn(console, 'info').mockImplementation(() => {});
  const buf = glbFromNodes([
    { name: 'ART_X-1', translation: [0, 1.5, -4] },
    { name: 'FRAME_X-1', translation: [0, 1.5, -4] },
    { name: 'NAV_FLOOR' },
  ]);
  const sc = { kind: 'glb', url: '/media/expositions/t/o.glb', sha256: sha(buf), bytes: buf.length, budget: { timeoutS: 20 } };
  const d = await loadGlbDecor({ scene: sc, mobile: false, loader: new GLTFLoader(), fetchOptions: opts(okFetch(buf)) });
  const frame = d.root.getObjectByName('FRAME_X-1');
  expect(frame.parent.name).not.toMatch(/^ART_/);
  expect(frame.visible).toBe(false);
  expect(info.mock.calls.map((c) => c[0])).toContain('[exposition] cadre FRAME_X-1 masqué : pas enfant direct d\'un ART_');
  const slot = d.slots.find((s) => s.name === 'ART_X-1').node;
  const el = document.createElement('div');
  expect(reportHiddenFrames(slot, el)).toBe(1);
  expect(el.getAttribute('data-frames-hidden')).toBe('1');
  // la toile de l'emplacement ne le rend jamais visible (il n'est pas son enfant)
  expect(applyGlbFrame(slot, { w: 1, h: 1 }, el)).toBeNull();
  expect(frame.visible).toBe(false);
  expect(el.getAttribute('data-frames-hidden')).toBe('1');
  info.mockRestore();
});

test('cadre petit-enfant (sous un autre nœud de l’emplacement) → masqué comme orphelin', () => {
  const info = jest.spyOn(console, 'info').mockImplementation(() => {});
  const root = new Group();
  const slot = new Group(); slot.name = 'ART_P-1';
  const holder = new Group(); holder.name = 'FRAME_P-1';
  const inner = new Mesh(new BoxGeometry(1, 1, 0.03), new MeshBasicMaterial()); inner.name = 'FRAME_P-1b';
  holder.add(inner); slot.add(holder); root.add(slot);
  prepareGlbScene(root);
  expect(inner.visible).toBe(false);
  expect(hiddenFrames(slot).get('FRAME_P-1b')).toBe('pas enfant direct d\'un ART_');
  expect(hiddenFrames(slot).get('FRAME_P-1')).toBe('image non chargée');
  info.mockRestore();
});

test('deux FRAME_* sous le même emplacement : chacun jugé (le 2e, d’un autre format, masqué)', () => {
  const info = jest.spyOn(console, 'info').mockImplementation(() => {});
  const { root, slot, frame } = slotWithFrame(1.1, 1.1);
  const second = new Mesh(new BoxGeometry(1.5, 1.1, 0.03), new MeshBasicMaterial());
  second.name = 'FRAME_T-1b';
  slot.add(second);
  root.updateMatrixWorld(true);
  prepareGlbScene(root);
  const el = document.createElement('div');
  const d = applyGlbFrame(slot, { w: 1, h: 1 }, el);
  expect(d.map((x) => [x.frame, x.keep])).toEqual([['FRAME_T-1', true], ['FRAME_T-1b', false]]);
  expect(frame.visible).toBe(true);
  expect(second.visible).toBe(false);
  expect(el.getAttribute('data-frames-hidden')).toBe('1');
  expect(info.mock.calls.map((c) => c[0])).toContain('[exposition] cadre FRAME_T-1b masqué : format différent (écart 40,00 % > 3 %)');
  info.mockRestore();
});

test('cadre masqué par défaut : avant le chargement invisible ; image au bon format → visible ; image en échec → invisible', () => {
  const info = jest.spyOn(console, 'info').mockImplementation(() => {});
  const { root, slot, frame } = slotWithFrame(1.1, 1.1);
  const r = prepareGlbScene(root);
  // avant le chargement de l'image
  expect(frame.visible).toBe(false);
  expect(r.framesHidden).toBe(1);
  const el = document.createElement('div');
  reportHiddenFrames(slot, el);
  expect(el.getAttribute('data-frames-hidden')).toBe('1');
  // image chargée au format du cadre
  applyGlbFrame(slot, { w: 1, h: 1 }, el);
  expect(frame.visible).toBe(true);
  expect(el.getAttribute('data-frames-hidden')).toBe('0');
  // un autre emplacement dont l'image échoue : toile = null → reste masqué, raison « image non chargée »
  const other = slotWithFrame(1.1, 1.1);
  prepareGlbScene(other.root);
  const el2 = document.createElement('div');
  expect(applyGlbFrame(other.slot, null, el2)[0]).toMatchObject({ frame: 'FRAME_T-1', keep: false, reason: 'image non chargée' });
  expect(other.frame.visible).toBe(false);
  expect(el2.getAttribute('data-frames-hidden')).toBe('1');
  expect(hiddenFrames(other.slot).get('FRAME_T-1')).toBe('image non chargée');
  info.mockRestore();
});

// ---------------------------------------------------------------- lightmaps compressées (KTX2) : Alluvions v7, 18/12

test('lightmap : texture trouvée par le nom de son image, source directe OU source d’une extension (KTX2, WebP)', () => {
  // forme réelle du GLB v7 (gltfpack -tc) : textures sans « source », image dans KHR_texture_basisu
  const ktx2 = {
    images: [{ name: 'LM_R1_HALL', mimeType: 'image/ktx2' }, { name: 'ALB_R1_HALL', mimeType: 'image/ktx2' }, { name: 'LM_Z_PATIO', mimeType: 'image/ktx2' }],
    textures: [{ sampler: 0, extensions: { KHR_texture_basisu: { source: 1 } } }, { sampler: 0, extensions: { KHR_texture_basisu: { source: 0 } } },
      { sampler: 0, extensions: { KHR_texture_basisu: { source: 2 } } }],
  };
  expect(lightmapTextureIndex(ktx2, 'LM_R1_HALL')).toBe(1);
  expect(lightmapTextureIndex(ktx2, 'LM_Z_PATIO')).toBe(2);
  expect(lightmapTextureIndex(ktx2, 'LM_ABSENTE')).toBe(-1);
  expect(lightmapTextureIndex({ images: [{ name: 'LM_W' }], textures: [{ extensions: { EXT_texture_webp: { source: 0 } } }] }, 'LM_W')).toBe(0);
  // PNG / JPEG : source directe ; texture nommée comme l'image
  expect(lightmapTextureIndex({ images: [{ name: 'A' }, { name: 'LM_TEST' }], textures: [{ source: 0 }, { source: 1 }] }, 'LM_TEST')).toBe(1);
  expect(lightmapTextureIndex({ images: [], textures: [{ name: 'LM_N' }] }, 'LM_N')).toBe(0);
  expect(lightmapTextureIndex({}, 'LM_TEST')).toBe(-1);
});

test('lightmap : JSON du vrai GLB Alluvions v7 (forme copiée) → les 7 LM_* ont leur texture', () => {
  const names = ['LM_R1_HALL', 'LM_R4_LAISSES', 'LM_R3_PLAINE', 'LM_R0_SEUIL', 'LM_R2_CRUES', 'LM_R5_BRAS_MORT', 'LM_Z_PATIO'];
  const images = names.flatMap((n) => [{ name: n, mimeType: 'image/ktx2' }, { name: n.replace('LM_', 'ALB_'), mimeType: 'image/ktx2' }]);
  const textures = images.map((_, i) => ({ sampler: 0, extensions: { KHR_texture_basisu: { source: i } } }));
  expect(names.map((n) => lightmapTextureIndex({ images, textures }, n))).toEqual([0, 2, 4, 6, 8, 10, 12]);
});

// Exposition du rendu (config.scene.exposureEv) : générique, 0 par défaut, bornes -6..+6, invalide = 0 + avertissement.
describe('exposition du rendu (scene.exposureEv)', () => {
  const withEv = (exposureEv) => ({ exhibition: { config: { scene: { kind: 'procedural', exposureEv } } } });
  const fakeGl = () => ({ toneMapping: null, outputColorSpace: null, toneMappingExposure: null });
  let warn;
  beforeEach(() => { warn = jest.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => warn.mockRestore());

  test('absente → 0 EV, toneMappingExposure = 1, aucun avertissement', () => {
    expect(readExposureEv({})).toBe(0);
    expect(toEngineConfig({ exhibition: { config: {} } }).exposureEv).toBe(0);
    const { toneMappingExposure, toneMapping, outputColorSpace } = applyRendererSettings(fakeGl(), toEngineConfig({ exhibition: { config: {} } }).exposureEv);
    expect(toneMappingExposure).toBe(1);
    expect(toneMapping).toBe(AgXToneMapping);
    expect(outputColorSpace).toBe(SRGBColorSpace);
    expect(warn).not.toHaveBeenCalled();
  });

  test('3,4 EV → toneMappingExposure = 2^3,4 ; bornes -6 et +6 acceptées', () => {
    const ev = toEngineConfig(withEv(3.4)).exposureEv;
    expect(ev).toBe(3.4);
    expect(applyRendererSettings(fakeGl(), ev).toneMappingExposure).toBeCloseTo(2 ** 3.4, 12);
    expect(applyRendererSettings(fakeGl(), ev).toneMappingExposure).toBeCloseTo(10.556, 3);
    expect(readExposureEv({ scene: { exposureEv: -6 } })).toBe(-6);
    expect(readExposureEv({ scene: { exposureEv: 6 } })).toBe(6);
    expect(warn).not.toHaveBeenCalled();
  });

  test.each([['texte', '3.4'], ['hors bornes haut', 6.01], ['hors bornes bas', -6.5], ['NaN', NaN], ['infini', Infinity], ['booléen', true], ['objet', { ev: 3 }]])(
    'invalide (%s) → 0 EV, toneMappingExposure = 1, avertissement console', (_, v) => {
      const ev = toEngineConfig(withEv(v)).exposureEv;
      expect(ev).toBe(0);
      expect(applyRendererSettings(fakeGl(), ev).toneMappingExposure).toBe(1);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('scene.exposureEv invalide'));
    });

  test('les toiles ne bougent pas : toneMapped === false, et three n’applique le tone mapping (donc l’exposition) qu’aux matériaux tone-mappés', () => {
    const { toneMappingExposure } = applyRendererSettings(fakeGl(), 3.4);
    const m = createArtworkMaterial(new Texture());
    expect(m.toneMapped).toBe(false);
    expect(toneMappingExposure).toBeGreaterThan(10);
    // Règle de three (WebGLPrograms.getParameters) : NoToneMapping si material.toneMapped est faux ; exposition lue
    // seulement dans les fonctions de tone mapping. Si three changeait cette règle, ce test le signalerait.
    const three = path.dirname(require.resolve('three/package.json'));
    const programs = fs.readFileSync(path.join(three, 'src/renderers/webgl/WebGLPrograms.js'), 'utf8');
    expect(programs).toMatch(/let toneMapping = NoToneMapping;\s*if \( material\.toneMapped \) \{/);
    const pars = fs.readFileSync(path.join(three, 'src/renderers/shaders/ShaderChunk/tonemapping_pars_fragment.glsl.js'), 'utf8');
    expect(pars).toMatch(/uniform float toneMappingExposure;/);
  });
});

// ---------------------------------------------------------------- format exposé (artworks[].displayFormatCm), 18/12
// Décision du 18/12 (voie c) : le GLB a des cadres au format exposé du JSON + 2,1 cm par côté ; la toile du moteur
// prend ce format quand l'exposition le donne, sinon la règle des m². Contrôle des 3 % (frameFits) inchangé.
describe('format exposé (displayFormatCm)', () => {
  const quiet = () => jest.spyOn(console, 'warn').mockImplementation(() => {});

  test('lecture : valide → { width, height } ; absent → null sans message', () => {
    const warn = quiet();
    expect(readDisplayFormatCm({ width: 105, height: 140, note: 'x' })).toEqual({ width: 105, height: 140 });
    expect(readDisplayFormatCm(undefined)).toBeNull();
    expect(readDisplayFormatCm(null)).toBeNull();
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  test.each([
    ['texte', '105 x 140'],
    ['largeur en texte', { width: '105', height: 140 }],
    ['zéro', { width: 0, height: 140 }],
    ['négatif', { width: 105, height: -140 }],
    ['hauteur manquante', { width: 105 }],
    ['NaN', { width: Number.NaN, height: 140 }],
    ['infini', { width: Number.POSITIVE_INFINITY, height: 140 }],
    ['liste', [105, 140]],
  ])('lecture : invalide (%s) → null + avertissement', (_, raw) => {
    const warn = quiet();
    expect(readDisplayFormatCm(raw, 'ART_X')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toMatch(/^\[exposition\] ART_X\.displayFormatCm invalide .* règle des m² utilisée$/);
    warn.mockRestore();
  });

  test('taille : 105 × 140 cm (pixels 1800 × 2400) → toile 1,05 × 1,40 m exacte, quelle que soit la surface cible', () => {
    const s = sizeFor({ area: 1.6, pxW: 1800, pxH: 2400, maxW: 2.6, maxH: 1.7, format: { width: 105, height: 140 } });
    expect(s.width).toBe(1.05);
    expect(s.height).toBeCloseTo(1.4, 12);
    expect(s).toMatchObject({ ratioKnown: true, source: 'format', overFormat: false });
    // pixels pas encore connus : format exact, provisoire
    expect(sizeFor({ area: 1, format: { width: 105, height: 140 } })).toMatchObject({ width: 1.05, height: 1.4, ratioKnown: false });
  });

  test('taille : absent → règle des m² inchangée (surface cible, ratio des pixels)', () => {
    const s = sizeFor({ area: 1, pxW: 1800, pxH: 2400, maxW: 2.6, maxH: 1.7 });
    expect(s.width).toBeCloseTo(Math.sqrt(0.75), 12);
    expect(s.width * s.height).toBeCloseTo(1, 12);
    expect(sizeFor({ area: 1, pxW: 1800, pxH: 2400, maxW: 2.6, maxH: 1.7, format: null })).toEqual(s);
  });

  test('jamais d’étirement : écart image / format > 3 % → largeur du format, hauteur des pixels, signalé ; bornes 2,9 / 3,1 %', () => {
    const s = sizeFor({ area: 1, pxW: 2000, pxH: 1000, format: { width: 100, height: 100 } });
    expect(s).toMatchObject({ width: 1, height: 0.5, overFormat: true });
    const at = (gap) => sizeFor({ area: 1, pxW: 1000 * (1 + gap), pxH: 1000, format: { width: 100, height: 100 } });
    expect(at(0.029)).toMatchObject({ overFormat: false });
    expect(at(0.031)).toMatchObject({ overFormat: true });
    expect(at(0.029).height).toBeCloseTo(1 / 1.029, 12);   // même sous 3 % : hauteur des pixels, jamais étirée
    expect(FORMAT_RATIO_TOLERANCE).toBe(0.03);
  });

  const alvConfig = ({ withFormat = true, formats = null } = {}) => ({
    artworks: ALV_V7.configArtworks.map((a) => {
      const o = ALV_V7.published.find((p) => p.slot === a.id);
      const displayFormatCm = formats ? formats[a.id] : a.displayFormatCm;
      return { id: a.id, role: a.role, catalogId: o.id, catalogSlug: o.slug, ...(withFormat ? { displayFormatCm } : {}) };
    }),
    navigation: { guidedTour: [] },
  });
  const ALV_ARTWORKS = ALV_V7.published.map((o) => ({ id: o.id, slug: o.slug, imageWidth: o.imageWidth, imageHeight: o.imageHeight, isPublished: true }));

  // Décor du vrai GLB v7 : ART_* (translation + rotation du GLB) et FRAME_* enfant direct, maillage = bornes POSITION.
  const alluvionsDecor = () => {
    const root = new Group();
    ALV_V7.slots.forEach((s) => {
      const slot = new Group();
      slot.name = s.name;
      slot.position.fromArray(s.translation);
      slot.quaternion.fromArray(s.rotation);
      s.frames.forEach((f) => {
        const size = f.max.map((v, i) => v - f.min[i]);
        const geo = new BoxGeometry(...size);
        geo.translate(...f.max.map((v, i) => (v + f.min[i]) / 2));
        const frame = new Mesh(geo, new MeshBasicMaterial());
        frame.name = f.name;
        slot.add(frame);
      });
      root.add(slot);
    });
    root.updateMatrixWorld(true);
    prepareGlbScene(root);
    const slots = readGlbSlots(nodesFromObject3D(root)).map((s) => ({ ...s, node: root.getObjectByName(s.name) }));
    return { root, slots };
  };
  // Chaîne du moteur : accrochage → taille finale avec les pixels du fichier (fitToFile) → cadre (applyGlbFrame).
  const hangAlluvions = (exhibitionConfig) => {
    const info = jest.spyOn(console, 'info').mockImplementation(() => {});
    const { root, slots } = alluvionsDecor();
    const config = toEngineConfig(resp({}, exhibitionConfig));
    const layout = hangOnGlbSlots(ALV_ARTWORKS, slots, config);
    const el = document.createElement('div');
    const sizes = {};
    const decisions = layout.placements.flatMap((p) => {
      const t = fitToFile(p, p.artwork.imageWidth, p.artwork.imageHeight, config.rules);
      sizes[p.slot] = t;
      return applyGlbFrame(p.node, { w: t.width, h: t.height }, el);
    });
    info.mockRestore();
    return { root, layout, decisions, sizes, hidden: el.getAttribute('data-frames-hidden') };
  };

  test('vrai GLB Alluvions v7 + config Alluvions + 8 images publiées → frameFits vrai pour les 8, compteur 0', () => {
    expect(ALV_V7.provenance.glbSha256).toBe('d304ec1e7c94971881635cf7f1627f790b06e721dc51c61dd9dead25fbddcf29');
    expect(ALV_V7.slots).toHaveLength(8);
    const { root, layout, decisions, sizes, hidden } = hangAlluvions(alvConfig());
    expect(layout.placements).toHaveLength(8);
    layout.placements.forEach((p) => expect(p.slot).toBe(ALV_V7.published.find((o) => o.id === p.artwork.id).slot));
    expect(decisions).toHaveLength(8);
    decisions.forEach((d) => expect([d.frame, d.keep, d.reason]).toEqual([d.frame, true, null]));
    decisions.forEach((d) => {
      expect(d.gap).toBeLessThan(0.0005);                     // ouverture du cadre = format exposé
      expect(d.border).toBeCloseTo(0.021, 3);                 // 2,1 cm par côté
    });
    expect(hidden).toBe('0');
    ALV_V7.slots.forEach((s) => expect(root.getObjectByName(s.frames[0].name).visible).toBe(true));
    expect(sizes['ART_ALV-002'].width).toBe(1.05);
    expect(sizes['ART_ALV-002'].height).toBeCloseTo(1.4, 12);
  });

  test('même décor SANS displayFormatCm (règle des m²) → 5 cadres masqués : 4 débordent, ALV-003 à 3,03 % (le défaut corrigé)', () => {
    const { decisions, hidden } = hangAlluvions(alvConfig({ withFormat: false }));
    expect(hidden).toBe('5');
    const off = Object.fromEntries(decisions.filter((d) => !d.keep).map((d) => [d.frame, d.reason]));
    expect(off).toEqual({
      'FRAME_ALV-001': 'la toile déborde du cadre',
      'FRAME_ALV-002': 'la toile déborde du cadre',
      'FRAME_ALV-003': 'format différent (écart 3,03 % > 3 %)',
      'FRAME_ALV-004': 'la toile déborde du cadre',
      'FRAME_ALV-007': 'la toile déborde du cadre',
    });
  });

  test('config : displayFormatCm invalide sur une œuvre → règle des m² pour elle seule + avertissement', () => {
    const warn = quiet();
    const formats = Object.fromEntries(ALV_V7.configArtworks.map((a) => [a.id, a.displayFormatCm]));
    formats['ART_ALV-002'] = { width: '105', height: 140 };
    const { sizes, decisions } = hangAlluvions(alvConfig({ formats }));
    expect(warn.mock.calls.map((c) => c[0])).toEqual([
      '[exposition] ART_ALV-002.displayFormatCm invalide ({"width":"105","height":140}) : { width, height } en cm, nombres > 0 attendus ; règle des m² utilisée',
    ]);
    expect(sizes['ART_ALV-002'].width * sizes['ART_ALV-002'].height).toBeCloseTo(1.6, 9);   // signature : 1,6 m²
    expect(decisions.filter((d) => !d.keep).map((d) => d.frame)).toEqual(['FRAME_ALV-002']);
    warn.mockRestore();
  });

  test('accrochage : écart image / format > 3 % signalé une fois (largeur du format, hauteur des pixels)', () => {
    const warn = quiet();
    const formats = Object.fromEntries(ALV_V7.configArtworks.map((a) => [a.id, a.displayFormatCm]));
    formats['ART_ALV-003'] = { width: 150, height: 100 };   // 3:2 pour une image 2:1
    const { sizes } = hangAlluvions(alvConfig({ formats }));
    expect(warn.mock.calls.map((c) => c[0])).toEqual([
      '[exposition] ART_ALV-003 : image 2000×1000 px et format exposé 150×100 cm s\'écartent de 33,33 % (> 3 %) : largeur du format, hauteur tirée des pixels (jamais d\'étirement)',
    ]);
    expect(sizes['ART_ALV-003']).toMatchObject({ width: 1.5, height: 0.75 });
    warn.mockRestore();
  });
});
