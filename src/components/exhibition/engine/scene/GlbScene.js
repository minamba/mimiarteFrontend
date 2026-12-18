import { useEffect, useState } from 'react';
import { useThree } from '@react-three/fiber';
import {
  acquireGltfLoader, disposeObject, fetchVerifiedGlb, parseGlb, pickVariant, releaseGltfLoader, SceneLoadError,
} from '../loaders';
import { checkStructure, nodesFromObject3D, readGlbCameras, readGlbSlots } from '../glbSlots';
import { buildCollider } from '../collision';
import { lightmapNames, prepareGlbScene } from './glbPrepare';

// Décor GLB : module du moteur unique, choisi par la configuration (scene.kind = 'glb'), comme le décor procédural.
// Interface commune des décors : { config, layout, palette, quality, onReady } ; en plus : onGlb (emplacements,
// caméras, collisions), onFail (repli procédural par Decor), onProgress (0-1, téléchargement réel).

// Lightmaps nommées : texture glTF dont l'image porte le nom désigné par extras.mimiarte_lightmap.
const loadLightmaps = async (gltf, names) => {
  const json = gltf.parser?.json ?? {};
  const out = new Map();
  await Promise.all(names.map(async (name) => {
    const image = (json.images ?? []).findIndex((im) => im?.name === name);
    const tex = (json.textures ?? []).findIndex((t) => t?.name === name || (image >= 0 && t?.source === image));
    if (tex < 0) return;
    try { out.set(name, await gltf.parser.getDependency('texture', tex)); } catch { /* signalé par prepareGlbScene */ }
  }));
  return out;
};

/**
 * Chaîne complète, sans React (injectable en test) : variante → octets vérifiés → analyse → structure → préparation.
 */
export const loadGlbDecor = async ({ scene, mobile, gl, signal, onProgress, fetchOptions = {}, loader }) => {
  const variant = pickVariant(scene, mobile);
  const buffer = await fetchVerifiedGlb(variant, {
    timeoutMs: (scene.budget?.timeoutS ?? 20) * 1000, onProgress, signal, ...fetchOptions,
  });
  const own = !loader;
  try {
    const gltfLoader = loader ?? await acquireGltfLoader(gl);
    const gltf = await parseGlb(buffer, gltfLoader);
    const root = gltf.scene;
    const nodes = nodesFromObject3D(root);
    const structure = checkStructure(nodes);
    if (!structure.ok) {
      disposeObject(root);
      throw new SceneLoadError('STRUCTURE', 'décor sans emplacement ART_* ou sans sol (NAV_FLOOR / FLOOR_*)');
    }
    const lightmaps = await loadLightmaps(gltf, lightmapNames(root));
    const prepared = prepareGlbScene(root, lightmaps);
    const warnings = [...structure.warnings, ...prepared.warnings];
    if (variant.overBudget) warnings.push(`décor au-delà du budget (${variant.bytes} octets)`);
    return {
      root,
      baked: prepared.baked,
      // nœud three de chaque emplacement : son cadre FRAME_* sera ajusté à la toile réelle (règle des 3 %)
      slots: readGlbSlots(nodes).map((s) => ({ ...s, node: root.getObjectByName(s.name) ?? null })),
      nodes,
      collider: buildCollider(root),
      warnings,
      variant,
    };
  } finally {
    if (own) releaseGltfLoader();
  }
};

const GlbScene = ({ config, quality, onReady, onGlb, onFail, onProgress, palette }) => {
  const { gl, invalidate } = useThree();
  const [decor, setDecor] = useState(null);

  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    loadGlbDecor({ scene: config.scene, mobile: quality?.low, gl, signal: controller.signal, onProgress })
      .then((d) => {
        if (!alive) { disposeObject(d.root); return; }
        if (d.warnings.length) console.info('[exposition] décor GLB :', d.warnings.join(' ; '));   // eslint-disable-line no-console
        setDecor(d);
        onGlb?.({ ...d, cameras: readGlbCameras(d.nodes, config.cameras) });
        onReady?.();
        invalidate();
      })
      .catch((e) => { if (alive) onFail?.(e); });
    return () => { alive = false; controller.abort(); };
  }, [config.scene]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { if (decor) disposeObject(decor.root); }, [decor]);

  if (!decor) return null;
  return (
    <>
      {/* Sans lightmap : une seule ambiance douce, aucune lumière directionnelle ni ombre. */}
      {!decor.baked && <hemisphereLight args={[palette?.sky ?? '#ffffff', palette?.ground ?? '#bbbbbb', 1.6]} />}
      <primitive object={decor.root} />
    </>
  );
};

export default GlbScene;
