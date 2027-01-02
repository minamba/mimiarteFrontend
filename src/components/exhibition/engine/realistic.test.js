import { ClampToEdgeWrapping, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Texture } from 'three';
import FIXTURE from '../__fixtures__/exposition-defaut.json';
import { buildEngineModel } from './model';
import { PAVILION_URL, REALISTIC_SCENE } from './pavilion';
import { applyBakedLight } from './scene/realisticFinish';

const mesh = (name, material) => { const m = new Mesh(new PlaneGeometry(1, 1), material); m.name = name; return m; };
const material = (lightmap, extra = {}) => {
  const m = new MeshStandardMaterial(extra);
  if (lightmap) m.userData = { mimiarte_lightmap: lightmap, mimiarte_lightmap_intensity: 6 };
  return m;
};

const response = () => ({
  exhibition: { code: 'EXPO-DEFAUT-01', isDefault: true, sceneKind: 'Procedural', sceneUrl: null, config: FIXTURE, settings: {} },
  artworks: Array.from({ length: 6 }, (_, i) => ({
    id: i + 1, slug: `oeuvre-${i}`, title: `Œuvre ${i}`, imagePath: `/media/${i}.jpg`, imageWidth: 1000, imageHeight: 1200,
  })),
});

describe('pavillon réaliste', () => {
  test('la lumière cuite remplace les calculs d’éclairage, sur UV1', () => {
    const wall = material('LM_MUR');
    const floor = material('LM_SOL');
    const root = new Group();
    root.add(mesh('WALL_Enduits', wall), mesh('FLOOR_Dalles', floor));
    const map = new Texture();
    const result = applyBakedLight(root, new Map([['LM_MUR', map], ['LM_SOL', new Texture()]]));
    expect(result).toMatchObject({ baked: 2, missing: [], stone: [root.children[1].material] });
    const light = root.children[0].material;
    expect(light.isMeshBasicMaterial).toBe(true);
    expect(light.lightMap).toBe(map);
    expect(map.channel).toBe(1);
    expect(map.generateMipmaps).toBe(false);   // jamais la lumière d'un mur voisin à distance
    expect([map.wrapS, map.wrapT]).toEqual([ClampToEdgeWrapping, ClampToEdgeWrapping]);   // ni celle du bord opposé
    expect(light.lightMapIntensity).toBeCloseTo(6 * Math.PI);
  });

  test('sol de navigation caché, vitre à part, lightmap absente signalée', () => {
    const nav = mesh('NAV_FLOOR', material());
    const pane = mesh('WALL_Verre', material(null, { transparent: true }));
    const root = new Group();
    root.add(nav, pane, mesh('CEIL_Plafond', material('LM_PLAFOND')));
    const result = applyBakedLight(root, new Map());
    expect(nav.visible).toBe(false);
    expect(result.glassMeshes).toEqual([pane]);
    expect(result.missing).toEqual(['LM_PLAFOND']);
  });

  test('le décor réaliste n’est servi que sur demande', () => {
    expect(buildEngineModel(response(), { bundledPavilion: true }).config.sceneUrl).toBe(PAVILION_URL);
    const { config } = buildEngineModel(response(), { bundledPavilion: true, realistic: true });
    expect(config.sceneUrl).toBe(REALISTIC_SCENE.url);
    expect(config.pavilionArtworkRefs).toHaveLength(6);
  });
});
