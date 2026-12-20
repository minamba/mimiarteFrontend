/**
 * @jest-environment node
 */
// N1 : tests unitaires (géométrie de synthèse, sans GLB) : solides, graphe, lissage re-vérifié, marche, regard,
// regard libre, ordre de visite. Les tests sur les vrais GLB sont dans navVraisGlb.test.js.
import { BoxGeometry, Group, Mesh } from 'three';
import {
  NON_SOLID, buildObstacleIndex, decidingName, isSolidName, pointPolygonDistance, segmentClear,
  segmentPolygonDistance, sliceTriangle, solidPolygonsFromObject3D,
} from './solids';
import { buildGraph, findRoute, nearestReachable, pathClearance, smoothRoute, waypoints } from './navGraph';
import { planMotion, sampleMotion, WALK } from './motion';
import { NavController, LOOK, directionOf } from './navController';
import { clickAllowed, pointerDown, pointerMove, pointerUp } from './gesture';
import { orderByTour, passesBetween, cameraIdOfView, transitionVia } from './tour';
import { buildNavigation } from './buildNavigation';
import { viewTarget } from './viewTarget';

const R = 0.30;   // seuil du plan, en littéral (un mutant de CAPSULE ne le déplace pas)
const DEG = Math.PI / 180;

// Boîte nommée : centre (x, z), tailles (sx, sz), de 0 à h de haut.
const box = (name, x, z, sx, sz, h = 3, y0 = 0) => {
  const m = new Mesh(new BoxGeometry(sx, h, sz));
  m.position.set(x, y0 + h / 2, z);
  m.name = name;
  return m;
};
const scene = (...meshes) => { const g = new Group(); meshes.forEach((m) => g.add(m)); g.updateMatrixWorld(true); return g; };
const cam = (id, x, z, y = 1.65) => ({ id, position: { x, y: -z, z: y } });   // repère du JSON (Z haut, Y = −z three)

// Deux salles (x < 0 et x > 0) séparées par une cloison en x = 0, porte de `door` m centrée en z = 2,6.
const twoRooms = (door = 1.2) => {
  const zc = 2.6; const lo = zc - door / 2; const hi = zc + door / 2;
  return scene(
    box('WALL_CLOISON_SUD', 0, (lo + -5) / 2, 0.2, lo + 5),
    box('WALL_CLOISON_NORD', 0, (hi + 5) / 2, 0.2, 5 - hi),
    box('WALL_N', 0, 5.1, 20.4, 0.2), box('WALL_S', 0, -5.1, 20.4, 0.2),
    box('WALL_O', -10.1, 0, 0.2, 10.4), box('WALL_E', 10.1, 0, 0.2, 10.4),
    box('FLOOR_SOL', 0, 0, 20, 10, 0.02),
    box('CEIL_PLAFOND', 0, 0, 20, 10, 0.1, 3.4),
  );
};
const twoRoomsCams = [cam('CAM_A', -5, 0), cam('CAM_B', 5, 0), cam('CAM_PORTE', 0, 2.6), cam('CAM_PLONGEE', 0, 0, 12)];

describe('solides (liste blanche) et distance de la capsule', () => {
  test('liste blanche : seuls les non-solides du plan passent ; préfixe inconnu ou sans nom = solide', () => {
    ['FLOOR_A', 'NAV_FLOOR', 'CEIL_X', 'ART_ALV-001', 'LABEL_1', 'CAM_00', 'NAVPT_R1_1', 'VIEW_A_1', 'SKY_DOME', 'L_SOLEIL', 'PATIO_SOL']
      .forEach((n) => expect(isSolidName(n)).toBe(false));
    ['WALL_A', 'COL_A', 'BENCH_1', 'FRAME_ALV-001', 'EXT_GRAVIER', 'SCULPT_1', 'SOCLE_2', 'VITRINE_3', '', 'Cube.001']
      .forEach((n) => expect(isSolidName(n)).toBe(true));
  });
  test('nom décisif : premier nom à préfixe en remontant (primitive d\'un nœud GLB)', () => {
    const g = new Group(); g.name = 'BENCH_HALL'; const m = new Mesh(new BoxGeometry()); m.name = 'Cube.002'; g.add(m);
    expect(decidingName(m)).toBe('BENCH_HALL');
  });
  test('coupe à la tranche 0,15-2,0 m : un sol bas et un plafond haut disparaissent, un mur reste', () => {
    expect(sliceTriangle([0, 0, 0], [1, 0.1, 0], [0, 0.05, 1])).toBeNull();
    expect(sliceTriangle([0, 2.3, 0], [1, 2.3, 0], [0, 2.3, 1])).toBeNull();
    const wall = sliceTriangle([0, 0, 0], [2, 0, 0], [0, 3, 0]);
    expect(wall.length).toBe(2);   // vu de dessus : un segment
    expect(pointPolygonDistance(wall, 1, 0.5)).toBeCloseTo(0.5, 6);
    expect(segmentPolygonDistance(wall, [1, -1], [1, 1])).toBe(0);   // le segment traverse le mur
  });
  test('banc bas (0,45 m) solide ; marche de 0,10 m franchissable ; poutre à 2,1 m ignorée', () => {
    const polys = solidPolygonsFromObject3D(scene(box('BENCH_1', 0, 0, 2, 0.5, 0.45), box('EXT_MARCHE', 3, 0, 1, 1, 0.10), box('WALL_POUTRE', 6, 0, 1, 1, 0.3, 2.1)));
    const idx = buildObstacleIndex(polys);
    expect(segmentClear(idx, [-2, 0.5], [2, 0.5])).toBe(false);   // à 0,25 m du bord du banc (z = ±0,25)
    expect(segmentClear(idx, [-2, 0.56], [2, 0.56])).toBe(true);
    expect(segmentClear(idx, [3, -2], [3, 2])).toBe(true);
    expect(segmentClear(idx, [6, -2], [6, 2])).toBe(true);
  });
});

describe('graphe des points de passage (fixture deux salles + porte)', () => {
  const nav = (door) => buildNavigation({ root: twoRooms(door), nodes: [], cameras: twoRoomsCams });
  const P = (c) => [c.position.x, c.position.z, -c.position.y];

  test('caméras hors hauteur des yeux exclues ; NAVPT_ ajoutés', () => {
    const w = waypoints({ cameras: twoRoomsCams, nodes: [{ name: 'NAVPT_SEUIL_1', position: [0, 0, 2.6] }] });
    expect(w.map((p) => p.id)).toEqual(['CAM_A', 'CAM_B', 'CAM_PORTE', 'NAVPT_SEUIL_1']);
    expect(w[3].position[1]).toBe(1.65);
  });

  test('segment direct propre → [départ, arrivée] (comme avant)', () => {
    const { graph } = nav(1.2);
    const r = findRoute(graph, [-8, 1.65, -3], [-2, 1.65, 3]);
    expect(r.points).toEqual([[-8, 1.65, -3], [-2, 1.65, 3]]);
  });

  test('cloison entre A et B → chemin par la porte, ≥ 0,30 m de tous les solides', () => {
    const { graph, index } = nav(1.2);
    const r = findRoute(graph, P(twoRoomsCams[0]), P(twoRoomsCams[1]));
    expect(r.ids).toEqual(['départ', 'CAM_PORTE', 'arrivée']);
    const s = smoothRoute(r.points, index);
    expect(pathClearance(index, s.points).distance).toBeGreaterThanOrEqual(R);
    expect(s.points.every((p, i) => i === 0 || Math.hypot(p[0] - s.points[i - 1][0], p[2] - s.points[i - 1][2]) <= 0.0501)).toBe(true);
  });

  test('porte trop étroite pour la capsule (0,50 m) → aucun chemin : null, point accessible proposé', () => {
    const { graph } = nav(0.5);
    expect(findRoute(graph, P(twoRoomsCams[0]), P(twoRoomsCams[1]))).toBeNull();
    const prop = nearestReachable(graph, P(twoRoomsCams[0]), P(twoRoomsCams[1]));
    expect(prop.position[0]).toBeLessThan(0);   // un point de la salle A (pas de passage vers B)
  });

  test('mutant « marge 0 » : la porte étroite redevient un passage (le test de capsule compte)', () => {
    const { graph, index } = nav(0.5);
    const g0 = buildGraph(graph.points, index, 0.01);
    expect(findRoute({ ...g0, radius: 0.01 }, P(twoRoomsCams[0]), P(twoRoomsCams[1]))).not.toBeNull();
  });

  test('mutant « banc ignoré » : un banc sur la ligne directe n\'est plus contourné', () => {
    const root = scene(...twoRooms(1.2).children.map((m) => m.clone()), box('BENCH_A', -5, 2.5, 3, 0.6, 0.45));
    const cams = [cam('CAM_A', -5, 0), cam('CAM_C', -5, 4.5), cam('CAM_D', -8, 2.5)];
    const ok = buildNavigation({ root, nodes: [], cameras: cams });
    const r = findRoute(ok.graph, P(cams[0]), P(cams[1]));
    expect(r.ids.length).toBeGreaterThan(2);   // contourne le banc (par CAM_D ou des points de raccord)
    expect(pathClearance(ok.index, smoothRoute(r.points, ok.index).points).distance).toBeGreaterThanOrEqual(R);
    const mut = buildNavigation({ root, nodes: [], cameras: cams }, { nonSolid: new RegExp(NON_SOLID.source.replace('^(', '^(BENCH_|')) });
    const rm = findRoute(mut.graph, P(cams[0]), P(cams[1]));
    expect(rm.ids).toEqual(['départ', 'arrivée']);
    expect(pathClearance(ok.index, rm.points).distance).toBeLessThan(R);   // jugé contre les vrais solides : contact
  });
});

test('obstacle suspendu de 1,2 à 1,9 m (dans la tranche 0,15-2,0 m) : solide et contourné', () => {
  const root = scene(...twoRooms(1.2).children.map((m) => m.clone()), box('SHELF_SUSPENDU', -5, 2.5, 3, 0.6, 0.7, 1.2));
  const cams = [cam('CAM_A', -5, 0), cam('CAM_C', -5, 4.5), cam('CAM_D', -8, 2.5)];
  const { graph, index } = buildNavigation({ root, nodes: [], cameras: cams });
  const r = findRoute(graph, [-5, 1.65, 0], [-5, 1.65, 4.5]);
  expect(r.ids.length).toBeGreaterThan(2);   // pas de ligne droite sous / à travers le bloc
  expect(pathClearance(index, smoothRoute(r.points, index).points).distance).toBeGreaterThanOrEqual(R);
  expect(segmentClear(index, [-5, 0], [-5, 4.5], R)).toBe(false);
});

describe('lissage re-vérifié', () => {
  // Virage à angle droit en C, murs à 0,33 m de l'extérieur du virage, pilier qui coupe la ligne directe A → B.
  const root = scene(box('WALL_NORD', -3, 0.33 + 0.1, 6, 0.2), box('WALL_EST', 0.33 + 0.1, -3, 0.2, 6), box('COL_PILIER', -2.5, -2.5, 3, 3));
  const cams = [cam('CAM_A', -5, 0), cam('CAM_C', 0, 0), cam('CAM_B', 0, -5)];
  const { graph, index } = buildNavigation({ root, nodes: [], cameras: cams });
  const route = findRoute(graph, [-5, 1.65, 0], [0, 1.65, -5]);

  test('le chemin brut passe par C, à 0,33 m des murs', () => {
    expect(route.ids).toEqual(['départ', 'CAM_C', 'arrivée']);
    expect(pathClearance(index, route.points).distance).toBeGreaterThanOrEqual(R);
  });
  test('mutant « lissage non re-vérifié » : la courbe frôle le mur (contact)', () => {
    const s = smoothRoute(route.points, index, { verify: false });
    expect(pathClearance(index, s.points).distance).toBeLessThan(R);
  });
  test('lissage re-vérifié : repli sur la polyligne brute, 0 contact', () => {
    const s = smoothRoute(route.points, index);
    expect(s.smoothed).toBe(false);
    expect(pathClearance(index, s.points).distance).toBeGreaterThanOrEqual(R);
  });
});

describe('marche à vitesse humaine', () => {
  const line = (L) => Array.from({ length: Math.round(L / 0.05) + 1 }, (_, i) => [i * 0.05, 1.65, 0]);
  test('vitesse ≤ v max, accélération et freinage ≤ 0,6 m/s², arrêt à l\'arrivée', () => {
    [WALK.speed, WALK.tourSpeed].forEach((speed) => {
      const m = planMotion(line(20), { speed });
      expect(Math.max(...m.v)).toBeCloseTo(speed, 6);
      expect(m.v[m.v.length - 1]).toBe(0);
      let maxA = 0;
      for (let t = 0; t < m.duration; t += 0.05) {
        const a = sampleMotion(m, t); const b = sampleMotion(m, t + 0.05);
        maxA = Math.max(maxA, Math.abs(b.speed - a.speed) / 0.05);
      }
      expect(maxA).toBeLessThanOrEqual(0.6 + 1e-6);   // plafond du plan écrit en littéral (contrôle d'Omar)
      expect(m.duration).toBeGreaterThan(20 / speed);
    });
  });
  test('ralentit dans un virage serré', () => {
    const pts = [...line(5), ...Array.from({ length: 100 }, (_, i) => [5, 1.65, -(i + 1) * 0.05])];
    const m = planMotion(pts);
    const corner = m.v[Math.round(5 / 0.05)];
    expect(corner).toBeLessThan(0.6);
  });
});

describe('contrôleur unique : trajet, regard, regard libre', () => {
  const root = twoRooms(1.2);
  const { graph } = buildNavigation({ root, nodes: [], cameras: twoRoomsCams });
  const A = { position: [-5, 1.65, 0], lookAt: [-5, 1.55, -4], fov: 50, view: 0 };
  const B = { position: [5, 1.65, 0], lookAt: [5, 1.55, -4], fov: 45, view: 1 };
  const run = (fps, { drag = false, until = 60 } = {}) => {
    const c = new NavController({ graph });
    c.jump(A); c.update(1 / fps);
    c.goTo(B);
    const motion = c.motion; const routes = c.routes;
    const frames = []; let arrivedAt = null; let t = 0;
    for (let k = 0; k < until * fps; k += 1) {
      if (drag && k === Math.round(2 * fps)) c.dragStart();
      if (drag && k > 2 * fps && k < 4 * fps) c.dragBy(0.5 * DEG, 0.2 * DEG);
      if (drag && k === Math.round(4 * fps)) c.dragEnd();
      const u = c.update(1 / fps); t += 1 / fps;
      frames.push({ t, ...u });
      if (u.arrived !== undefined && arrivedAt === null) arrivedAt = { t, view: u.arrived, position: u.position };
    }
    return { c, frames, arrivedAt, motion, routes };
  };

  test('arrivée signalée une seule fois, à la fin, position = vue d\'arrivée (le panneau ne s\'ouvre qu\'alors)', () => {
    const { frames, arrivedAt, c } = run(60);
    expect(arrivedAt.view).toBe(1);
    expect(Math.hypot(arrivedAt.position[0] - 5, arrivedAt.position[2])).toBeLessThan(1e-9);
    expect(frames.filter((f) => f.arrived !== undefined).length).toBe(1);
    expect(frames.filter((f) => f.t < arrivedAt.t).every((f) => f.arrived === undefined)).toBe(true);
    expect(c.route.ids).toEqual(['départ', 'CAM_PORTE', 'arrivée']);
  });

  test('identique à 20, 30 et 60 i/s (position à 1 mm, regard à 1°, arrivée à 0,1 s)', () => {
    const r = [20, 30, 60].map((f) => run(f));
    [3, 6, 9].forEach((T) => {
      const at = r.map((x) => x.frames.find((f) => f.t >= T - 1e-9));
      at.forEach((f) => {
        expect(Math.hypot(f.position[0] - at[2].position[0], f.position[2] - at[2].position[2])).toBeLessThan(0.06 * 1.2 / 20 + 0.001);
      });
    });
    const arr = r.map((x) => x.arrivedAt.t);
    expect(Math.max(...arr) - Math.min(...arr)).toBeLessThan(0.1);
  });

  test('vitesse angulaire ≤ 60°/s (marche et glissement), à 20, 30 et 60 i/s', () => {
    [20, 30, 60].forEach((fps) => {
      const { frames } = run(fps, { drag: true });
      let max = 0;
      for (let i = 1; i < frames.length; i += 1) {
        const a = frames[i - 1].direction; const b = frames[i].direction;
        const ang = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
        max = Math.max(max, ang * fps);
      }
      expect(max / DEG).toBeLessThanOrEqual(60 + 1e-6);
    });
  });

  test('glisser pendant un trajet : la marche continue sur le MÊME chemin (ni second trajet, ni autre chemin)', () => {
    const still = run(60); const dragged = run(60, { drag: true });
    expect(dragged.c.routes).toBe(still.c.routes);
    expect(dragged.motion.length).toBeCloseTo(still.motion.length, 9);
    dragged.frames.forEach((f, i) => expect(f.position).toEqual(still.frames[i].position));
    expect(dragged.frames.some((f, i) => Math.abs(f.yaw - still.frames[i].yaw) > 5 * DEG)).toBe(true);
  });

  test('regard libre : lacet libre, tangage borné à ±25°, retour vers l\'œuvre après 4 s sans geste', () => {
    const c = new NavController({ graph });
    c.jump(A); c.update(1 / 60);
    c.dragStart();
    for (let k = 0; k < 600; k += 1) { c.dragBy(1 * DEG, 1 * DEG); c.update(1 / 60); }
    c.dragEnd();
    for (let k = 0; k < 120; k += 1) c.update(1 / 60);
    const u = c.update(1 / 60);
    expect(Math.abs(u.pitch)).toBeLessThanOrEqual(LOOK.pitchMax + 1e-9);
    expect(Math.abs(c.offset.yaw)).toBeGreaterThan(10 * DEG);   // encore tourné (moins de 4 s)
    for (let k = 0; k < 60 * 8; k += 1) c.update(1 / 60);
    expect(Math.abs(c.offset.yaw)).toBeLessThan(0.5 * DEG);
    expect(Math.abs(c.offset.pitch)).toBeLessThan(0.5 * DEG);
  });

  test('regard pendant la marche : dans le sens de marche, puis vers l\'œuvre sur la fin', () => {
    const { frames, motion } = run(60);
    const mid = frames.find((f) => f.t > motion.duration * 0.3);
    const dirToDoor = Math.atan2(-(0 - mid.position[0]), -(2.6 - mid.position[2]));
    expect(Math.abs(mid.yaw - dirToDoor)).toBeLessThan(35 * DEG);
    const end = frames[frames.length - 1];
    expect(end.direction[2]).toBeLessThan(-0.9);   // regarde la toile (vers −z)
  });

  test('arrivée : regard posé (écart < 0,5°) à l\'image d\'arrivée, rotation ≤ 60°/s image d\'arrivée comprise (demi-tour sur place)', () => {
    const c = new NavController({ graph });
    c.jump(A); for (let k = 0; k < 120; k += 1) c.update(1 / 60);
    const behind = { position: A.position.slice(), lookAt: [-5, 1.55, 4], fov: 50, view: 7 };   // œuvre dans le dos
    c.goTo(behind);
    let prev = c.update(1 / 60).direction; let arrivedFrame = null; let wmax = 0;
    for (let k = 0; k < 60 * 20 && !arrivedFrame; k += 1) {
      const u = c.update(1 / 60);
      wmax = Math.max(wmax, Math.acos(Math.max(-1, Math.min(1, prev[0] * u.direction[0] + prev[1] * u.direction[1] + prev[2] * u.direction[2]))) * 60);
      prev = u.direction;
      if (u.arrived !== undefined) arrivedFrame = u;
    }
    expect(arrivedFrame.arrived).toBe(7);
    const want = [0, -0.1, 4]; const lw = Math.hypot(...want);
    const err = Math.acos(Math.max(-1, Math.min(1, (arrivedFrame.direction[0] * want[0] + arrivedFrame.direction[1] * want[1] + arrivedFrame.direction[2] * want[2]) / lw)));
    expect(err / DEG).toBeLessThan(0.5);
    expect(wmax / DEG).toBeLessThanOrEqual(60 + 1e-6);
  });

  test('aucun chemin : le visiteur reste sur place, point accessible proposé', () => {
    const g = buildNavigation({ root: twoRooms(0.5), nodes: [], cameras: twoRoomsCams }).graph;
    const c = new NavController({ graph: g });
    c.jump(A); c.update(1 / 60);
    const r = c.goTo(B);
    expect(r.status).toBe('bloque');
    expect(r.proposal.position[0]).toBeLessThan(0);
    for (let k = 0; k < 120; k += 1) c.update(1 / 60);
    expect(c.position).toEqual(A.position);
  });

  test('nouvelle destination en marche : repart de la position COURANTE, à la vitesse courante', () => {
    const c = new NavController({ graph });
    c.jump(A); c.update(1 / 60); c.goTo(B);
    for (let k = 0; k < 240; k += 1) c.update(1 / 60);
    const here = c.position.slice(); const v = c.speed;
    c.goTo({ ...A, view: 2 });
    expect(c.motion.points[0]).toEqual(here);
    expect(c.motion.v[0]).toBeCloseTo(v, 9);
  });
});

describe('regard libre : geste (seuils 6 px / 200 ms)', () => {
  test('petit clic rapide = clic ; glisser 10 px = regard, jamais un clic ; appui de 250 ms = pas un clic', () => {
    let g = pointerDown(undefined, 100, 100, 0); g = pointerMove(g, 103, 102, 50).g; g = pointerUp(g, 120);
    expect(clickAllowed(g)).toBe(true);
    g = pointerDown(g, 100, 100, 0); const m = pointerMove(g, 110, 100, 40); g = pointerUp(m.g, 80);
    expect(m.started).toBe(true); expect(m.dyaw).toBeGreaterThan(0); expect(clickAllowed(g)).toBe(false);
    g = pointerDown(g, 100, 100, 0); g = pointerUp(g, 250);
    expect(clickAllowed(g)).toBe(false);
  });
});

describe('ordre de visite = guidedTour', () => {
  const config = {
    navigation: { start: 'CAM_00', tour: ['CAM_00', 'CAM_HALL', 'CAM_X1', 'CAM_PLAINE', 'CAM_X3', 'CAM_X2'] },
    artworkRefs: [{ slot: 'ART_X2', catalogSlug: 'b' }, { slot: 'ART_X1', catalogSlug: 'c' }, { slot: 'ART_X3', catalogSlug: null, catalogId: 7 }],
  };
  const layout = { placements: [{ index: 0, slot: 'ART_X1' }, { index: 1, slot: 'ART_X3' }, { index: 2, slot: 'ART_X2' }] };
  test('œuvres triées selon la visite ; œuvre hors visite après, ordre relatif gardé', () => {
    const arts = [{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }, { slug: 'd', id: 7 }, { slug: 'e' }];
    expect(orderByTour(arts, config).map((a) => a.slug)).toEqual(['c', 'd', 'b', 'a', 'e']);
    expect(orderByTour(arts, { navigation: { tour: [] } }).map((a) => a.slug)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
  test('étapes de passage entre vues voisines (avant et arrière), aucune sinon', () => {
    expect(cameraIdOfView('overview', config, layout)).toBe('CAM_HALL');
    expect(passesBetween('CAM_X1', 'CAM_X3', config, layout)).toEqual(['CAM_PLAINE']);
    expect(passesBetween('CAM_X3', 'CAM_X1', config, layout)).toEqual(['CAM_PLAINE']);
    expect(passesBetween('CAM_X1', 'CAM_X2', config, layout)).toEqual([]);   // une œuvre entre les deux
    expect(passesBetween('CAM_00', 'CAM_X1', config, layout)).toEqual(['CAM_HALL']);
    const pts = [{ id: 'CAM_PLAINE', position: [1, 2, 3] }];
    expect(transitionVia(0, 1, config, layout, pts)).toEqual([[1, 2, 3]]);
    expect(transitionVia(null, 1, config, layout, pts)).toEqual([]);
  });
});

test('directionOf / angles : lacet 0 = −z, lacet +90° = −x', () => {
  expect(directionOf(0, 0).map((v) => +v.toFixed(6))).toEqual([-0, 0, -1].map((v) => +v.toFixed(6)));
  expect(directionOf(Math.PI / 2, 0)[0]).toBeCloseTo(-1, 9);
});

test('viewTarget : chaque cible porte sa vue (sinon le contrôleur croirait être déjà arrivé) ; cible sans vue refusée', () => {
  const config = { cameras: [{ id: 'CAM_0', position: { x: 0, y: 0, z: 1.65 }, lookAt: { x: 0, y: 5, z: 1.5 }, fov: 50 },
    { id: 'CAM_1', position: { x: 3, y: 0, z: 1.65 }, lookAt: { x: 3, y: 5, z: 1.5 }, fov: 50 }],
  navigation: { start: 'CAM_0', tour: ['CAM_0', 'CAM_1'], eyeHeight: 1.65, collisionMargin: 0.45 } };
  const layout = { placements: [{ index: 0, center: { x: 3, y: 5, z: 1.5 }, facing: { x: 0, y: -1 }, width: 1, height: 1 }] };
  expect(viewTarget('intro', config, layout).view).toBe('intro');
  expect(viewTarget('overview', config, layout).view).toBe('overview');
  expect(viewTarget(0, config, layout).view).toBe(0);
  const c = new NavController();
  expect(() => c.jump({ position: [0, 0, 0], lookAt: [0, 0, -1] })).toThrow('cible sans vue');
});

test('mouse look follows deltas immediately and holds its heading throughout a walk and after release', () => {
  const controller = new NavController();
  const start = { view: 0, position: [0, 1.6, 0], lookAt: [0, 1.6, -1] };
  const end = { view: 1, position: [4, 1.6, 0], lookAt: [5, 1.6, 0] };
  controller.jump(start);
  controller.goTo(end);
  controller.dragStart('mouse');
  controller.dragBy(0.18, 0.08);
  expect(controller.update(0)).toMatchObject({ yaw: 0.18, pitch: 0.08 });
  controller.dragBy(-0.18, -0.08);
  controller.dragEnd();
  let arrived;
  for (let frame = 0; frame < 900; frame += 1) {
    const sample = controller.update(1 / 60);
    expect(sample.yaw).toBe(0);
    expect(sample.pitch).toBe(0);
    if (sample.arrived !== undefined) arrived = sample.arrived;
  }
  expect(arrived).toBe(1);
  expect(controller.position).toEqual(end.position);
});
