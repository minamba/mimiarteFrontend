import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AgXToneMapping, SRGBColorSpace, Vector3 } from 'three';
import Decor from './scene/Decor';
import Artwork from './Artwork';
import { decorPalette } from './materials';
import { cameraForView, easeInOutCubic } from './cameras';
import { glbLayout } from './glbSlots';
import { settleView } from './collision';
import { useT } from '../../../lib/i18n/I18nProvider';

// Moteur UNIQUE d'exposition (R3F). Il lit le modèle construit depuis la réponse publique (model.js) :
// configuration (géométrie, sceneKind, caméras, navigation, règles), accrochage (placeArtworks) et œuvres du catalogue.
// Il ne connaît aucune exposition en particulier : une nouvelle exposition = un JSON (+ un GLB en E4) + des réglages.
//
// Décor GLB (E4) : une fois chargé, les toiles s'accrochent à ses emplacements ART_* (hangOnGlbSlots), ses caméras
// CAM_* remplacent celles du JSON, et les points de vue calculés sont recalés par ses collisions (sol, murs).
// En échec, Decor se replie sur le décor procédural : accrochage et caméras d'E3, éclairage d'E3.
//
// Chargement progressif : décor d'abord, puis les toiles une à une dans l'ordre de visite (la signature, visible dès
// la caméra de départ, en premier). Mobile : dpr plafonné, pas d'ombres, rendu à la demande, textures ≤ 1024 px.

const isMobile = () => typeof window !== 'undefined'
  && ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || window.innerWidth < 768);

export const engineQuality = (mobile = isMobile()) => (mobile
  ? { low: true, dpr: [1, 1.5], antialias: false, maxTexture: 1024 }
  : { low: false, dpr: [1, 2], antialias: true, maxTexture: 2048 });

export const prefersReducedMotion = () => typeof window !== 'undefined'
  && Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

// Soleil (directionnel, sans ombre) : azimut depuis le nord vers l'est, élévation, lus dans la configuration.
export const sunPosition = ({ sunAzimuthDeg, sunElevationDeg }, distance = 60) => {
  const a = (sunAzimuthDeg * Math.PI) / 180;
  const e = (sunElevationDeg * Math.PI) / 180;
  return [distance * Math.sin(a) * Math.cos(e), distance * Math.sin(e), -distance * Math.cos(a) * Math.cos(e)];
};

// Réglages du rendu : AgX + sRGB ; exposition = 2^exposureEv (config.scene.exposureEv, 0 par défaut = ×1).
// toneMappingExposure n'agit que sur les matériaux tone-mappés (décor) : les toiles (toneMapped = false) ne bougent pas.
export const applyRendererSettings = (gl, exposureEv = 0) => {
  gl.toneMapping = AgXToneMapping;
  gl.outputColorSpace = SRGBColorSpace;
  gl.toneMappingExposure = 2 ** (Number.isFinite(exposureEv) ? exposureEv : 0);
  return gl;
};

// Caméra : glisse vers la cible (easeInOutCubic, durée du JSON) ; mouvement réduit ou fondu → saut direct.
const CameraRig = ({ target, reduced }) => {
  const { camera, invalidate } = useThree();
  const anim = useRef(null);
  const look = useRef(new Vector3(...(target?.lookAt ?? [0, 1.6, -10])));
  const first = useRef(true);

  useEffect(() => {
    if (!target) return;
    const toPos = new Vector3(...target.position);
    const toLook = new Vector3(...target.lookAt);
    if (first.current || reduced || target.fade || !target.duration) {
      first.current = false;
      camera.position.copy(toPos);
      look.current.copy(toLook);
      camera.fov = target.fov;
      camera.updateProjectionMatrix();
      camera.lookAt(look.current);
      anim.current = null;
      invalidate();
      return;
    }
    anim.current = {
      t0: performance.now(), ms: target.duration * 1000,
      fromPos: camera.position.clone(), toPos, fromLook: look.current.clone(), toLook, fromFov: camera.fov, toFov: target.fov,
    };
    invalidate();
  }, [target, reduced, camera, invalidate]);

  useFrame(() => {
    const a = anim.current;
    if (!a) return;
    const k = Math.min(1, (performance.now() - a.t0) / a.ms);
    const e = easeInOutCubic(k);
    camera.position.lerpVectors(a.fromPos, a.toPos, e);
    look.current.lerpVectors(a.fromLook, a.toLook, e);
    camera.fov = a.fromFov + (a.toFov - a.fromFov) * e;
    camera.updateProjectionMatrix();
    camera.lookAt(look.current);
    if (k < 1) invalidate(); else anim.current = null;
  });
  return null;
};

const ExhibitionEngine = ({ model, view, onSelect }) => {
  const t = useT();
  const { config: baseConfig, layout: baseLayout, artworks } = model;
  const quality = useMemo(() => engineQuality(), []);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const palette = useMemo(() => decorPalette(baseConfig.settings), [baseConfig.settings]);
  const [decorReady, setDecorReady] = useState(false);
  const [loadedCount, setLoadedCount] = useState(0);
  const [status, setStatus] = useState({ decor: baseConfig.sceneKind === 'Glb' ? 'glb-chargement' : 'procedural', error: null });
  const [glb, setGlb] = useState(null);
  const [progress, setProgress] = useState(0);
  const onReady = useCallback(() => setDecorReady(true), []);
  const onLoaded = useCallback(() => setLoadedCount((n) => n + 1), []);
  const onProgress = useCallback((p) => setProgress(p), []);

  // Décor GLB prêt : caméras du GLB (sinon du JSON), accrochage sur ses emplacements.
  const useGlb = status.decor === 'glb' && glb;
  const config = useMemo(() => (useGlb && glb.cameras.length ? { ...baseConfig, cameras: glb.cameras } : baseConfig), [useGlb, glb, baseConfig]);
  const layout = useMemo(() => (useGlb ? glbLayout(baseLayout, glb.slots, config) : baseLayout), [useGlb, glb, config, baseLayout]);
  useEffect(() => {
    if (useGlb && layout.left.length) {
      // eslint-disable-next-line no-console
      console.info(`[exposition] ${layout.left.length} œuvre(s) sans emplacement dans le décor (vue 2D en E5)`);
    }
  }, [useGlb, layout]);

  const target = useMemo(() => {
    const raw = cameraForView(view, config, layout);
    return useGlb && raw?.computed
      ? settleView(glb.collider, raw, { margin: config.navigation.collisionMargin, eyeHeight: config.navigation.eyeHeight })
      : raw;
  }, [view, config, layout, useGlb, glb]);
  const total = layout.placements.length;
  const fov = target?.fov ?? 50;
  const procedural = status.decor === 'procedural';

  return (
    <div className="room room--gl room--engine" data-decor={status.decor} data-decor-error={status.error ?? undefined}>
      <Canvas
        frameloop="demand"
        dpr={quality.dpr}
        shadows={false}
        gl={{ antialias: quality.antialias, powerPreference: 'high-performance' }}
        camera={{ fov, near: 0.1, far: 500, position: target?.position ?? [0, 1.65, 0] }}
        onCreated={({ gl }) => applyRendererSettings(gl, baseConfig.exposureEv)}
      >
        <color attach="background" args={[palette.sky]} />
        {procedural && (
          <>
            <hemisphereLight args={[palette.sky, palette.ground, palette.hemiIntensity]} />
            <ambientLight color={palette.light} intensity={0.35} />
            <directionalLight color={palette.sunColor} intensity={palette.sunIntensity} position={sunPosition(config.light)} />
          </>
        )}
        <Decor config={config} layout={layout} palette={palette} quality={quality} onReady={onReady}
          onStatus={setStatus} onGlb={setGlb} onProgress={onProgress} />
        {decorReady && (procedural || useGlb) && layout.placements.map((p) => (
          <Artwork key={`${p.artwork.id}-${p.index}-${p.slot ?? p.bay}`} placement={p} url={artworks[p.index]?.image} rules={config.rules}
            lightColor={palette.light} maxTexture={quality.maxTexture}
            enabled={(p.loadRank ?? p.index) <= loadedCount} onLoaded={onLoaded} onSelect={onSelect} />
        ))}
        <CameraRig target={target} reduced={reduced} />
      </Canvas>
      {status.decor === 'glb-chargement' && (
        <div className="room__progress" role="progressbar" aria-label={t('Ouverture de la salle…')}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <span style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
      {status.decor !== 'glb-chargement' && loadedCount < total && (
        <div className="room__progress" role="progressbar" aria-label={t('Ouverture de la salle…')}
          aria-valuemin={0} aria-valuemax={total} aria-valuenow={loadedCount}>
          <span style={{ width: `${Math.round((100 * loadedCount) / Math.max(1, total))}%` }} />
        </div>
      )}
      <div className="room__vignette" aria-hidden="true" />
    </div>
  );
};

export default ExhibitionEngine;
