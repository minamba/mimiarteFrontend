/**
 * @jest-environment node
 */
// N1 v2 : réglages d'Issa (évaluation du 19/12, 79/100) mesurés sur les VRAIS GLB (Alluvions v7.1, L'Hémicycle L-6 v1.2),
// pour TOUTES les paires de vues et la visite guidée, par la chaîne réelle du moteur (même chargement que navVraisGlb).
//  1. Regard : hors arrivée (3 derniers mètres) et hors demi-tour de départ, au plus 0,5 s d'un mur à moins de 2,5 m au
//     centre de l'image (une œuvre n'est pas un mur) ; demi-tour de départ : au plus 1,5 s (borné par les 38°/s).
//  2. Rotation du regard de marche ≤ 40°/s, accélération angulaire ≤ 62°/s² ; au départ d'une œuvre, ≤ 1° en 0,5 s.
//  3. Chemins au milieu des passages : là où le chemin passe à moins de 0,55 m d'un solide, il n'existait pas de point
//     à 0,6 m sur la perpendiculaire (± 0,6 m) : la place manquait.
//  4. Aucun trajet de plus de 1,5 fois la distance directe (ligne droite si elle est libre, sinon plus court chemin de
//     référence sur une grille de 10 cm, étapes de la visite comprises).
// Seuils, rayon et liste blanche en LITTÉRAL ici ; juges (rayon, distance, plus court chemin) dans __testutils__/judge.js.
import fs from 'fs';
import path from 'path';
import { glbAvailable, loadExpo as load } from './__testutils__/expo';
import { rayDepth, freeGrid, geodesic } from './__testutils__/judge';
import { NavController } from './navController';
import { pathClearance } from './navGraph';
import { solidPolygonsFromObject3D, buildObstacleIndex, pointClearance, segmentClear } from './solids';
import { transitionVia } from './tour';
import { sampleMotion } from './motion';

const R = 0.30;
const WALL_NEAR = 2.5; const WALL_MAX_S = 0.5;
const W_MAX = 40; const A_MAX = 62; const DEPART_DEG = 1;
const ARRIVAL_ZONE = 3;          // « hors arrivée » : les 3 derniers mètres, où le regard se pose sur l'œuvre
const DEPART_WALL_MAX_S = 1.5;   // demi-tour de départ (voir LIMITES) : mesuré et borné à part
const COMFORT = 0.6; const COMFORT_TOL = 0.55;
const DETOUR = 1.5;
const KINK_DEG = 10; const KINK_MIN_SPEED = 0.1; const A_TOTAL = 0.6;   // contrôle d'Omar : cap ≤ 10°/image au-dessus de 0,1 m/s ; accélération totale (0,5 s) ≤ 0,6 m/s²
const TRUTH_NON_SOLID = /^(FLOOR_|NAV_|CEIL_|ART_|LABEL_|CAM_|NAVPT_|VIEW_|SKY_|L_|PATIO_)/;
const DEG = Math.PI / 180;
const CERVEAU = process.env.MIMIARTE_CERVEAU || '/home/equipe-mimiarte/cerveau';
const EXPOS = {
  alluvions: {
    name: 'alluvions',
    api: path.join(__dirname, '__fixtures__/api-alluvions-6fc391a8.json'),
    glb: path.join(CERVEAU, 'expositions/alluvions/glb/v7.1/scene-c3d522a15b63.glb'),
    sha: 'c3d522a15b63ed0cdac3ce0345f11fe46b1ce4c046f5837306f3c67598287036',
  },
  hemicycle: {
    name: 'hemicycle',
    api: path.join(__dirname, '__fixtures__/api-basse-pression-61111a89.json'),
    glb: path.join(CERVEAU, 'expositions/hemicycle/glb/L6/v1.2/scene-1207c4bfbcab.glb'),
    sha: '1207c4bfbcab04ee3d0903ac4f767aecbea49f68771ac2666e6057cbcd53fe69',
  },
};
const have = glbAvailable(EXPOS.alluvions) && glbAvailable(EXPOS.hemicycle);
if (!have) console.warn(`[N1 v2] GLB du cerveau absents (${EXPOS.alluvions.glb}) : tests de confort sautés`);
const maybe = have ? test : test.skip;
const REPORT = process.env.NAV_REPORT_V2 || null;
const report = {};

const cache = new Map();
const expo = async (name) => {
  if (cache.has(name)) return cache.get(name);
  const env = await load(EXPOS[name]);
  const polys = solidPolygonsFromObject3D(env.root, { nonSolid: TRUTH_NON_SOLID, bottom: 0.15, top: 2.0 });
  const truth = buildObstacleIndex(polys);
  // Ce que l'œil voit au centre de l'image (regard horizontal) : solides coupés à hauteur des yeux (1,55 à 1,75 m) ;
  // un banc bas n'est pas « un mur au centre de l'image ».
  const eye = buildObstacleIndex(solidPolygonsFromObject3D(env.root, { nonSolid: TRUTH_NON_SOLID, bottom: 1.55, top: 1.75 }));
  const xs = polys.flatMap((p) => p.poly.map((v) => v[0])); const zs = polys.flatMap((p) => p.poly.map((v) => v[1]));
  const box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)].map((v, i) => (i < 2 ? Math.max(v, -60) : Math.min(v, 60)));
  const ref = freeGrid((x, z) => pointClearance(truth, [x, z], R + 0.01).distance, box, { cell: 0.1, radius: R });
  // Œuvres accrochées (repère three) : centre, face, droite, largeur ; un rayon qui touche le mur sous une œuvre la voit.
  const arts = env.layout.placements.map((p) => {
    const C = [p.center.x, -p.center.y]; const F = [p.facing.x, -p.facing.y]; const nF = Math.hypot(F[0], F[1]) || 1;
    return { C, F: [F[0] / nF, F[1] / nF], half: p.width / 2 };
  });
  const out = { ...env, truth, eye, ref, arts };
  cache.set(name, out);
  return out;
};

const isArt = (env, hit, o, d) => {
  if (/^FRAME_/.test(hit.name ?? '')) return true;
  const h = [o[0] + d[0] * hit.distance, o[1] + d[1] * hit.distance];
  return env.arts.some(({ C, F, half }) => {
    const v = [h[0] - C[0], h[1] - C[1]];
    const along = Math.abs(v[0] * F[0] + v[1] * F[1]); const side = Math.abs(-v[0] * F[1] + v[1] * F[0]);
    return along <= 0.35 && side <= half + 0.25;
  });
};

const pairsOf = (views) => views.flatMap((a) => views.filter((b) => b !== a && b !== 'intro').map((b) => [a, b]));

// Un trajet a → b à 60 i/s, jusqu'à l'arrivée ; mesures du juge image par image.
const simulate = (env, a, b, { tour = false, ctrl = null } = {}) => {
  const c = ctrl ?? new NavController({ graph: env.nav.graph });
  if (!ctrl) { c.jump(env.targets[a]); for (let k = 0; k < 120; k += 1) c.update(1 / 60); }
  const via = transitionVia(a, b, env.config, env.layout, env.nav.graph.points);
  const yaw0 = c.yaw;
  const res = c.goTo(env.targets[b], { via, tour });
  const route = c.route?.points ?? null; const length = c.motion?.length ?? 0;
  let wall = 0; let wallRun = 0; let wallWorst = null; let wmax = 0; let amax = 0; let depart = 0;
  let wallDepart = 0; let wall4 = 0; let peak = 0; let departing = typeof a === 'number';
  let prev = { yaw: c.yaw, pitch: c.pitch }; let wPrev = null; let t = 0; let arrived;
  const track = [[c.position[0], c.position[2]]];
  const polys = env.eye.polygons;
  for (let k = 0; k < 60 * 120 && arrived === undefined; k += 1) {
    const u = c.update(1 / 60); t += 1 / 60;
    arrived = u.arrived; track.push([u.position[0], u.position[2]]);
    const dy = Math.atan2(Math.sin(u.yaw - prev.yaw), Math.cos(u.yaw - prev.yaw)); const dp = u.pitch - prev.pitch;
    const w = [dy * 60, dp * 60];
    wmax = Math.max(wmax, Math.hypot(w[0], w[1]));
    if (wPrev) amax = Math.max(amax, Math.hypot(w[0] - wPrev[0], w[1] - wPrev[1]) * 60);
    wPrev = w; prev = { yaw: u.yaw, pitch: u.pitch };
    if (t <= 0.5 + 1e-9) depart = Math.max(depart, Math.abs(Math.atan2(Math.sin(u.yaw - yaw0), Math.cos(u.yaw - yaw0))));
    // Demi-tour de départ : du démarrage à la fin du premier mouvement du regard (pic > 20°/s puis < 5°/s), 4 s au plus.
    const wNow = Math.hypot(w[0], w[1]) / DEG; peak = Math.max(peak, wNow);
    if (departing && (t > 4 || (peak > 20 && wNow < 5))) departing = false;
    const remaining = c.motion ? c.motion.length - sampleMotion(c.motion, c.time).s : 0;
    if (u.moving && remaining > ARRIVAL_ZONE) {
      const o = [u.position[0], u.position[2]]; const d = [-Math.sin(u.yaw), -Math.cos(u.yaw)];
      const hit = rayDepth(polys, o, d, WALL_NEAR);
      const far = rayDepth(polys, o, d, 4);   // relevé (sans seuil) : mur nu à moins de 4 m, ce qu'Issa voyait « plein cadre »
      if (far.name && !isArt(env, far, o, d) && !departing) wall4 += 1 / 60;
      if (hit.name && !isArt(env, hit, o, d) && departing) wallDepart += 1 / 60;
      else if (hit.name && !isArt(env, hit, o, d)) {
        wall += 1 / 60; wallRun += 1 / 60;
        if (!wallWorst || wallRun > wallWorst.s) wallWorst = { s: +wallRun.toFixed(2), t: +t.toFixed(2), name: hit.name, d: +hit.distance.toFixed(2), reste: +(c.motion ? c.motion.length - c.motion.cum[0] : 0).toFixed(1) };
      } else wallRun = 0;
    }
  }
  return { c, res, via, route, length, ...kinematics(track), wall: +wall.toFixed(2), wallDepart: +wallDepart.toFixed(2), wall4: +wall4.toFixed(2), wallWorst, wmax: wmax / DEG, amax: amax / DEG, depart: depart / DEG, arrived, t };
};

// Cinématique image par image (60 i/s) : plus grand changement de cap entre deux images au-dessus de 0,1 m/s, et
// accélération totale = |v̄(fenêtre 2) − v̄(fenêtre 1)| / 0,5 s sur des fenêtres consécutives de 0,5 s (pas de 1 image).
const kinematics = (track) => {
  const vel = []; for (let i = 1; i < track.length; i += 1) vel.push([(track[i][0] - track[i - 1][0]) * 60, (track[i][1] - track[i - 1][1]) * 60]);
  let kink = 0;
  for (let i = 1; i < vel.length; i += 1) {
    const a = vel[i - 1]; const b = vel[i]; const sa = Math.hypot(a[0], a[1]); const sb = Math.hypot(b[0], b[1]);
    if (Math.min(sa, sb) <= KINK_MIN_SPEED) continue;
    kink = Math.max(kink, Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / (sa * sb)))) / DEG);
  }
  let atot = 0; const W = 30;
  const mean = (i) => { let x = 0; let z = 0; for (let k = i; k < i + W; k += 1) { x += vel[k][0]; z += vel[k][1]; } return [x / W, z / W]; };
  for (let i = 0; i + 2 * W <= vel.length; i += 1) { const m1 = mean(i); const m2 = mean(i + W); atot = Math.max(atot, Math.hypot(m2[0] - m1[0], m2[1] - m1[1]) / 0.5); }
  return { kink: +kink.toFixed(2), atot: +atot.toFixed(3) };
};

// Centrage : échantillons intérieurs (hors 1 m des bouts et 0,5 m des étapes) à moins de 0,55 m d'un solide, alors
// qu'un point à 0,6 m existait sur la perpendiculaire (± 0,6 m).
const centering = (env, route, via) => {
  const out = [];
  if (!route) return out;
  const cum = [0];
  for (let i = 1; i < route.length; i += 1) cum.push(cum[i - 1] + Math.hypot(route[i][0] - route[i - 1][0], route[i][2] - route[i - 1][2]));
  const L = cum[cum.length - 1];
  for (let i = 1; i + 1 < route.length; i += 2) {
    if (cum[i] < 1 || L - cum[i] < 1) continue;
    const p = route[i];
    if (via.some((v) => Math.hypot(v[0] - p[0], v[2] - p[2]) < 0.5)) continue;
    const c = pointClearance(env.truth, [p[0], p[2]], 1).distance;
    if (c >= COMFORT_TOL) continue;
    const tx = route[i + 1][0] - route[i - 1][0]; const tz = route[i + 1][2] - route[i - 1][2]; const tl = Math.hypot(tx, tz) || 1;
    const n = [-tz / tl, tx / tl];
    let room = 0;
    for (let s = -0.6; s <= 0.6 + 1e-9; s += 0.025) {
      const q = [p[0] + n[0] * s, p[2] + n[1] * s];
      if (!segmentClear(env.truth, [p[0], p[2]], q, R)) continue;   // de l'autre côté d'un obstacle : ne compte pas
      room = Math.max(room, pointClearance(env.truth, q, 1).distance);
    }
    if (room >= COMFORT) out.push({ at: +(cum[i]).toFixed(2), clearance: +c.toFixed(3), room: +room.toFixed(3), x: +p[0].toFixed(2), z: +p[2].toFixed(2) });
  }
  return out;
};

// Rapport au plus court : ligne droite libre → 1 ; sinon longueur / plus court chemin de référence (étapes comprises).
const detour = (env, a, b, via, length) => {
  const stops = [env.targets[a].position, ...via, env.targets[b].position].map((p) => [p[0], p[2]]);
  let ref = 0;
  for (let k = 0; k + 1 < stops.length; k += 1) {
    const s = stops[k]; const e = stops[k + 1];
    ref += segmentClear(env.truth, s, e, R) ? Math.hypot(e[0] - s[0], e[1] - s[1]) : geodesic(env.ref, s, e);
  }
  return { ref: +ref.toFixed(2), ratio: ref > 0 ? +(length / ref).toFixed(3) : 1 };
};

describe.each(['alluvions', 'hemicycle'])('%s : confort N1 v2 sur toutes les paires de vues', (name) => {
  maybe('regard, rotation, départ, centrage, détour (seuils d\'Issa)', async () => {
    const env = await expo(name);
    const rows = pairsOf(env.views).map(([a, b]) => {
      const s = simulate(env, a, b);
      const cl = s.route ? pathClearance(env.truth, s.route, 1).distance : null;
      const cen = centering(env, s.route, s.via);
      const det = detour(env, a, b, s.via, s.length);
      return { a, b, status: s.res.status, arrived: s.arrived, clearance: cl && +cl.toFixed(3), wall: s.wall, wallDepart: s.wallDepart, wall4: s.wall4, wallWorst: s.wallWorst,
        wmax: +s.wmax.toFixed(1), amax: +s.amax.toFixed(1), depart: +s.depart.toFixed(2), length: +s.length.toFixed(2), duree: +s.t.toFixed(1),
        kink: s.kink, atot: s.atot, ref: det.ref, ratio: det.ratio, centrage: cen.length, centrageEx: cen.slice(0, 3), ids: s.c.route?.ids };
    });
    report[name] = rows;
    expect(rows.filter((r) => r.status !== 'marche' || r.arrived !== r.b)).toEqual([]);
    expect(rows.filter((r) => r.clearance === null || r.clearance < R)).toEqual([]);
    expect(rows.filter((r) => r.wall > WALL_MAX_S).map((r) => [r.a, r.b, r.wall, r.wallWorst])).toEqual([]);
    expect(rows.filter((r) => r.wallDepart > DEPART_WALL_MAX_S).map((r) => [r.a, r.b, r.wallDepart])).toEqual([]);
    expect(rows.filter((r) => r.wmax > W_MAX || r.amax > A_MAX).map((r) => [r.a, r.b, r.wmax, r.amax])).toEqual([]);
    expect(rows.filter((r) => typeof r.a === 'number' && r.depart > DEPART_DEG).map((r) => [r.a, r.b, r.depart])).toEqual([]);
    expect(rows.filter((r) => r.centrage > 0).map((r) => [r.a, r.b, r.centrageEx])).toEqual([]);
    expect(rows.filter((r) => r.kink > KINK_DEG || r.atot > A_TOTAL).map((r) => [r.a, r.b, r.kink, r.atot])).toEqual([]);
    expect(rows.filter((r) => r.ratio > DETOUR).map((r) => [r.a, r.b, r.length, r.ref, r.ratio])).toEqual([]);
  }, 600000);
});

// Visite guidée complète (1,2 m/s) : mêmes seuils, trajet par trajet, comme dans les vidéos.
describe.each(['alluvions', 'hemicycle'])('%s : visite guidée N1 v2', (name) => {
  maybe('chaque trajet de la visite respecte les quatre réglages', async () => {
    const env = await expo(name);
    const N = env.layout.placements.length;
    const seq = ['intro', 'overview', ...Array.from({ length: N }, (_, i) => i), 'overview'];
    const c = new NavController({ graph: env.nav.graph });
    c.jump(env.targets.intro); for (let k = 0; k < 120; k += 1) c.update(1 / 60);
    const legs = [];
    for (let k = 1; k < seq.length; k += 1) {
      const s = simulate(env, seq[k - 1], seq[k], { tour: true, ctrl: c });
      for (let w = 0; w < 60; w += 1) c.update(1 / 60);   // contemplation (raccourcie)
      const det = detour(env, seq[k - 1], seq[k], s.via, s.length);
      legs.push({ de: seq[k - 1], vers: seq[k], duree: +s.t.toFixed(1), longueur: +s.length.toFixed(2), wall: s.wall, wallDepart: s.wallDepart, wall4: s.wall4, wallWorst: s.wallWorst,
        wmax: +s.wmax.toFixed(1), amax: +s.amax.toFixed(1), depart: +s.depart.toFixed(2), kink: s.kink, atot: s.atot, ratio: det.ratio, centrage: centering(env, s.route, s.via).length });
    }
    report[`${name}-visite`] = legs;
    legs.forEach((l) => {
      expect([l.de, l.vers, l.wall]).toEqual([l.de, l.vers, expect.any(Number)]);
      expect(l.wall).toBeLessThanOrEqual(WALL_MAX_S);
      expect(l.wallDepart).toBeLessThanOrEqual(DEPART_WALL_MAX_S);
      expect(l.wmax).toBeLessThanOrEqual(W_MAX); expect(l.amax).toBeLessThanOrEqual(A_MAX);
      expect(l.ratio).toBeLessThanOrEqual(DETOUR);
      expect(l.kink).toBeLessThanOrEqual(KINK_DEG); expect(l.atot).toBeLessThanOrEqual(A_TOTAL);
      expect(l.centrage).toBe(0);
    });
  }, 600000);
});

afterAll(() => { if (REPORT) fs.writeFileSync(REPORT, JSON.stringify(report, null, 1)); });
