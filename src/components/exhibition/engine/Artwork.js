import { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { CanvasTexture, LinearMipmapLinearFilter, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, Texture, Vector3 } from 'three';
import { toThree } from '../../../lib/content/exhibitionConfig';
import { createPlaqueTexture, plaqueWidth, PLAQUE_RATIO } from './brassPlaque';
import { createArtworkMaterial } from './materials';
import { hangingZ, sizeFor } from './placeArtworks';
import { createBrassMaterial, createFrameMaterial, createLitArtworkMaterial, LIGHT_MARGIN } from './litMaterials';
import { lightLamp } from './pictureLamps';
import { createWallLight } from './wallLight';
import { createFrameGeometry } from './woodFrame';
import { fitFrameToCanvas, hiddenFrames, reportHiddenFrames } from './scene/glbPrepare';

// Une toile : image du catalogue sur un plan exactement à ses proportions (largeur × px H / px L du fichier réel),
// matériau non éclairé, toneMapped = false, sRGB. Aucun passe-partout, aucun recadrage : la texture couvre tout
// le plan (UV 0-1). Salle réaliste : la même image, éclairée par la lumière calculée sur son mur (litMaterials.js).
// Derrière : le chant de la toile tendue (3,5 cm) et un halo doux teinté par la lumière réglée.

const EDGE_DEPTH = 0.035;

// Chargement d'une image du site, réduite si elle dépasse maxSize (mémoire maîtrisée, surtout sur mobile).
export const loadArtworkTexture = (url, maxSize) => new Promise((resolve, reject) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  img.onload = () => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const scale = Math.min(1, maxSize / Math.max(w, h));
    let texture;
    if (scale < 1) {
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      texture = new CanvasTexture(canvas);
    } else {
      texture = new Texture(img);
    }
    texture.minFilter = LinearMipmapLinearFilter;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    // Pixels du FICHIER RÉEL (avant réduction) : ce sont eux qui donnent la proportion.
    resolve({ texture, width: w, height: h });
  };
  img.onerror = () => reject(new Error(`image indisponible : ${url}`));
  img.src = url;
});

// Taille finale : pixels du fichier chargé (la référence), mêmes bornes et même format exposé que l'accrochage.
export const fitToFile = (placement, fileW, fileH, rules) => {
  const { area, maxW, maxH, format = null } = placement.limits;
  const { width, height } = sizeFor({ area, pxW: fileW, pxH: fileH, maxW, maxH, format });
  return { width, height, z: hangingZ(height, rules) };
};

// Cadres FRAME_* d'un décor GLB : règle des 3 % appliquée à chacun dès que la taille réelle de la toile est connue ;
// image en échec (toile = null) → masqués, « image non chargée ». Cadres masqués comptés sur le nœud racine du décor
// et signalés (console à chaque nouvelle raison + data-frames-hidden sur la salle).
export const applyGlbFrame = (node, toile, statusElement) => {
  const decisions = fitFrameToCanvas(node, toile);
  if (!decisions) return null;
  const hidden = hiddenFrames(node);
  decisions.forEach((d) => {
    if (d.keep) hidden.delete(d.frame);
    else {
      if (hidden.get(d.frame) !== d.reason) console.info(`[exposition] cadre ${d.frame} masqué : ${d.reason}`);   // eslint-disable-line no-console
      hidden.set(d.frame, d.reason);
    }
  });
  reportHiddenFrames(node, statusElement);
  return decisions;
};

let haloTexture = null;
let contactTexture = null;
const contact = () => {
  if (contactTexture || typeof document === 'undefined') return contactTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 7;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(7, 7, 114, 114);
  contactTexture = new CanvasTexture(c);
  return contactTexture;
};

// Ombre douce d'un cadre éclairé par un spot au plafond : serrée en haut, plus longue et diffuse en bas.
let softTexture = null;
const softShadow = () => {
  if (softTexture || typeof document === 'undefined') return softTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const inset = 92;
  [[46, 20, 0.34], [20, 9, 0.38], [7, 3, 0.5]].forEach(([blur, drop, alpha]) => {
    ctx.shadowColor = `rgba(0,0,0,${alpha})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2000 + drop;
    ctx.fillStyle = '#000';
    ctx.fillRect(inset, inset - 2000, 512 - 2 * inset, 512 - 2 * inset);
  });
  softTexture = new CanvasTexture(c);
  return softTexture;
};

const halo = () => {
  if (haloTexture || typeof document === 'undefined') return haloTexture;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const grd = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grd;
  ctx.fillRect(0, 0, 128, 128);
  haloTexture = new CanvasTexture(c);
  return haloTexture;
};

const Artwork = ({ placement, url, rules, lightColor, enabled, maxTexture, framed, alluvial, realistic, decorRoot = null, exposureEv = 0, low = false, collection = null, onLoaded, onSelect }) => {
  const [loaded, setLoaded] = useState(null);   // { texture, width, height }

  useEffect(() => {
    if (!enabled || !url) return undefined;
    let alive = true;
    loadArtworkTexture(url, maxTexture)
      .then((t) => { if (alive) setLoaded(t); else t.texture.dispose(); })
      .catch(() => { if (alive) setLoaded({ texture: null }); })
      .finally(() => { if (alive) onLoaded?.(placement.index); });
    return () => { alive = false; };
  }, [enabled, url, maxTexture]);   // eslint-disable-line react-hooks/exhaustive-deps

  const fitted = loaded?.texture && loaded.width && loaded.height
    ? fitToFile(placement, loaded.width, loaded.height, rules)
    : { width: placement.width, height: placement.height, z: placement.center.z };
  // Emplacement d'un décor GLB : hauteur du centre = celle de l'emplacement (fixedZ), pas la ligne d'accrochage.
  const size = placement.fixedZ ? { ...fitted, z: placement.center.z } : fitted;

  const { gl, invalidate } = useThree();
  useEffect(() => {
    if (!placement.node) return;
    const status = gl?.domElement?.closest?.('[data-decor]') ?? gl?.domElement ?? null;
    // avant le chargement : cadres masqués par prepareGlbScene (orphelins compris), seulement comptés ici
    if (!loaded) { reportHiddenFrames(placement.node, status); return; }
    applyGlbFrame(placement.node, loaded.texture ? { w: size.width, h: size.height } : null, status);
    invalidate?.();
  }, [placement.node, loaded, size.width, size.height]);   // eslint-disable-line react-hooks/exhaustive-deps

  const [x, , z] = toThree({ ...placement.center, z: 0 });
  const yaw = Math.atan2(placement.facing.x, -placement.facing.y);
  const clearance = framed ? 0.045 : 0;
  const ready = Boolean(loaded);
  const place = [x + Math.sin(yaw) * clearance, size.z, z + Math.cos(yaw) * clearance];
  const light = useMemo(() => (realistic && decorRoot && ready ? createWallLight(decorRoot, {
    center: new Vector3(...place),
    right: new Vector3(Math.cos(yaw), 0, -Math.sin(yaw)),
    normal: new Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
    width: size.width + LIGHT_MARGIN,
    height: size.height + LIGHT_MARGIN,
  }, decorRoot.userData.lampShare ?? 0) : null), [realistic, decorRoot, ready, yaw, size.width, size.height, ...place]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => light?.texture.dispose(), [light]);
  useEffect(() => {
    if (!light?.power) return undefined;
    const axis = new Vector3(0, 1, 0);
    const center = new Vector3(...place);
    const off = lightLamp(decorRoot.userData.lamps, placement.index, {
      center, normal: new Vector3(0, 0, 1).applyAxisAngle(axis, yaw), place: light.lamp.clone().applyAxisAngle(axis, yaw).add(center), power: light.power,
    });
    invalidate?.();
    return off;
  }, [light]);   // eslint-disable-line react-hooks/exhaustive-deps
  const lit = light && { light, width: size.width, height: size.height, exposureEv, low };

  const material = useMemo(() => {
    if (!loaded?.texture) return null;
    return lit ? createLitArtworkMaterial(loaded.texture, lit) : createArtworkMaterial(loaded.texture);
  }, [loaded, light]);   // eslint-disable-line react-hooks/exhaustive-deps
  const waiting = useMemo(() => new MeshBasicMaterial({ color: '#e9e4da', toneMapped: false }), []);
  const edge = useMemo(() => new MeshStandardMaterial({ color: realistic ? '#0d0b09' : '#2b2621', roughness: 0.9 }), [realistic]);
  const wood = useMemo(() => (lit ? { material: createFrameMaterial(lit), geometry: createFrameGeometry(size.width, size.height) } : null), [light]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { wood?.material.dispose(); wood?.geometry.dispose(); }, [wood]);
  const glow = useMemo(() => new MeshBasicMaterial({
    map: realistic ? softShadow() : (framed ? contact() : halo()),
    color: realistic ? '#1d130b' : (framed ? '#332a22' : lightColor),
    transparent: true,
    depthWrite: false,
    opacity: realistic ? 0.8 : (framed ? 0.74 : 0.5),
  }), [framed, realistic, lightColor]);
  useEffect(() => () => material?.dispose(), [material]);
  useEffect(() => () => loaded?.texture?.dispose(), [loaded]);
  useEffect(() => () => { waiting.dispose(); edge.dispose(); }, [waiting, edge]);
  useEffect(() => () => glow.dispose(), [glow]);

  const depth = framed ? 0.052 : EDGE_DEPTH;
  const title = placement.artwork?.title;
  const plaque = useMemo(() => {
    if (!framed || typeof title !== 'string' || !title.trim()) return null;
    if (!alluvial) return createPlaqueTexture(title.trim(), collection);
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const brass = ctx.createLinearGradient(0, 0, 512, 130);
    brass.addColorStop(0, '#b08a54');
    brass.addColorStop(0.42, '#edd39e');
    brass.addColorStop(1, '#bb955f');
    ctx.fillStyle = brass;
    ctx.fillRect(0, 0, 512, 192);
    for (let row = 2; row < 187; row += 1) {
      const grain = Math.sin(row * 78.233) * 43758.5453;
      ctx.fillStyle = grain - Math.floor(grain) > .5 ? 'rgba(255,244,208,.065)' : 'rgba(87,61,24,.055)';
      ctx.fillRect(2, row, 508, 1);
    }
    ctx.fillStyle = '#fff0c7';
    ctx.fillRect(1, 1, 510, 3);
    ctx.fillStyle = '#785c3c';
    ctx.fillRect(0, 187, 512, 5);
    ctx.fillStyle = '#342317';
    ctx.textAlign = 'center';
    ctx.font = 'italic 54px Georgia';
    ctx.fillText(title, 256, 91, 472);
    ctx.font = '22px Georgia';
    ctx.fillText('S T U D I O   M I M I A R T E', 256, 144);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }, [framed, title, collection, alluvial]);
  useEffect(() => () => plaque?.dispose(), [plaque]);
  const plateW = plaqueWidth(size.width, size.height);
  const plateH = plateW / PLAQUE_RATIO;
  const plateY = -size.height / 2 - 0.1 - plateH / 2;
  const brass = useMemo(() => (lit && plaque ? createBrassMaterial(plaque, { ...lit, offset: new Vector3(0, plateY, 0) }) : null), [light, plaque]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => brass?.dispose(), [brass]);

  return (
    <group position={place}
      rotation={[0, yaw, 0]} name={`artwork-${placement.index}`}
      userData={{ artwork: { index: placement.index, width: size.width, height: size.height } }}>
      {alluvial && <mesh position={[0, 0, 0.0005]}>
        <planeGeometry args={[size.width, size.height]} />
        <meshBasicMaterial color="#ede6d7" toneMapped={false} />
      </mesh>}
      {plaque && alluvial && <mesh position={[0.002, -size.height / 2 - 0.123, -0.024]}>
        <boxGeometry args={[0.302, 0.103, 0.006]} />
        <meshBasicMaterial color="#84663d" toneMapped={false} />
      </mesh>}
      {plaque && alluvial && <mesh position={[0, -size.height / 2 - 0.12, -0.02]}>
        <planeGeometry args={[0.30, 0.102]} />
        <meshBasicMaterial map={plaque} toneMapped={false} />
      </mesh>}
      {plaque && !alluvial && <group position={[0, plateY, -0.054]}>
        <mesh position={[0.002, -0.004, -0.006]} renderOrder={-1}>
          <planeGeometry args={[plateW + 0.05, plateH + 0.05]} />
          <meshBasicMaterial map={contact()} color="#1d130b" transparent depthWrite={false} opacity={0.6} />
        </mesh>
        <mesh>
          <boxGeometry args={[plateW, plateH, 0.008]} />
          <meshBasicMaterial color="#6d4c20" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, 0.005]}>
          <planeGeometry args={[plateW, plateH]} />
          {brass ? <primitive object={brass} attach="material" /> : <meshBasicMaterial map={plaque} toneMapped={false} />}
        </mesh>
      </group>}
      <mesh position={framed ? [0.015, -0.024, -0.06] : [0, 0, -EDGE_DEPTH + 0.004]} material={glow} renderOrder={-1}>
        <planeGeometry args={realistic
          // le rectangle opaque de la texture (328 px sur 512) tombe sur le cadre
          ? [(size.width + 0.05) * 512 / 328, (size.height + 0.05) * 512 / 328]
          : [size.width + (framed ? 0.19 : 1.4), size.height + (framed ? 0.19 : 1.4)]} />
      </mesh>
      {wood && <mesh material={wood.material} geometry={wood.geometry} />}
      <mesh position={[0, 0, -depth / 2]} material={edge} castShadow={framed}>
        <boxGeometry args={[size.width + (realistic ? 0.016 : (framed ? 0.035 : 0)), size.height + (realistic ? 0.016 : (framed ? 0.035 : 0)), realistic ? depth - 0.022 : depth]} />
      </mesh>
      <mesh position={[0, 0, alluvial ? 0.003 : 0.001]} scale={alluvial ? 0.94 : 1} material={material ?? waiting}
        onClick={(e) => { e.stopPropagation(); onSelect?.(placement.index); }}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = ''; }}>
        <planeGeometry args={[size.width, size.height]} />
      </mesh>
    </group>
  );
};

export default Artwork;
