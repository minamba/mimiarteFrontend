import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AgXToneMapping, SRGBColorSpace, Vector3 } from 'three';
import Decor from './scene/Decor';
import Artwork from './Artwork';
import { decorPalette } from './materials';
import { cameraForView, easeInOutCubic } from './cameras';
import { useT } from '../../../lib/i18n/I18nProvider';

// Moteur UNIQUE d'exposition (R3F). Il lit le modèle construit depuis la réponse publique (model.js) :
// configuration (géométrie, sceneKind, caméras, navigation, règles), accrochage (placeArtworks) et œuvres du catalogue.
// Il ne connaît aucune exposition en particulier : une nouvelle exposition = un JSON (+ un GLB en E4) + des réglages.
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
  const { config, layout, artworks } = model;
  const quality = useMemo(() => engineQuality(), []);
  const reduced = useMemo(() => prefersReducedMotion(), []);
  const palette = useMemo(() => decorPalette(config.settings), [config.settings]);
  const [decorReady, setDecorReady] = useState(false);
  const [loadedCount, setLoadedCount] = useState(0);
  const onReady = useCallback(() => setDecorReady(true), []);
  const onLoaded = useCallback(() => setLoadedCount((n) => n + 1), []);
  const target = useMemo(() => cameraForView(view, config, layout), [view, config, layout]);
  const total = layout.placements.length;
  const fov = target?.fov ?? 50;

  return (
    <div className="room room--gl room--engine">
      <Canvas
        frameloop="demand"
        dpr={quality.dpr}
        shadows={false}
        gl={{ antialias: quality.antialias, powerPreference: 'high-performance' }}
        camera={{ fov, near: 0.1, far: 500, position: target?.position ?? [0, 1.65, 0] }}
        onCreated={({ gl }) => {
          gl.toneMapping = AgXToneMapping;      // décor : AgX ; toiles : toneMapped = false
          gl.outputColorSpace = SRGBColorSpace;
        }}
      >
        <color attach="background" args={[palette.sky]} />
        <hemisphereLight args={[palette.sky, palette.ground, palette.hemiIntensity]} />
        <ambientLight color={palette.light} intensity={0.35} />
        <directionalLight color={palette.sunColor} intensity={palette.sunIntensity} position={sunPosition(config.light)} />
        <Decor config={config} layout={layout} palette={palette} quality={quality} onReady={onReady} />
        {decorReady && layout.placements.map((p) => (
          <Artwork key={`${p.artwork.id}-${p.index}`} placement={p} url={artworks[p.index]?.image} rules={config.rules}
            lightColor={palette.light} maxTexture={quality.maxTexture}
            enabled={p.index <= loadedCount} onLoaded={onLoaded} onSelect={onSelect} />
        ))}
        <CameraRig target={target} reduced={reduced} />
      </Canvas>
      {loadedCount < total && (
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
