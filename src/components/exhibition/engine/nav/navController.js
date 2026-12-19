import { findRoute, nearestReachable, smoothRoute, densify } from './navGraph';
import { planMotion, sampleMotion, pointAt, WALK } from './motion';

// Contrôleur UNIQUE de la caméra (classe pure, sans React ni three : testable image par image).
// Une seule animation à la fois : un nouveau trajet remplace l'ancien, depuis la position et la vitesse COURANTES.
// Regard : lacet et tangage (pas de roulis), amortis (1 − e^(−λ·dt)) et bornés à 60°/s, ce qui le rend
// indépendant de la fréquence d'images. Pendant la marche, il vise 1,75 m devant sur le chemin, puis se tourne vers
// l'œuvre sur les 3 derniers mètres. Le regard libre (glisser) s'ajoute par-dessus sans toucher au trajet.

const DEG = Math.PI / 180;
export const LOOK = Object.freeze({
  maxRate: 60 * DEG,        // vitesse angulaire maximale de la caméra (rad/s)
  lambda: 4,                // amortissement du regard de marche
  dragLambda: 12,           // amortissement du regard libre
  ahead: 1.75,              // point visé devant sur le chemin (m)
  turnZone: 3,              // derniers mètres : le regard passe à l'œuvre
  pitchMax: 25 * DEG,       // tangage borné (regard libre)
  recenterAfter: 4,         // secondes sans geste avant le retour vers l'œuvre
  arriveTolerance: 0.5 * DEG,
});

const wrap = (a) => { let x = a % (2 * Math.PI); if (x > Math.PI) x -= 2 * Math.PI; if (x < -Math.PI) x += 2 * Math.PI; return x; };

export const anglesOf = (from, to) => {
  const dx = to[0] - from[0]; const dy = to[1] - from[1]; const dz = to[2] - from[2];
  const h = Math.hypot(dx, dz);
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, h) };
};

export const directionOf = (yaw, pitch) => [-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];

const blend = (a, b, w) => ({ yaw: a.yaw + wrap(b.yaw - a.yaw) * w, pitch: a.pitch + (b.pitch - a.pitch) * w });

export class NavController {
  /**
   * @param graph graphe des points de passage (navGraph.buildGraph) ou null (décor sans géométrie connue :
   *   ligne droite, comme avant, pour la salle procédurale qui n'a qu'une pièce)
   */
  constructor({ graph = null, look = LOOK, walk = WALK } = {}) {
    this.graph = graph;
    this.look = look;
    this.walk = walk;
    this.position = null;
    this.yaw = 0; this.pitch = 0; this.fov = 50;
    this.offset = { yaw: 0, pitch: 0 }; this.offsetGoal = { yaw: 0, pitch: 0 };
    this.sinceGesture = Infinity; this.dragging = false;
    this.target = null; this.motion = null; this.time = 0; this.speed = 0;
    this.state = 'vide';     // vide | arret | marche | bloque
    this.arrivedView = undefined;
    this.pendingArrival = null;
    this.routes = 0;         // nombre de trajets calculés (contrôle : un glissement n'en crée aucun)
  }

  setGraph(graph) { this.graph = graph; }

  /** Saut direct (premier affichage, mouvement réduit). */
  jump(target) {
    if (target.view === undefined) throw new Error('NavController : cible sans vue');
    this.target = target;
    this.position = target.position.slice();
    const a = anglesOf(target.position, target.lookAt);
    this.yaw = a.yaw; this.pitch = a.pitch; this.fov = target.fov ?? this.fov;
    this.motion = null; this.speed = 0; this.state = 'arret';
    this.pendingArrival = target.view;
    return { status: 'saut' };
  }

  /**
   * Nouvelle destination. target = { position, lookAt, fov, view }, options { via:[positions], tour:boolean }.
   * @returns {{ status:'marche'|'deja'|'bloque'|'saut', proposal? }}
   */
  goTo(target, { via = [], tour = false } = {}) {
    if (target.view === undefined) throw new Error('NavController : cible sans vue');
    if (!this.position) return this.jump(target);
    const same = this.target && this.target.view === target.view && this.state !== 'bloque';
    if (same && this.state === 'arret') return { status: 'deja' };
    if (same && this.state === 'marche') return { status: 'marche' };
    const from = this.position.slice();
    let route = this.graph ? findRoute(this.graph, from, target.position, { via }) : { points: [from, target.position] };
    if (!route && this.state === 'marche' && this.motion) route = this.rerouteAlongPath(target, via);
    if (!route) {
      // Aucun chemin : le visiteur reste sur place (jamais de téléportation ni de ligne droite).
      this.state = this.motion ? this.state : 'bloque';
      return { status: 'bloque', proposal: this.graph ? nearestReachable(this.graph, from, target.position) : null };
    }
    const smooth = route.prefix ? this.joinPrefix(route) : this.graph ? smoothRoute(route.points, this.graph.index, { radius: this.graph.radius }) : { points: densify(route.points), nodes: [0], smoothed: false };
    this.routes += 1;
    this.target = target;
    this.route = { ...route, smoothed: smooth.smoothed, points: smooth.points };
    this.motionNodes = smooth.nodes ?? [];
    this.motion = planMotion(smooth.points, {
      speed: tour ? this.walk.tourSpeed : this.walk.speed, accel: this.walk.accel, lateral: this.walk.lateral, startSpeed: this.speed,
    });
    this.fromFov = this.fov;
    this.time = 0;
    this.state = 'marche';
    this.arrivedView = undefined;
    this.pendingArrival = null;
    return { status: 'marche' };
  }

  // En marche, sans raccord direct depuis la position courante (point du chemin lissé qui ne voit aucun nœud) :
  // on continue sur le chemin en cours jusqu'à son prochain point de passage, puis on repart de là ; à défaut,
  // on revient sur ses pas jusqu'au point de passage précédent. Les deux morceaux sont déjà vérifiés.
  rerouteAlongPath(target, via) {
    const m = this.motion; const nodes = this.motionNodes ?? [];
    const cur = sampleMotion(m, this.time).s;
    let here = 0;
    while (here + 1 < m.cum.length && m.cum[here + 1] <= cur) here += 1;
    const ahead = nodes.find((k) => k > here); const behind = [...nodes].reverse().find((k) => k < here);
    const tries = [];
    if (ahead !== undefined) tries.push(m.points.slice(here, ahead + 1));
    if (behind !== undefined) tries.push(m.points.slice(behind, here + 1).reverse());
    for (const prefix of tries) {
      const rest = findRoute(this.graph, prefix[prefix.length - 1], target.position, { via });
      if (rest) return { prefix: [this.position.slice(), ...prefix.slice(1)], rest };
    }
    return null;
  }

  joinPrefix(route) {
    const tail = smoothRoute(route.rest.points, this.graph.index, { radius: this.graph.radius });
    const points = [...route.prefix, ...tail.points.slice(1)];
    return { points, nodes: [0, ...tail.nodes.map((k) => k + route.prefix.length - 1)], smoothed: tail.smoothed, joined: true };
  }

  // ------------------------------------------------------------ regard libre (souris, doigt)
  dragStart() { this.dragging = true; this.sinceGesture = 0; }

  /** Glissement : variation de lacet et de tangage (radians). Le trajet n'est jamais modifié. */
  dragBy(dyaw, dpitch) {
    this.sinceGesture = 0;
    const g = this.offsetGoal;
    g.yaw = wrap(g.yaw + dyaw);
    const pm = this.look.pitchMax;
    g.pitch = Math.max(-pm - this.pitch, Math.min(pm - this.pitch, g.pitch + dpitch));
  }

  dragEnd() { this.dragging = false; this.sinceGesture = 0; }

  // ------------------------------------------------------------ image
  /**
   * Avance de dt secondes. @returns { position, yaw, pitch, fov, direction, arrived (vue ou undefined), moving }
   */
  update(dt) {
    if (!this.position || !this.target) return null;
    const L = this.look;
    let arrived;
    let goal;
    const final = anglesOf(this.target.position, this.target.lookAt);
    if (this.state === 'marche' && this.motion) {
      this.time += dt;
      const s = sampleMotion(this.motion, this.time);
      this.position = s.position; this.speed = s.speed;
      const remaining = this.motion.length - s.s;
      const aheadPoint = pointAt(this.motion, s.s + L.ahead);
      const walkDir = Math.hypot(aheadPoint[0] - s.position[0], aheadPoint[2] - s.position[2]) > 0.2
        ? { yaw: anglesOf(s.position, aheadPoint).yaw, pitch: 0 } : { yaw: this.yaw, pitch: this.pitch };
      const w = remaining >= L.turnZone ? 0 : 1 - remaining / L.turnZone;
      goal = blend(walkDir, final, w);
      const k = this.motion.length > 0 ? s.s / this.motion.length : 1;
      this.fov = this.fromFov + ((this.target.fov ?? this.fromFov) - this.fromFov) * k;
      if (s.done) { this.motion = null; this.speed = 0; this.state = 'arret'; this.pendingArrival = this.target.view; }
    } else {
      goal = final;
    }

    // Regard de marche (amorti) + regard libre (amorti), puis borne commune à 60°/s.
    const dB = { yaw: wrap(goal.yaw - this.yaw) * (1 - Math.exp(-L.lambda * dt)), pitch: (goal.pitch - this.pitch) * (1 - Math.exp(-L.lambda * dt)) };
    this.sinceGesture += dt;
    if (!this.dragging && this.sinceGesture >= L.recenterAfter) this.offsetGoal = { yaw: 0, pitch: 0 };
    const dO = {
      yaw: wrap(this.offsetGoal.yaw - this.offset.yaw) * (1 - Math.exp(-L.dragLambda * dt)),
      pitch: (this.offsetGoal.pitch - this.offset.pitch) * (1 - Math.exp(-L.dragLambda * dt)),
    };
    const total = Math.hypot(dB.yaw + dO.yaw, dB.pitch + dO.pitch);
    const cap = L.maxRate * dt;
    const scale = total > cap ? cap / total : 1;
    this.yaw = wrap(this.yaw + dB.yaw * scale); this.pitch += dB.pitch * scale;
    this.offset.yaw = wrap(this.offset.yaw + dO.yaw * scale); this.offset.pitch += dO.pitch * scale;

    // Arrivée = position atteinte ET regard de base posé sur l'œuvre (le regard libre ne la retarde pas).
    if (this.pendingArrival !== null && this.state === 'arret'
      && Math.abs(wrap(final.yaw - this.yaw)) < L.arriveTolerance && Math.abs(final.pitch - this.pitch) < L.arriveTolerance) {
      this.yaw = final.yaw; this.pitch = final.pitch;
      arrived = this.pendingArrival; this.arrivedView = arrived; this.pendingArrival = null;
    }
    const yaw = this.yaw + this.offset.yaw;
    const pm = L.pitchMax;
    const pitch = Math.max(Math.min(this.pitch, -pm) , Math.min(Math.max(this.pitch, pm), this.pitch + this.offset.pitch));
    return {
      position: this.position.slice(), yaw, pitch, fov: this.fov, direction: directionOf(yaw, pitch),
      arrived, moving: this.state === 'marche',
      progress: this.state === 'marche' && this.motion ? Math.min(1, this.time / Math.max(this.motion.duration, 1e-6)) : 1,
      busy: this.state === 'marche' || this.pendingArrival !== null || this.dragging
        || Math.abs(this.offset.yaw - this.offsetGoal.yaw) > 1e-4 || Math.abs(this.offset.pitch - this.offsetGoal.pitch) > 1e-4
        || (!this.dragging && this.sinceGesture < L.recenterAfter + 0.05 && (this.offset.yaw !== 0 || this.offset.pitch !== 0)),
    };
  }
}
