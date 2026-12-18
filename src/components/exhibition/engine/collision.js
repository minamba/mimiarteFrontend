import { Raycaster, Vector3 } from 'three';

// Collisions d'un décor GLB (fonctions sans React ; rayons courts, calculés au changement de point de vue,
// jamais à chaque image). Repère three : Y vers le haut, mètres.
//  - sol : NAV_FLOOR (à défaut FLOOR_*) ; yeux à eyeHeight au-dessus du sol trouvé par un rayon vers le bas ;
//    hors du sol = pas refusé ;
//  - murs : COL_* (à défaut WALL_*) ; un déplacement s'arrête à `margin` du premier mur rencontré.

const DOWN = new Vector3(0, -1, 0);
const FLOOR_PROBE = 50;   // hauteur de départ du rayon vers le bas (m)

export const buildCollider = (root) => {
  const floors = []; const fallbackFloors = []; const walls = []; const fallbackWalls = [];
  if (root) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name === 'NAV_FLOOR') floors.push(o);
      else if (/^FLOOR_/.test(o.name)) fallbackFloors.push(o);
      else if (/^COL_/.test(o.name)) walls.push(o);
      else if (/^WALL_/.test(o.name)) fallbackWalls.push(o);
    });
  }
  return { floors: floors.length ? floors : fallbackFloors, walls: walls.length ? walls : fallbackWalls };
};

export const floorAt = (collider, x, z) => {
  if (!collider?.floors.length) return null;
  const ray = new Raycaster(new Vector3(x, FLOOR_PROBE, z), DOWN, 0, FLOOR_PROBE * 2);
  const hit = ray.intersectObjects(collider.floors, false)[0];
  return hit ? hit.point.y : null;
};

export const eyeAt = (collider, x, z, eyeHeight) => {
  const y = floorAt(collider, x, z);
  return y === null ? null : y + eyeHeight;
};

/**
 * Pas de `from` vers `to` (tableaux [x, y, z]) : arrêté à `margin` du premier mur, hauteur des yeux suivant le sol.
 * @returns {{ position:number[], blocked:boolean, refused:boolean }}
 */
export const stepTo = (collider, from, to, { margin = 0.45, eyeHeight = 1.65 } = {}) => {
  const start = new Vector3(...from);
  const delta = new Vector3(to[0] - from[0], 0, to[2] - from[2]);
  const length = delta.length();
  let travel = length;
  let blocked = false;
  if (length > 1e-6 && collider?.walls.length) {
    const ray = new Raycaster(start, delta.clone().normalize(), 0, length + margin);
    const hit = ray.intersectObjects(collider.walls, false)[0];
    if (hit) { travel = Math.max(0, Math.min(length, hit.distance - margin)); blocked = travel < length; }
  }
  const end = start.clone().add(delta.setLength(travel));
  const eye = eyeAt(collider, end.x, end.z, eyeHeight);
  if (eye === null) return { position: [...from], blocked, refused: true };
  return { position: [end.x, eye, end.z], blocked, refused: false };
};

// Point de vue calculé (repère three) : la caméra recule depuis la toile vers sa position prévue, sans traverser
// de mur ; hauteur des yeux au-dessus du sol. Une caméra nommée du GLB ou du JSON n'est pas déplacée.
export const settleView = (collider, target, { margin, eyeHeight }) => {
  if (!collider || !target) return target;
  const from = [target.lookAt[0], target.position[1], target.lookAt[2]];
  const step = stepTo(collider, from, target.position, { margin, eyeHeight });
  if (step.refused) return target;
  return { ...target, position: step.position };
};
