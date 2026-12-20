import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { AgXToneMapping, SRGBColorSpace } from 'three';
import Decor from './scene/Decor';
import Artwork from './Artwork';
import { decorPalette } from './materials';
import { glbLayout } from './glbSlots';
import { NavController } from './nav/navController';
import { buildNavigation } from './nav/buildNavigation';
import { transitionVia } from './nav/tour';
import { viewTarget } from './nav/viewTarget';
import { pointerDown, pointerMove, pointerUp, clickAllowed, createGesture } from './nav/gesture';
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
// la caméra de départ, en premier). Rendu à la demande, textures ≤ 1024 px sur mobile.

const isMobile = () => typeof window !== 'undefined'
  && ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || window.innerWidth < 768);

export const engineQuality = (mobile = isMobile()) => (mobile
  ? { low: true, dpr: [1, 1.5], antialias: false, maxTexture: 1024 }
  : { low: false, dpr: [1, 2], antialias: true, maxTexture: 2048 });

const pavilionDpr = (mobile) => {
  const { innerWidth, innerHeight, devicePixelRatio } = window;
  const pixelBudget = mobile ? 800000 : 1450000;
  return Math.min(devicePixelRatio || 1, 1.25, Math.sqrt(pixelBudget / Math.max(1, innerWidth * innerHeight)));
};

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

// Caméra : UN seul contrôleur (NavController) la possède. Trajet par points de passage vérifiés (capsule contre tous
// les solides), marche à vitesse humaine, regard dans le sens de la marche puis vers l'œuvre ; arrivée signalée par
// onArrive(vue) quand la caméra est posée (le panneau de l'œuvre ne s'ouvre qu'alors). Premier affichage, mouvement
// réduit ou décor GLB pas encore prêt (rien n'est visible) → saut direct. Aucun chemin → le visiteur reste sur place.
const CameraRig = ({ target, reduced, ready, controller, tour, onArrive, onBlocked, viaFor, onFrame, renderDpr, fastPassages }) => {
  const { camera, invalidate } = useThree();
  const travelPace = useRef(1);
  const first = useRef(true);
  const wasReady = useRef(false);
  const slowFrames = useRef(0);

  useEffect(() => {
    if (!target) return;
    const c = controller;
    const justReady = ready && !wasReady.current;   // décor GLB prêt : ses caméras remplacent celles du JSON
    wasReady.current = ready;
    if (first.current || reduced || !ready || justReady) {
      first.current = false;
      c.jump(target);
    } else {
      const from = c.state === 'arret' ? c.target?.view : null;   // en marche : plus court chemin depuis ici
      const r = c.goTo(target, { via: viaFor(from, target.view), tour });
      // Keep every waypoint. Longer walks play faster, with a gentler pace for guided visits.
      const duration = c.motion?.duration ?? 0;
      travelPace.current = fastPassages ? Math.min(tour ? 3 : 4, Math.max(2, duration / 6)) : 1;
      onBlocked(r.status === 'bloque' ? { target, proposal: r.proposal } : null);
    }
    invalidate();
  }, [target, reduced, ready, fastPassages]);   // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((state, delta) => {
    const movingToView = controller.state === 'marche' || controller.pendingArrival !== null;
    const pace = movingToView ? travelPace.current : 1;
    const u = controller.update(Math.min(delta, renderDpr ? 0.25 : 0.1) * pace);
    if (!u) return;
    if (renderDpr) {
      // Ignore the first frame after a pause and keep the lower resolution until the camera stops.
      if (!u.busy) slowFrames.current = 0;
      else if (slowFrames.current < 4) {
        slowFrames.current = delta > 0.045 && delta < 1 ? slowFrames.current + 1 : 0;
      }
      const dpr = slowFrames.current >= 4 ? renderDpr * 0.72 : renderDpr;
      if (state.viewport.dpr !== dpr) state.setDpr(dpr);
    }
    camera.position.set(u.position[0], u.position[1], u.position[2]);
    camera.rotation.set(u.pitch, u.yaw, 0, 'YXZ');
    if (Math.abs(camera.fov - u.fov) > 1e-3) { camera.fov = u.fov; camera.updateProjectionMatrix(); }
    if (u.arrived !== undefined) onArrive?.(u.arrived);
    onFrame?.(u, state, delta);   // mesures (banc navigateur) : rien dans la page
    if (u.busy) invalidate();
  });
  return null;
};

// Donne au DOM (gestes) l'accès à invalidate() du rendu à la demande.
const Invalidator = forwardRef((_, ref) => {
  const { invalidate } = useThree();
  useImperativeHandle(ref, () => invalidate, [invalidate]);
  return null;
});

const ExhibitionEngine = ({ model, view, onSelect, onArrive, tour = false, onFrame }) => {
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
  const pavilion = Boolean(useGlb ? glb.pavilion : status.decor === 'glb-chargement' && baseConfig.pavilionArtworkRefs);
  const fastPassages = Boolean(useGlb && glb.alluvial);
  const adaptiveResolution = pavilion || fastPassages;
  const [limitedDpr, setLimitedDpr] = useState(() => pavilionDpr(quality.low));
  useEffect(() => {
    if (!adaptiveResolution) return undefined;
    const resize = () => setLimitedDpr(pavilionDpr(quality.low));
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [adaptiveResolution, quality.low]);
  const config = useMemo(() => {
    if (!useGlb || !glb.cameras.length) return baseConfig;
    if (!glb.pavilion) return { ...baseConfig, cameras: glb.cameras };
    return {
      ...baseConfig,
      cameras: glb.cameras,
      navigation: { ...baseConfig.navigation, start: 'CAM_ARRIVEE', tour: ['CAM_ARRIVEE', 'CAM_GALERIE', 'CAM_SIGNATURE'] },
      artworkRefs: baseConfig.pavilionArtworkRefs ?? baseConfig.artworkRefs,
      rules: baseConfig.pavilionArtworkRefs
        ? { ...baseConfig.rules, signatureArea: 2.45, targetArea: 1.75 }
        : baseConfig.rules,
    };
  }, [useGlb, glb, baseConfig]);
  const layout = useMemo(() => (useGlb ? glbLayout(baseLayout, glb.slots, config) : baseLayout), [useGlb, glb, config, baseLayout]);
  useEffect(() => {
    if (useGlb && layout.left.length) {
      // eslint-disable-next-line no-console
      console.info(`[exposition] ${layout.left.length} œuvre(s) sans emplacement dans le décor (vue 2D en E5)`);
    }
  }, [useGlb, layout]);

  const target = useMemo(() => viewTarget(view, config, layout, useGlb ? glb.collider : null), [view, config, layout, useGlb, glb]);
  const procedural = status.decor === 'procedural';
  // Navigation du décor GLB (obstacles + graphe des points de passage), calculée une fois au chargement.
  const nav = useMemo(() => (useGlb ? buildNavigation({ root: glb.root, nodes: glb.nodes, cameras: config.cameras },
    { eyeHeight: config.navigation.eyeHeight }) : null), [useGlb, glb, config]);
  const controller = useMemo(() => new NavController(), []);
  useEffect(() => { controller.setGraph(nav?.graph ?? null); }, [controller, nav]);
  const viaFor = useCallback((from, to) => transitionVia(from, to, config, layout, nav?.graph.points ?? []), [config, layout, nav]);
  const [blocked, setBlocked] = useState(null);
  const goToProposal = () => {
    const p = blocked?.proposal;
    if (!p) return;
    controller.goTo({ position: p.position, lookAt: blocked.target.lookAt, fov: blocked.target.fov, view: `point:${p.id}` });
    setBlocked(null);
    invalidateRef.current?.();
  };

  const invalidateRef = useRef(null);
  // Regard libre : glisser (souris ou doigt) tourne la tête sur place, même en marche ; jamais un clic d'œuvre.
  const gesture = useRef(createGesture());
  const handlers = {
    onPointerDown: (e) => {
      if (e.isPrimary === false || (e.button !== undefined && e.button !== 0)) return;
      gesture.current = pointerDown(gesture.current, e.clientX, e.clientY, e.timeStamp);
    },
    onPointerMove: (e) => {
      if (!gesture.current.down || e.isPrimary === false) return;
      if (e.pointerType === 'mouse' && !(e.buttons & 1)) {
        handlers.onPointerUp(e);
        return;
      }
      // One CSS pixel at the centre of the perspective view, independent of render resolution.
      const radiansPerPixel = e.pointerType === 'mouse'
        ? 2 * Math.tan(controller.fov * Math.PI / 360) / Math.max(1, e.currentTarget.clientHeight)
        : undefined;
      const r = pointerMove(gesture.current, e.clientX, e.clientY, e.timeStamp, radiansPerPixel);
      gesture.current = r.g;
      // capture du pointeur seulement une fois le regard commencé : un simple clic reste un clic sur la toile
      if (r.started) { controller.dragStart(e.pointerType); e.currentTarget.setPointerCapture?.(e.pointerId); }
      if (r.dyaw || r.dpitch) { controller.dragBy(r.dyaw, r.dpitch); invalidateRef.current?.(); }
    },
    onPointerUp: (e) => {
      if (!gesture.current.down || e.isPrimary === false) return;
      gesture.current = pointerUp(gesture.current, e.timeStamp);
      if (gesture.current.wasDrag) controller.dragEnd();
      invalidateRef.current?.();
    },
  };
  handlers.onPointerCancel = handlers.onPointerUp;
  handlers.onLostPointerCapture = handlers.onPointerUp;
  // Un doigt qui glisse sur la salle 3D sert à regarder : le « glisser pour changer d'œuvre » de la page ne doit pas
  // le recevoir (il reste sur les flèches et les vignettes).
  handlers.onTouchStart = (e) => e.stopPropagation();
  handlers.onTouchEnd = (e) => e.stopPropagation();
  const select = useCallback((i) => { if (clickAllowed(gesture.current)) onSelect?.(i); }, [onSelect]);
  const walkReady = procedural || Boolean(nav);

  const total = layout.placements.length;
  const fov = target?.fov ?? 50;

  return (
    <div className="room room--gl room--engine" data-decor={status.decor} data-decor-error={status.error ?? undefined}
      data-nav={nav ? 'graphe' : (procedural ? 'salle-unique' : 'attente')} style={{ touchAction: 'none' }} {...handlers}>
      <Canvas
        frameloop="demand"
        dpr={adaptiveResolution ? limitedDpr : quality.dpr}
        shadows={baseConfig.sceneKind === 'Glb' ? 'percentage' : false}
        gl={{ antialias: quality.antialias, powerPreference: 'high-performance' }}
        camera={{ fov, near: 0.1, far: 500, position: target?.position ?? [0, 1.65, 0] }}
        onCreated={({ gl }) => applyRendererSettings(gl, baseConfig.exposureEv)}
      >
        <color attach="background" args={[useGlb && glb.pavilion ? '#a4bfda' : palette.sky]} />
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
            lightColor={palette.light} maxTexture={quality.maxTexture} framed={Boolean(useGlb && (glb.pavilion || glb.alluvial))} alluvial={Boolean(useGlb && glb.alluvial)}
            enabled={(p.loadRank ?? p.index) <= loadedCount} onLoaded={onLoaded} onSelect={select} />
        ))}
        <Invalidator ref={invalidateRef} />
        <CameraRig target={target} reduced={reduced} ready={walkReady} controller={controller} tour={tour}
          onArrive={onArrive} onBlocked={setBlocked} viaFor={viaFor} onFrame={onFrame}
          fastPassages={fastPassages} renderDpr={adaptiveResolution ? limitedDpr : null} />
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
      {blocked && (
        <div className="room__message" role="status" style={{ position: 'absolute', left: '50%', bottom: '5.5rem', transform: 'translateX(-50%)',
          background: 'rgba(20, 20, 20, 0.78)', color: '#fff', padding: '0.6rem 1rem', borderRadius: 4, display: 'flex', gap: '0.8rem', alignItems: 'center' }}>
          <span>{t('Pas de passage d’ici vers ce point.')}</span>
          {blocked.proposal && <button type="button" onClick={goToProposal}>{t('Aller au point le plus proche')}</button>}
        </div>
      )}
      {!(useGlb && glb.pavilion) && <div className="room__vignette" aria-hidden="true" />}
    </div>
  );
};

export default ExhibitionEngine;
