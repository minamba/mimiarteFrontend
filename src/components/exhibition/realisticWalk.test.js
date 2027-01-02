/**
 * @jest-environment node
 */
// Chaque salle réaliste livrée se visite en entier : de l'entrée et de la vue d'ensemble, toute œuvre est atteignable.
import fs from 'fs';
import path from 'path';
import files from './realisticRooms.json';
import { buildEngineModel } from './engine/model';
import { nodesFromGltfJson, readGlbSlots, readGlbCameras, glbLayout } from './engine/glbSlots';
import { cameraForView } from './engine/cameras';
import { buildNavigation } from './engine/nav/buildNavigation';
import { readGlb } from './engine/nav/__testutils__/readGlb';
import { NavController } from './engine/nav/navController';

const PUBLIC = path.join(process.cwd(), 'public');
const plans = Object.fromEntries(fs.readdirSync(path.join(PUBLIC, 'exhibitions'))
  .flatMap((d) => Object.keys(files).map((code) => [code, path.join(PUBLIC, 'exhibitions', d, `import-${code}.json`)]))
  .filter(([, file]) => fs.existsSync(file)));

const artworks = Array.from({ length: 12 }, (_, i) => ({
  id: i + 1, slug: `o-${i}`, title: `Œuvre ${i}`, imagePath: `/m/${i}.jpg`, imageWidth: 1000, imageHeight: i % 2 ? 1400 : 1000,
}));

test.each(Object.keys(plans))('%s : toutes les œuvres accrochées sont atteignables', async (code) => {
  const plan = JSON.parse(fs.readFileSync(plans[code], 'utf8'));
  const model = buildEngineModel({
    exhibition: { code, isDefault: false, sceneKind: 'Procedural', sceneUrl: null, config: plan, settings: {} }, artworks,
  }, { realistic: true });
  const { json, root } = await readGlb(path.join(PUBLIC, model.config.sceneUrl));
  const nodes = nodesFromGltfJson(json);
  const cameras = readGlbCameras(nodes, model.config.cameras);
  const config = { ...model.config, cameras };
  const layout = glbLayout(model.layout, readGlbSlots(nodes), config);
  const { graph } = buildNavigation({ root, nodes, cameras }, { eyeHeight: config.navigation.eyeHeight });
  expect(layout.placements.length).toBeGreaterThan(0);
  const blocked = [];
  ['intro', 'overview'].forEach((a) => ['overview', ...layout.placements.keys()].forEach((b) => {
    if (a === b) return;
    const c = new NavController({ graph });
    c.jump({ ...cameraForView(a, config, layout), view: a });
    const target = { ...cameraForView(b, config, layout), view: b };
    if (c.goTo(target).status === 'bloque') blocked.push([a, b, c.position, target.position]);
  }));
  expect(blocked).toEqual([]);
}, 60000);
