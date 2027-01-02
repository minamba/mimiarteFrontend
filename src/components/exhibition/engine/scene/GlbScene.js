import { useEffect, useState } from 'react';
import { finishRealisticGallery, REALISTIC_MARKER } from './realisticFinish';
import { useThree } from '@react-three/fiber';
import { finishMineralGallery } from './mineralFinish';
import { PMREMGenerator, Vector3 } from 'three';
import {
  acquireGltfLoader, disposeObject, fetchVerifiedGlb, parseGlb, pickVariant, releaseGltfLoader, SceneLoadError,
} from '../loaders';
import { checkStructure, nodesFromObject3D, readGlbCameras, readGlbSlots } from '../glbSlots';
import { buildCollider } from '../collision';
import { lightmapNames, lightmapTextureIndex, PAVILION_MARKER, prepareGlbScene, preparePavilion } from './glbPrepare';

// Décor GLB : module du moteur unique, choisi par la configuration (scene.kind = 'glb'), comme le décor procédural.
// Interface commune des décors : { config, layout, palette, quality, onReady } ; en plus : onGlb (emplacements,
// caméras, collisions), onFail (repli procédural par Decor), onProgress (0-1, téléchargement réel).

// Lightmaps nommées : texture glTF dont l'image porte le nom désigné par extras.mimiarte_lightmap.
const loadLightmaps = async (gltf, names) => {
  const json = gltf.parser?.json ?? {};
  const out = new Map();
  await Promise.all(names.map(async (name) => {
    const tex = lightmapTextureIndex(json, name);   // KTX2 : la source est dans KHR_texture_basisu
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
    timeoutMs: (scene.timeoutS ?? scene.budget?.timeoutS ?? 20) * 1000,
    ...(scene.maxBytes ? { maxBytes: scene.maxBytes } : {}), onProgress, signal, ...fetchOptions,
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
    const realistic = Boolean(scene.realistic && root.getObjectByName(REALISTIC_MARKER));
    const pavilion = realistic || Boolean(root.getObjectByName(PAVILION_MARKER));
    const lightmaps = realistic ? await loadLightmaps(gltf, lightmapNames(root)) : null;
    if (pavilion && !realistic) preparePavilion(root, mobile);
    const prepared = pavilion ? { baked: false, warnings: [] }
      : prepareGlbScene(root, await loadLightmaps(gltf, lightmapNames(root)));
    const warnings = [...structure.warnings, ...prepared.warnings];
    if (variant.overBudget) warnings.push(`décor au-delà du budget (${variant.bytes} octets)`);
    return {
      root,
      pavilion,
      realistic,
      lightmaps,
      alluvial: gltf.parser?.json?.materials?.some(m => m.name?.endsWith('_SOL_TERRAZZO_ALLUVIAL')),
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
  const { gl, scene, invalidate } = useThree();
  const [decor, setDecor] = useState(null);

  useEffect(() => {
    let alive = true;
    let finish = null;
    const controller = new AbortController();
    // StrictMode can dispose this effect before the first request is needed.
    Promise.resolve().then(() => alive
      ? loadGlbDecor({ scene: config.scene, mobile: quality?.low, gl, signal: controller.signal, onProgress })
      : null)
      .then(async (d) => {
        if (!d) return;
        if (d.realistic && alive) {
          finish = finishRealisticGallery({ ...d, gl, scene, settings: config.scene.realistic, mobile: quality?.low, invalidate });
          scene.add(d.root);   // présent dans la scène pour la sonde de reflets
          await finish.ready;
        }
        if (!alive) { disposeObject(d.root); return; }
        if (d.warnings.length) console.info('[exposition] décor GLB :', d.warnings.join(' ; '));   // eslint-disable-line no-console
        setDecor(d);
        onGlb?.({ ...d, cameras: readGlbCameras(d.nodes, config.pavilionArtworkRefs ? [] : config.cameras) });
        onReady?.();
        invalidate();
      })
      .catch((e) => { if (alive) onFail?.(e); });
    return () => { alive = false; controller.abort(); finish?.dispose(); };
  }, [config.scene]);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { if (decor) disposeObject(decor.root); }, [decor]);

  useEffect(() => decor?.alluvial ? finishMineralGallery(decor.root, gl, scene, invalidate) : undefined, [decor, gl, scene, invalidate]);

  useEffect(() => {
    if (!decor?.pavilion || decor.realistic) return undefined;
    // Sample the glazing, garden and plaster at seat height in the central bay.
    // Filtering the capture once keeps the reflection stable while walking.
    const generator = new PMREMGenerator(gl);
    const probe = generator.fromScene(scene, 0, 0.1, 100, {
      position: new Vector3(0, 0.75, -10.8), size: quality?.low ? 64 : 128,
    });
    generator.dispose();
    const previous = scene.environment;
    const intensity = scene.environmentIntensity;
    scene.environment = probe.texture;
    scene.environmentIntensity = 0.85;
    invalidate();
    return () => {
      scene.environment = previous;
      scene.environmentIntensity = intensity;
      probe.dispose();
    };
  }, [decor, gl, scene, quality?.low, invalidate]);

  if (!decor) return null;
  return (
    <>
      {/* Sans lightmap : une seule ambiance douce, aucune lumière directionnelle ni ombre. */}
      {decor.pavilion && !decor.realistic && <hemisphereLight args={['#f5f7ff', '#dbc2a2', 1.62]} />}
      {!decor.pavilion && !decor.baked && <hemisphereLight args={[palette?.sky ?? '#ffffff', palette?.ground ?? '#bbbbbb', 1.6]} />}
      <primitive object={decor.root} />
    </>
  );
};

export default GlbScene;
