// Regard libre par glissement (souris : bouton maintenu ; tactile : un doigt), sans verrouillage du pointeur.
// Fonctions PURES. Un glissement n'ouvre jamais les infos d'une œuvre : au-delà de 6 px de déplacement ou de 200 ms
// d'appui, le geste est un regard, pas un clic.

export const GESTURE = Object.freeze({ thresholdPx: 6, thresholdMs: 200, radPerPx: (0.25 * Math.PI) / 180 });

export const createGesture = () => ({ down: false, x: 0, y: 0, t: 0, lastX: 0, lastY: 0, moved: 0, drag: false, wasDrag: false });

export const pointerDown = (g, x, y, t) => ({ ...createGesture(), down: true, x, y, t, lastX: x, lastY: y });

/**
 * @returns {{ g, dyaw:number, dpitch:number, started:boolean }} variation de regard (radians) à appliquer
 *   (convention « on attrape la salle » : glisser vers la droite tourne la tête vers la gauche).
 */
export const pointerMove = (g, x, y, t, k = GESTURE.radPerPx) => {
  if (!g.down) return { g, dyaw: 0, dpitch: 0, started: false };
  const moved = Math.max(g.moved, Math.hypot(x - g.x, y - g.y));
  const drag = g.drag || moved > GESTURE.thresholdPx || (t - g.t > GESTURE.thresholdMs && moved > 0);
  const started = drag && !g.drag;
  const dx = drag ? x - (started ? g.x : g.lastX) : 0;
  const dy = drag ? y - (started ? g.y : g.lastY) : 0;
  return { g: { ...g, moved, drag, lastX: x, lastY: y }, dyaw: dx * k, dpitch: dy * k, started };
};

export const pointerUp = (g, t) => ({ ...g, down: false, wasDrag: g.drag || t - g.t > GESTURE.thresholdMs || g.moved > GESTURE.thresholdPx });

// Le clic qui suit (sur une œuvre) n'est accepté que si le geste n'était pas un regard.
export const clickAllowed = (g) => !g.wasDrag && !g.drag;
