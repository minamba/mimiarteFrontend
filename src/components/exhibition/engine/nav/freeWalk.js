import { CAPSULE, pointClearance, segmentClearance } from './solids';
import { gridClearanceAt } from './navGrid';

// Marche libre au clavier (fonctions PURES). Touches lues par leur PLACE sur le clavier (KeyboardEvent.code) :
// la même rangée donne ZQSD sur un clavier AZERTY et WASD sur un QWERTY, sans réglage ni détection.
//   haut / bas, Z S (W S) : avancer, reculer ; Q D (A D) : pas de côté ; gauche / droite : tourner la tête ; Maj : vite.
export const WALK_KEYS = Object.freeze({
  ArrowUp: 'forward', KeyW: 'forward', ArrowDown: 'back', KeyS: 'back',
  KeyA: 'left', KeyD: 'right', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight',
  ShiftLeft: 'run', ShiftRight: 'run',
});

export const FREE = Object.freeze({
  speed: 2.3, runFactor: 1.8,   // m/s
  turn: (95 * Math.PI) / 180,   // rad/s
  response: 9,                  // montée et arrêt progressifs (1/s)
  slide: [0, 15, -15, 30, -30, 45, -45, 60, -60, 75, -75].map((d) => (d * Math.PI) / 180),
});

/** Touches enfoncées (ensemble de codes) → intention { forward, side, turn, run }, chacune entre -1 et 1. */
export const walkInput = (codes) => {
  const on = new Set([...codes].map((c) => WALK_KEYS[c]).filter(Boolean));
  const axis = (plus, minus) => (on.has(plus) ? 1 : 0) - (on.has(minus) ? 1 : 0);
  return { forward: axis('forward', 'back'), side: axis('right', 'left'), turn: axis('turnLeft', 'turnRight'), run: on.has('run') };
};

export const isWalking = (input) => Boolean(input && (input.forward || input.side || input.turn));

/**
 * Un pas [dx, dz] depuis [x, z], sans traverser un solide ni sortir du sol : contre un mur, le visiteur glisse le long.
 * @param zone (x, z) → boolean : limite propre au décor (facultative)
 */
export const slideStep = (graph, from, step, zone = null, radius = CAPSULE.radius) => {
  const length = Math.hypot(step[0], step[1]);
  if (length < 1e-7) return from;
  const here = pointClearance(graph.index, from, 1).distance;
  const allowed = (to) => {
    if (zone && !zone(to[0], to[1]) && zone(from[0], from[1])) return false;
    const d = segmentClearance(graph.index, from, to, radius + 0.01).distance;
    if (d >= radius) return !graph.grid || inGrid(graph.grid, to);
    // déjà trop près (point de vue collé à un banc) : on peut seulement s'en éloigner
    return here < radius && pointClearance(graph.index, to, 1).distance > here;
  };
  for (const a of FREE.slide) {
    const c = Math.cos(a); const s = Math.sin(a);
    const to = [from[0] + (step[0] * c - step[1] * s) * c, from[1] + (step[0] * s + step[1] * c) * c];
    if (allowed(to)) return to;
  }
  return from;
};

// Sur le sol de marche : la case ou une voisine est libre (les cases près des murs sont notées occupées).
const inGrid = (grid, [x, z]) => {
  for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) {
    if (gridClearanceAt(grid, x + i * grid.cell, z + j * grid.cell) >= 0) return true;
  }
  return false;
};
