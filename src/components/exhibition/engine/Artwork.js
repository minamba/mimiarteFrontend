import { useEffect, useMemo, useState } from 'react';
import { CanvasTexture, LinearMipmapLinearFilter, MeshBasicMaterial, MeshStandardMaterial, Texture } from 'three';
import { toThree } from '../../../lib/content/exhibitionConfig';
import { createArtworkMaterial } from './materials';
import { hangingZ, sizeFor } from './placeArtworks';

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

// Taille finale : pixels du fichier chargé (la référence), mêmes bornes que l'accrochage.
export const fitToFile = (placement, fileW, fileH, rules) => {
  const { width, height } = sizeFor({ area: placement.limits.area, pxW: fileW, pxH: fileH, maxW: placement.limits.maxW, maxH: placement.limits.maxH });
  return { width, height, z: hangingZ(height, rules) };
};

let haloTexture = null;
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

const Artwork = ({ placement, url, rules, lightColor, enabled, maxTexture, onLoaded, onSelect }) => {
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

  const material = useMemo(() => (loaded?.texture ? createArtworkMaterial(loaded.texture) : null), [loaded]);
  const waiting = useMemo(() => new MeshBasicMaterial({ color: '#e9e4da', toneMapped: false }), []);
  const edge = useMemo(() => new MeshStandardMaterial({ color: '#2b2621', roughness: 0.9 }), []);
  const glow = useMemo(() => new MeshBasicMaterial({
    map: halo(), color: lightColor, transparent: true, depthWrite: false, opacity: 0.5,
  }), [lightColor]);
  useEffect(() => () => { material?.dispose(); loaded?.texture?.dispose(); }, [material, loaded]);
  useEffect(() => () => { waiting.dispose(); edge.dispose(); }, [waiting, edge]);
  useEffect(() => () => glow.dispose(), [glow]);

  const [x, , z] = toThree({ ...placement.center, z: 0 });
  const yaw = Math.atan2(placement.facing.x, -placement.facing.y);

  return (
    <group position={[x, size.z, z]} rotation={[0, yaw, 0]} name={`artwork-${placement.index}`}>
      <mesh position={[0, 0, -EDGE_DEPTH + 0.004]} material={glow} renderOrder={-1}>
        <planeGeometry args={[size.width + 1.4, size.height + 1.4]} />
      </mesh>
      <mesh position={[0, 0, -EDGE_DEPTH / 2]} material={edge}>
        <boxGeometry args={[size.width, size.height, EDGE_DEPTH]} />
      </mesh>
      <mesh position={[0, 0, 0.001]} material={material ?? waiting}
        onClick={(e) => { e.stopPropagation(); onSelect?.(placement.index); }}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = ''; }}>
        <planeGeometry args={[size.width, size.height]} />
      </mesh>
    </group>
  );
};

export default Artwork;
