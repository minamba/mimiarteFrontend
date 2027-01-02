import { findRoute, nearestReachable, refineRoute, densify } from './navGraph';
import { segmentClearance } from './solids';
import { FREE, isWalking, slideStep } from './freeWalk';
import { planMotion, sampleMotion, pointAt, WALK } from './motion';

// Contrôleur UNIQUE de la caméra (classe pure, sans React ni three : testable image par image).
// Une seule animation à la fois : un nouveau trajet remplace l'ancien, depuis la position et la vitesse COURANTES.
// Regard (N1 v2, réglages d'Issa) : lacet et tangage (pas de roulis), intégrés à pas fixe de 1/120 s (indépendant de la
// fréquence d'images). Regard de marche : vitesse angulaire ≤ 38°/s et accélération angulaire ≤ 60°/s² (montée et
// freinage progressifs) ; au départ d'une œuvre, le regard y reste 0,7 s pendant que le pas démarre. En marche, il vise
// le point le plus lointain du chemin encore visible (jusqu'à 8 m : il anticipe les virages au lieu de fixer un mur),
// puis l'œuvre dès qu'elle est en vue directe à moins de 7 m (pleinement à 4 m), et toujours sur les 3 derniers mètres.
// Le regard libre (glisser) s'ajoute par-dessus sans toucher au trajet ; le total reste ≤ 60°/s.

const DEG = Math.PI / 180;
export const LOOK = Object.freeze({
  maxRate: 60 * DEG,        // vitesse angulaire maximale de la caméra, regard libre compris (rad/s)
  walkRate: 38 * DEG,       // vitesse angulaire maximale du regard de marche (rad/s)
  angAccel: 60 * DEG,       // accélération angulaire maximale du regard de marche (rad/s²)
  lambda: 4,                // amortissement du regard de marche
  dragLambda: 12,           // amortissement du regard libre
  ahead: 1.75,              // point visé au plus près devant sur le chemin (m)
  lookAhead: 8,             // anticipation : point du chemin visible le plus lointain, jusqu'à 8 m (m)
  artSee: 7,                // l'œuvre visée attire le regard dès qu'elle est en vue directe à moins de 7 m…
  artFull: 4,               // …et le retient pleinement à 4 m
  departHold: 0.7,          // au départ d'une œuvre, le regard y reste 0,7 s (s)
  turnZone: 3,              // derniers mètres : le regard passe à l'œuvre
  pitchMax: 25 * DEG,       // tangage borné (regard libre)
  recenterAfter: 4,         // secondes sans geste avant le retour vers l'œuvre
  arriveTolerance: 0.5 * DEG,
  arriveRate: 2 * DEG,      // arrivée : regard posé (écart ≤ 0,5°) et quasi immobile (≤ 2°/s)
  step: 1 / 120,            // pas d'intégration du regard (s)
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
    this.mouseLook = false;
    this.sinceGesture = Infinity; this.dragging = false;
    this.rate = { yaw: 0, pitch: 0 };   // vitesse angulaire du regard de marche (rad/s)
    this.hold = 0;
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
    this.mouseLook = false;
    this.free = null;
    this.position = target.position.slice();
    const a = anglesOf(target.position, target.lookAt);
    this.yaw = a.yaw; this.pitch = a.pitch; this.fov = target.fov ?? this.fov;
    this.motion = null; this.speed = 0; this.state = 'arret'; this.rate = { yaw: 0, pitch: 0 }; this.hold = 0;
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
    const smooth = route.prefix ? this.joinPrefix(route) : this.graph ? refineRoute(route.points, this.graph, route.ids) : { points: densify(route.points), nodes: [0], smoothed: false };
    this.mouseLook = false;
    this.free = null;
    this.routes += 1;
    this.target = target;
    this.route = { ...route, smoothed: smooth.smoothed, points: smooth.points };
    this.motionNodes = smooth.nodes ?? [];
    this.motion = planMotion(smooth.points, {
      speed: tour ? this.walk.tourSpeed : this.walk.speed, accel: this.walk.accel, lateral: this.walk.lateral, startSpeed: this.speed,
    });
    this.fromFov = this.fov;
    this.time = 0;
    // Départ d'une œuvre (à l'arrêt) : le regard y reste un instant pendant que le pas démarre.
    this.hold = this.state === 'arret' ? this.look.departHold : 0;
    this.holdGoal = { yaw: this.yaw, pitch: this.pitch };
    this.lookCache = new Map();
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
    const tail = refineRoute(route.rest.points, this.graph, route.rest.ids);
    const points = [...route.prefix, ...tail.points.slice(1)];
    return { points, nodes: [0, ...tail.nodes.map((k) => k + route.prefix.length - 1)], smoothed: tail.smoothed, joined: true };
  }

  // ------------------------------------------------------------ marche libre (clavier)

  /**
   * Touches de marche (walkInput) ; eyeHeight et zone : réglages du décor. Le premier pas reprend la main sur un trajet
   * en cours. Le visiteur n'est alors plus « devant une œuvre » : la même œuvre redevient une destination.
   */
  walkFree(input, { eyeHeight = null, zone = null } = {}) {
    if (!this.position || !this.graph) return false;
    this.walkKeys = input;
    this.walkSetup = { eyeHeight, zone };
    if (!isWalking(input)) return Boolean(this.free);
    if (!this.free) {
      this.free = { vx: 0, vz: 0, turn: 0 };
      this.dragStart('mouse');   // le regard courant devient le regard de base, plus aucun recentrage
      this.dragging = false;
      this.motion = null; this.speed = 0; this.state = 'arret'; this.hold = 0;
      this.pendingArrival = null; this.arrivedView = undefined;
    }
    return true;
  }

  stepFree(dt) {
    const k = 1 - Math.exp(-FREE.response * dt);
    const { forward = 0, side = 0, turn = 0, run = false } = this.walkKeys ?? {};
    const f = this.free;
    f.turn += (turn * FREE.turn - f.turn) * k;
    this.yaw = wrap(this.yaw + f.turn * dt);
    const speed = (FREE.speed * (run ? FREE.runFactor : 1)) / Math.max(1, Math.hypot(forward, side));
    const sin = Math.sin(this.yaw); const cos = Math.cos(this.yaw);
    f.vx += ((-sin * forward + cos * side) * speed - f.vx) * k;
    f.vz += ((-cos * forward - sin * side) * speed - f.vz) * k;
    const from = [this.position[0], this.position[2]];
    const to = slideStep(this.graph, from, [f.vx * dt, f.vz * dt], this.walkSetup.zone);
    const eye = this.walkSetup.eyeHeight ?? this.position[1];
    this.position = [to[0], this.position[1] + (eye - this.position[1]) * Math.min(1, 4 * dt), to[1]];
    const d = directionOf(this.yaw, this.pitch);
    this.target = { view: 'libre', position: this.position, lookAt: this.position.map((v, i) => v + d[i]), fov: this.fov };
    if (!isWalking(this.walkKeys) && Math.hypot(f.vx, f.vz) < 0.01 && Math.abs(f.turn) < 0.005) this.free = null;
  }

  // ------------------------------------------------------------ regard libre (souris, doigt)
  dragStart(pointerType) {
    this.mouseLook = pointerType === 'mouse';
    this.dragging = true;
    this.sinceGesture = 0;
    if (this.mouseLook) {
      this.yaw = wrap(this.yaw + this.offset.yaw);
      this.pitch += this.offset.pitch;
      this.offset = { yaw: 0, pitch: 0 };
      this.offsetGoal = { yaw: 0, pitch: 0 };
      this.rate = { yaw: 0, pitch: 0 };
    }
  }

  /** Glissement : variation de lacet et de tangage (radians). Le trajet n'est jamais modifié. */
  dragBy(dyaw, dpitch) {
    this.sinceGesture = 0;
    if (this.mouseLook) {
      this.yaw = wrap(this.yaw + dyaw);
      this.pitch = Math.max(-this.look.pitchMax, Math.min(this.look.pitchMax, this.pitch + dpitch));
      return;
    }
    const g = this.offsetGoal;
    g.yaw = wrap(g.yaw + dyaw);
    const pm = this.look.pitchMax;
    g.pitch = Math.max(-pm - this.pitch, Math.min(pm - this.pitch, g.pitch + dpitch));
  }

  dragEnd() { this.dragging = false; this.sinceGesture = 0; }

  // ------------------------------------------------------------ regard de marche

  // Ligne de vue horizontale dégagée (à hauteur des yeux, tranche des solides) entre deux points three.
  sees(from, to) {
    if (!this.graph?.index) return true;
    return segmentClearance(this.graph.index, [from[0], from[2]], [to[0], to[2]], 0.03, 0.02).distance >= 0.02;
  }

  // Point visé en marche à l'abscisse s : le point du chemin le plus lointain encore visible (pas de 0,5 m, jusqu'à
  // lookAhead), au moins `ahead` devant. Mis en cache par tranche de 0,25 m du chemin en cours (déterministe).
  lookPoint(s, position) {
    const L = this.look; const m = this.motion;
    const key = Math.round(s / 0.25);
    if (this.lookCache.has(key)) return this.lookCache.get(key);
    let best = pointAt(m, s + L.ahead);
    for (let d = L.ahead + 0.5; d <= L.lookAhead + 1e-9 && s + d - 0.5 < m.length; d += 0.5) {
      const q = pointAt(m, s + d);
      if (!this.sees(position, q)) break;
      best = q;
    }
    this.lookCache.set(key, best);
    return best;
  }

  // But du regard de base pendant la marche (lacet, tangage).
  walkGoal(sample, final) {
    const L = this.look; const m = this.motion; const p = sample.position;
    if (this.time < this.hold) return this.holdGoal;
    const remaining = m.length - sample.s;
    const q = this.lookPoint(sample.s, p);
    const walk = Math.hypot(q[0] - p[0], q[2] - p[2]) > 0.2 ? { yaw: anglesOf(p, q).yaw, pitch: 0 } : { yaw: this.yaw, pitch: this.pitch };
    // L'œuvre visée, dès qu'elle est en vue directe (et pas dans le dos du visiteur).
    const art = this.target.lookAt;
    const d = Math.hypot(art[0] - p[0], art[2] - p[2]);
    let wArt = 0;
    if (d < L.artSee) {
      const k = Math.min(1, 0.3 / Math.max(d, 1e-6));
      const front = [art[0] + (p[0] - art[0]) * k, art[1], art[2] + (p[2] - art[2]) * k];
      if (this.sees(p, front)) {
        const toArt = anglesOf(p, art);
        const off = Math.abs(wrap(toArt.yaw - walk.yaw));
        const facing = Math.max(0, Math.min(1, (110 * DEG - off) / (40 * DEG)));   // 1 jusqu'à 70°, 0 au-delà de 110°
        wArt = Math.max(0, Math.min(1, (L.artSee - d) / (L.artSee - L.artFull))) * facing;
      }
    }
    const looking = blend(walk, anglesOf(p, art), wArt);
    const wEnd = remaining >= L.turnZone ? 0 : 1 - remaining / L.turnZone;
    return blend(looking, final, wEnd);
  }

  // Un pas fixe h du regard de base : vitesse vers le but bornée (walkRate, freinage √(2·α·écart)), accélération ≤ α.
  stepGaze(goal, h) {
    const L = this.look;
    const ey = wrap(goal.yaw - this.yaw); const ep = goal.pitch - this.pitch;
    const err = Math.hypot(ey, ep);
    let vy = 0; let vp = 0;
    if (err > 1e-9) {
      const speed = Math.min(L.lambda * err, L.walkRate, Math.sqrt(2 * L.angAccel * err));
      vy = (ey / err) * speed; vp = (ep / err) * speed;
    }
    let ay = vy - this.rate.yaw; let ap = vp - this.rate.pitch;
    const a = Math.hypot(ay, ap); const amax = L.angAccel * h;
    if (a > amax) { ay *= amax / a; ap *= amax / a; }
    this.rate = { yaw: this.rate.yaw + ay, pitch: this.rate.pitch + ap };
    return { yaw: this.rate.yaw * h, pitch: this.rate.pitch * h };
  }

  // ------------------------------------------------------------ image
  /**
   * Avance de dt secondes (intégration à pas fixe ≤ 1/120 s). @returns { position, yaw, pitch, fov, direction,
   * arrived (vue ou undefined), moving }
   */
  update(dt) {
    if (!this.position || !this.target) return null;
    const L = this.look;
    if (this.free) for (let left = dt; left > 1e-9 && this.free; left -= 1 / 60) this.stepFree(Math.min(left, 1 / 60));
    let arrived;
    const final = anglesOf(this.target.position, this.target.lookAt);
    const n = Math.max(1, Math.ceil(dt / L.step - 1e-9)); const h = dt / n;
    for (let sub = 0; sub < n; sub += 1) {
      let goal = final;
      if (this.state === 'marche' && this.motion) {
        this.time += h;
        const smp = sampleMotion(this.motion, this.time);
        this.position = smp.position; this.speed = smp.speed;
        if (!this.mouseLook) goal = this.walkGoal(smp, final);
        const k = this.motion.length > 0 ? smp.s / this.motion.length : 1;
        this.fov = this.fromFov + ((this.target.fov ?? this.fromFov) - this.fromFov) * k;
        if (smp.done) { this.motion = null; this.speed = 0; this.state = 'arret'; this.pendingArrival = this.target.view; }
      }
      if (this.mouseLook) {
        if (this.pendingArrival !== null && this.state === 'arret') {
          arrived = this.pendingArrival; this.arrivedView = arrived; this.pendingArrival = null;
        }
        continue;
      }
      // Regard de base (borné, progressif) + regard libre (amorti) ; le total reste ≤ maxRate.
      const dB = this.stepGaze(goal, h);
      this.sinceGesture += h;
      if (!this.dragging && this.sinceGesture >= L.recenterAfter) this.offsetGoal = { yaw: 0, pitch: 0 };
      let dO = {
        yaw: wrap(this.offsetGoal.yaw - this.offset.yaw) * (1 - Math.exp(-L.dragLambda * h)),
        pitch: (this.offsetGoal.pitch - this.offset.pitch) * (1 - Math.exp(-L.dragLambda * h)),
      };
      const cap = L.maxRate * h;
      if (Math.hypot(dB.yaw + dO.yaw, dB.pitch + dO.pitch) > cap) {
        // on réduit le regard libre seulement (le regard de base est déjà borné à walkRate < maxRate)
        let lo = 0; let hi = 1;
        for (let it = 0; it < 20; it += 1) { const mid = (lo + hi) / 2; if (Math.hypot(dB.yaw + dO.yaw * mid, dB.pitch + dO.pitch * mid) > cap) hi = mid; else lo = mid; }
        dO = { yaw: dO.yaw * lo, pitch: dO.pitch * lo };
      }
      this.yaw = wrap(this.yaw + dB.yaw); this.pitch += dB.pitch;
      this.offset.yaw = wrap(this.offset.yaw + dO.yaw); this.offset.pitch += dO.pitch;

      // Arrivée = position atteinte ET regard de base posé sur l'œuvre (le regard libre ne la retarde pas).
      // (sans à-coup : le regard finit sa course à vitesse quasi nulle, il n'est pas recalé d'un bloc)
      if (this.pendingArrival !== null && this.state === 'arret'
        && Math.abs(wrap(final.yaw - this.yaw)) < L.arriveTolerance && Math.abs(final.pitch - this.pitch) < L.arriveTolerance
        && Math.hypot(this.rate.yaw, this.rate.pitch) < L.arriveRate) {
        arrived = this.pendingArrival; this.arrivedView = arrived; this.pendingArrival = null;
      }
    }
    const yaw = this.yaw + this.offset.yaw;
    const pm = L.pitchMax;
    const pitch = Math.max(Math.min(this.pitch, -pm) , Math.min(Math.max(this.pitch, pm), this.pitch + this.offset.pitch));
    return {
      position: this.position.slice(), yaw, pitch, fov: this.fov, direction: directionOf(yaw, pitch),
      arrived, moving: this.state === 'marche',
      progress: this.state === 'marche' && this.motion ? Math.min(1, this.time / Math.max(this.motion.duration, 1e-6)) : 1,
      busy: Boolean(this.free) || this.state === 'marche' || this.pendingArrival !== null || (this.dragging && !this.mouseLook)
        || Math.abs(this.offset.yaw - this.offsetGoal.yaw) > 1e-4 || Math.abs(this.offset.pitch - this.offsetGoal.pitch) > 1e-4
        || (!this.dragging && this.sinceGesture < L.recenterAfter + 0.05 && (this.offset.yaw !== 0 || this.offset.pitch !== 0)),
    };
  }
}
