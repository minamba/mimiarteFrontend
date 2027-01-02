import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';

// Flèche « cliquable » sur l'œuvre regardée. La flèche est du HTML posé sur la salle (son animation CSS ne redemande
// aucune image 3D) ; ici on choisit l'œuvre et on place la flèche à l'angle haut droit de son cadre.
const MAX_DISTANCE = 5.5;       // m : au-delà, le visiteur regarde la salle, pas une œuvre
const MIN_AIM = Math.cos((24 * Math.PI) / 180);
const MIN_FACING = 0.4;         // vue trop de biais : pas de flèche
const SETTLE = 250;             // ms devant la même œuvre avant d'apparaître
const RIM = 0.03;               // m : gap et largeur du cadre

/** Œuvre la plus au centre du regard parmi [{ index, center, normal }], ou null. Vecteurs { x, y, z }. */
export const lookedAt = (items, eye, forward) => {
  let best = null;
  let bestAim = MIN_AIM;
  items.forEach((item) => {
    const d = [item.center.x - eye.x, item.center.y - eye.y, item.center.z - eye.z];
    const distance = Math.hypot(...d);
    if (distance < 0.01 || distance > MAX_DISTANCE) return;
    const aim = (d[0] * forward.x + d[1] * forward.y + d[2] * forward.z) / distance;
    const facing = -(d[0] * item.normal.x + d[1] * item.normal.y + d[2] * item.normal.z) / distance;
    if (facing > MIN_FACING && aim > bestAim) { best = item; bestAim = aim; }
  });
  return best;
};

const LookedAtHint = ({ element, enabled, onChange }) => {
  const shown = useRef(null);
  const timer = useRef(0);
  const set = (index) => {
    if (shown.current === index) return;
    shown.current = index;
    clearTimeout(timer.current);
    onChange(null);
    if (index !== null) timer.current = setTimeout(() => onChange(index), SETTLE);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => { if (!enabled) set(null); });

  useFrame(({ camera, scene, size }) => {
    if (!enabled) return;
    camera.updateMatrixWorld();
    const items = scene.children.filter((o) => o.userData.artwork).map((o) => ({
      object: o, index: o.userData.artwork.index, center: o.position,
      normal: { x: Math.sin(o.rotation.y), y: 0, z: Math.cos(o.rotation.y) },
    }));
    const best = lookedAt(items, camera.position, camera.getWorldDirection(new Vector3()));
    if (!best) { set(null); return; }
    const { width, height } = best.object.userData.artwork;
    const project = (x, y) => {
      const p = best.object.localToWorld(new Vector3(x, y, 0)).project(camera);
      return [(p.x + 1) * size.width / 2, (1 - p.y) * size.height / 2];
    };
    const x = width / 2 + RIM;
    const y = height / 2 + RIM;
    const [px, py] = project(x, y);
    const [qx, qy] = project(x, -y);
    const sidePx = Math.hypot(px - qx, py - qy) * Math.min(1, width / height);
    const em = Math.min(30, Math.max(7, sidePx / 17));
    // Coin du cadre hors de l'écran (œuvre vue de tout près) : la flèche ne pointerait vers rien.
    if (px > size.width - 2 * em || py < 3.5 * em || px < 0 || py > size.height) { set(null); return; }
    if (element.current) {
      element.current.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
      element.current.style.fontSize = `${em.toFixed(1)}px`;
    }
    set(best.index);
  });
  return null;
};

export default LookedAtHint;
