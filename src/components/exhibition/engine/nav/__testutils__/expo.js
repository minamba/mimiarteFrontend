// Outil de TEST : une exposition réelle (réponse publique figée + GLB du cerveau) passée par la chaîne du moteur.
import fs from 'fs';
import crypto from 'crypto';
import { readGlb } from './readGlb';
import { buildEngineModel } from '../../model';
import { nodesFromGltfJson, readGlbSlots, readGlbCameras, glbLayout } from '../../glbSlots';
import { cameraForView } from '../../cameras';
import { buildNavigation } from '../buildNavigation';
import { NON_SOLID } from '../solids';

// Descripteur d'exposition (donné par le test) : { api: réponse publique figée, glb: chemin, sha: sha256 attendu }.
export const glbAvailable = (e) => fs.existsSync(e.glb);

const cache = new Map();
export const loadExpo = async (e, { nonSolid = NON_SOLID } = {}) => {
  const name = e.name;
  const key = `${name}|${nonSolid.source}`;
  if (cache.has(key)) return cache.get(key);
  const buf = fs.readFileSync(e.glb);
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  if (sha !== e.sha) throw new Error(`${name} : GLB ${sha} ≠ ${e.sha}`);
  const model = buildEngineModel(JSON.parse(fs.readFileSync(e.api, 'utf8')));
  const { json, root, meshes } = await readGlb(e.glb);
  const nodes = nodesFromGltfJson(json);
  const cameras = readGlbCameras(nodes, model.config.cameras);
  const config = { ...model.config, cameras };
  const layout = glbLayout(model.layout, readGlbSlots(nodes), config);
  const nav = buildNavigation({ root, nodes, cameras }, { eyeHeight: config.navigation.eyeHeight, nonSolid });
  const N = layout.placements.length;
  const views = ['intro', 'overview', ...Array.from({ length: N }, (_, i) => i)];
  const targets = Object.fromEntries(views.map((v) => [v, { ...cameraForView(v, config, layout), view: v }]));
  const out = { name, model, config, layout, nav, views, targets, meshes, root, nodes };
  cache.set(key, out);
  return out;
};
