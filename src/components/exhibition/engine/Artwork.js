import { useEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { CanvasTexture, LinearMipmapLinearFilter, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, Texture } from 'three';
import { toThree } from '../../../lib/content/exhibitionConfig';
import { createArtworkMaterial } from './materials';
import { hangingZ, sizeFor } from './placeArtworks';
import { fitFrameToCanvas, hiddenFrames, reportHiddenFrames } from './scene/glbPrepare';

// Une toile : image du catalogue sur un plan exactement à ses proportions (largeur × px H / px L du fichier réel),
// matériau non éclairé, toneMapped = false, sRGB. Aucun passe-partout, aucun recadrage : la texture couvre tout
// le plan (UV 0-1). Derrière : le chant de la toile tendue (3,5 cm) et un halo doux teinté par la lumière réglée.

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

const Artwork = ({ placement, url, rules, lightColor, enabled, maxTexture, framed, alluvial, onLoaded, onSelect }) => {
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

  const material = useMemo(() => (loaded?.texture ? createArtworkMaterial(loaded.texture) : null), [loaded]);
  const waiting = useMemo(() => new MeshBasicMaterial({ color: '#e9e4da', toneMapped: false }), []);
  const edge = useMemo(() => new MeshStandardMaterial({ color: '#2b2621', roughness: 0.9 }), []);
  const glow = useMemo(() => new MeshBasicMaterial({
    map: framed ? contact() : halo(),
    color: framed ? '#332a22' : lightColor,
    transparent: true,
    depthWrite: false,
    opacity: framed ? 0.74 : 0.5,
  }), [framed, lightColor]);
  useEffect(() => () => { material?.dispose(); loaded?.texture?.dispose(); }, [material, loaded]);
  useEffect(() => () => { waiting.dispose(); edge.dispose(); }, [waiting, edge]);
  useEffect(() => () => glow.dispose(), [glow]);

  const [x, , z] = toThree({ ...placement.center, z: 0 });
  const yaw = Math.atan2(placement.facing.x, -placement.facing.y);
  const clearance = framed ? 0.045 : 0;
  const depth = framed ? 0.052 : EDGE_DEPTH;
  const title = placement.artwork?.title;
  const plaque = useMemo(() => {
    if (!framed || typeof title !== 'string' || !title.trim()) return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    if (alluvial) {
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
    }
    ctx.fillStyle = '#e9e3d6';
    ctx.fillRect(0, 0, 512, 192);
    ctx.fillStyle = '#463e33';
    ctx.font = '22px sans-serif';
    ctx.fillText('MIMIARTE', 26, 53);
    ctx.font = 'italic 38px Georgia';
    ctx.fillText(title, 26, 128, 460);
    return new CanvasTexture(canvas);
  }, [framed, title, alluvial]);
  useEffect(() => () => plaque?.dispose(), [plaque]);

  return (
    <group position={[x + Math.sin(yaw) * clearance, size.z, z + Math.cos(yaw) * clearance]}
      rotation={[0, yaw, 0]} name={`artwork-${placement.index}`}>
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
      {plaque && !alluvial && <mesh position={[size.width / 2 + 0.18, -size.height * 0.33, -0.058]}>
        <planeGeometry args={[0.21, 0.079]} />
        <meshStandardMaterial map={plaque} roughness={0.88} />
      </mesh>}
      <mesh position={framed ? [0.015, -0.024, -0.06] : [0, 0, -EDGE_DEPTH + 0.004]} material={glow} renderOrder={-1}>
        <planeGeometry args={[size.width + (framed ? 0.19 : 1.4), size.height + (framed ? 0.19 : 1.4)]} />
      </mesh>
      <mesh position={[0, 0, -depth / 2]} material={edge} castShadow={framed}>
        <boxGeometry args={[size.width + (framed ? 0.035 : 0), size.height + (framed ? 0.035 : 0), depth]} />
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
