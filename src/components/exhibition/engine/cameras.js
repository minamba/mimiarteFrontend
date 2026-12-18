import { toThree } from '../../../lib/content/exhibitionConfig';

// Points de vue du moteur, lus dans cameras / navigation de la configuration (aucun identifiant écrit ici) :
//  - 'intro'    → caméra de départ (navigation.start) ;
//  - 'overview' → 2e étape de la visite guidée (sinon le départ) ;
//  - n          → caméra de l'emplacement de l'œuvre n (celle qui regarde ce mur), ou calculée devant l'œuvre.

const horizontal = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const asTarget = (cam, fallbackFov, computed = false) => ({
  computed,   // point de vue calculé (pas une caméra nommée) : seul lui peut être recalé par les collisions
  position: toThree(cam.position),
  lookAt: toThree(cam.lookAt),
  fov: cam.fov ?? fallbackFov,
  duration: cam.duration ?? 1.8,
  fade: Boolean(cam.fade),
});

const usable = (c) => c && c.position && c.lookAt;

export const cameraForView = (view, config, layout) => {
  const cams = config.cameras.filter(usable);
  const byId = (id) => cams.find((c) => c.id === id);
  const start = byId(config.navigation.start) ?? cams[0] ?? null;
  const fallbackFov = start?.fov ?? 50;

  if (typeof view === 'number') {
    const p = layout.placements.find((x) => x.index === view);
    if (!p) return start ? asTarget(start, fallbackFov) : null;
    // Caméra du JSON qui regarde cet emplacement (à 1,5 m près : deux œuvres par travée restent sur la même caméra).
    const near = cams
      .map((c) => ({ c, d: horizontal(c.lookAt, p.center) }))
      .filter((x) => x.d <= 1.5)
      .sort((a, b) => a.d - b.d)[0]?.c;
    if (near) {
      const dx = p.center.x - near.lookAt.x;
      const dy = p.center.y - near.lookAt.y;
      const position = { x: near.position.x + dx, y: near.position.y + dy, z: near.position.z };
      return asTarget({ ...near, position, lookAt: { ...p.center } }, fallbackFov);
    }
    // Aucune caméra prévue : recul proportionné à l'œuvre, à hauteur des yeux, dans l'axe du mur.
    const distance = Math.max(3.5, 1.7 * Math.max(p.width, p.height));
    const position = { x: p.center.x + p.facing.x * distance, y: p.center.y + p.facing.y * distance, z: config.navigation.eyeHeight - 0.03 };
    return asTarget({ position, lookAt: { ...p.center }, fov: 45 }, fallbackFov, true);
  }

  if (view === 'overview') {
    const id = config.navigation.tour.find((t) => t !== start?.id);
    const cam = byId(id) ?? start;
    return cam ? asTarget(cam, fallbackFov) : null;
  }
  return start ? asTarget(start, fallbackFov) : null;
};

// Courbe des glissements (easeInOutCubic, comme les transitions du JSON).
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
