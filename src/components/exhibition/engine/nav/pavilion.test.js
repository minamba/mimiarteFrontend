/** @jest-environment node */
import path from 'path';
import { buildCollider } from '../collision';
import { checkStructure, nodesFromGltfJson, readGlbCameras, readGlbSlots } from '../glbSlots';
import { buildNavigation } from './buildNavigation';
import { NavController } from './navController';
import { viewTarget } from './viewTarget';
import { readGlb } from './__testutils__/readGlb';

test('le GLB livré relie le patio, la galerie et chacun des neuf accrochages', async () => {
  const file = path.resolve('public/exhibitions/pavillon-chene.glb');
  const { root, json } = await readGlb(file);
  expect(json.meshes.length).toBeLessThan(60);
  const nodes = nodesFromGltfJson(json);
  expect(checkStructure(nodes)).toMatchObject({ ok: true, nav: true, slots: 9 });
  expect(json.extensionsRequired ?? []).not.toContain('KHR_lights_punctual');
  expect(nodes.some(({ name }) => name === 'RENDER_PAVILLON')).toBe(true);

  const cameras = readGlbCameras(nodes);
  const config = {
    cameras,
    navigation: { start: 'CAM_ARRIVEE', tour: ['CAM_ARRIVEE', 'CAM_GALERIE', 'CAM_SIGNATURE'], eyeHeight: 1.65, collisionMargin: 0.3 },
  };
  const placements = readGlbSlots(nodes).map((slot, index) => ({ ...slot, index, width: 1, height: 1.3 }));
  const { graph } = buildNavigation({ root, nodes, cameras });
  const collider = buildCollider(root);
  const views = ['intro', 'overview', ...placements.map(({ index }) => index)];
  const targets = views.map((view) => viewTarget(view, config, { placements }, collider));
  const controller = new NavController({ graph });
  for (const from of targets) {
    for (const to of targets) {
      if (from === to) continue;
      controller.jump(from);
      expect({ from: from.view, to: to.view, status: controller.goTo(to).status })
        .toEqual({ from: from.view, to: to.view, status: 'marche' });
    }
  }
});
