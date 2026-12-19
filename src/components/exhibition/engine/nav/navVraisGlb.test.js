/**
 * @jest-environment node
 */
// N1 « plus de traversée » sur les VRAIS GLB en ligne (Alluvions v7.1 c3d522a15b63, L'Hémicycle L-6 v1.2 1207c4bfbcab)
// et les réponses publiques figées (api-*.json), par la chaîne réelle du moteur (buildEngineModel → glbLayout →
// cameraForView → buildNavigation → NavController).
// Obstacles : TOUS les solides de la liste blanche (bancs, cadres, EXT compris), tranche de 0,15 à 2,0 m.
// Trajet testé : le chemin lissé réellement suivi (échantillons ≤ 5 cm, distance exacte segment / polygone).
// GLB absents (poste sans cerveau) : tests sautés avec un avertissement ; MIMIARTE_CERVEAU = dossier du cerveau.
import fs from 'fs';
import { Raycaster, Vector3, PerspectiveCamera } from 'three';
import path from 'path';
import { glbAvailable, loadExpo as load } from './__testutils__/expo';
import { NavController } from './navController';
import { pathClearance, buildGraph } from './navGraph';
import { NON_SOLID, isSolidName, decidingName, solidPolygonsFromObject3D, buildObstacleIndex } from './solids';
import { transitionVia } from './tour';
import { sampleMotion } from './motion';

// Seuils et liste blanche écrits ICI en littéral (plan v2.3, § 3) : un mutant du code ne peut pas les déplacer.
const R = 0.30;
const TRUTH_NON_SOLID = /^(FLOOR_|NAV_|CEIL_|ART_|LABEL_|CAM_|NAVPT_|VIEW_|SKY_|L_|PATIO_)/;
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
const truth = new Map();
// Obstacles de RÉFÉRENCE (liste blanche littérale, tranche 0,15-2,0 m) : tous les dégagements sont jugés contre eux.
const loadExpo = async (name, opts) => {
  const env = await load(EXPOS[name], opts);
  if (!truth.has(name)) truth.set(name, buildObstacleIndex(solidPolygonsFromObject3D(env.root, { nonSolid: TRUTH_NON_SOLID, bottom: 0.15, top: 2.0 })));
  return { ...env, truthIndex: truth.get(name) };
};
const REPORT = process.env.NAV_REPORT || null;
const report = {};
const have = glbAvailable(EXPOS.alluvions) && glbAvailable(EXPOS.hemicycle);
if (!have) console.warn(`[N1] GLB du cerveau absents (${EXPOS.alluvions.glb}) : tests sur les vrais GLB sautés`);
const maybe = have ? test : test.skip;

// Toutes les paires ordonnées de vues (départ, vue d'ensemble, chaque œuvre).
const pairsOf = (views) => views.flatMap((a) => views.filter((b) => b !== a && b !== 'intro').map((b) => [a, b]));

// Un trajet, comme le moteur le fait : contrôleur posé sur la vue a, nouvelle destination b.
const walk = (env, a, b, { tour = false } = {}) => {
  const c = new NavController({ graph: env.nav.graph });
  c.jump(env.targets[a]);
  const via = transitionVia(a, b, env.config, env.layout, env.nav.graph.points);
  const res = c.goTo(env.targets[b], { via, tour });
  return { c, res, via };
};

const check = (env, mutant = {}) => {
  const graph = mutant.graph ?? env.nav.graph;
  const out = [];
  pairsOf(env.views).forEach(([a, b]) => {
    const c = new NavController({ graph });
    if (mutant.noSmoothCheck) c.smoothVerify = false;
    c.jump(env.targets[a]);
    const via = transitionVia(a, b, env.config, env.layout, graph.points);
    const res = mutant.straight ? (c.route = { points: [env.targets[a].position, env.targets[b].position] }, { status: 'marche' }) : c.goTo(env.targets[b], { via });
    const pts = mutant.straight ? c.route.points : c.route?.points;
    const cl = pts ? pathClearance(env.truthIndex, pts, 1) : null;   // jugé contre les VRAIS solides
    out.push({ a, b, status: res.status, length: c.motion?.length ?? null, clearance: cl && +cl.distance.toFixed(3), near: cl?.name ?? null,
      smoothed: c.route?.smoothed ?? null, ids: c.route?.ids ?? null });
  });
  return out;
};

describe.each(['alluvions', 'hemicycle'])('%s : toutes les paires de vues', (name) => {
  maybe('0 contact (≥ 0,30 m de tous les solides de 0,15 à 2,0 m) et 0 fondu', async () => {
    const env = await loadExpo(name);
    const res = check(env);
    report[name] = { pairs: res.length, polygons: env.nav.polygons, nodes: env.nav.graph.points.map((p) => p.id), results: res };
    const blocked = res.filter((r) => r.status !== 'marche');
    const touching = res.filter((r) => r.clearance === null || r.clearance < R);
    expect(blocked).toEqual([]);
    expect(touching).toEqual([]);
    expect(res.length).toBe((env.views.length - 1) * (env.views.length - 1));
  }, 120000);
});

maybe('Alluvions : ordre des œuvres = guidedTour (flèches, vignettes, « Œuvre k / n »)', async () => {
  const env = await loadExpo('alluvions');
  expect(env.model.artworks.map((a) => a.slug)).toEqual(['alluvions-i', 'embouchure', 'crue', 'ridules', 'etiage', 'bras-mort', 'laisse-de-crue', 'confluence']);
  expect(env.layout.placements.map((p) => p.slot)).toEqual(['ART_ALV-001', 'ART_ALV-004', 'ART_ALV-003', 'ART_ALV-007', 'ART_ALV-005', 'ART_ALV-006', 'ART_ALV-008', 'ART_ALV-002']);
  const env2 = await loadExpo('hemicycle');
  expect(env2.layout.placements.map((p) => p.slot)).toEqual(['ART_SLOT_0', 'ART_SLOT_-1', 'ART_SLOT_-2', 'ART_SLOT_-3', 'ART_SLOT_+2', 'ART_SLOT_+1']);
}, 60000);

// Visite guidée de la page : départ → vue d'ensemble → 0 → … → N−1 → vue d'ensemble, 1,2 m/s.
describe.each(['alluvions', 'hemicycle'])('%s : visite guidée = guidedTour servi', (name) => {
  maybe('passe par chaque étape de la config, dans l\'ordre, sans contact', async () => {
    const env = await loadExpo(name);
    const N = env.layout.placements.length;
    const seq = ['intro', 'overview', ...Array.from({ length: N }, (_, i) => i), 'overview'];
    const c = new NavController({ graph: env.nav.graph });
    c.jump(env.targets.intro);
    const trail = [env.targets.intro.position];
    let prev = 'intro';
    const legs = [];
    seq.slice(1).forEach((v) => {
      const via = transitionVia(prev, v, env.config, env.layout, env.nav.graph.points);
      const r = c.goTo(env.targets[v], { via, tour: true });
      expect(r.status).toBe('marche');
      const cl = pathClearance(env.truthIndex, c.route.points, 1);
      legs.push({ de: prev, vers: v, via: c.route.ids, longueur: +c.motion.length.toFixed(2), duree: +c.motion.duration.toFixed(1), degagement: +cl.distance.toFixed(3) });
      expect(cl.distance).toBeGreaterThanOrEqual(R);
      expect(Math.max(...c.motion.v)).toBeLessThanOrEqual(1.2 + 1e-9);
      // marche jusqu'à l'arrivée (60 i/s)
      let arrived;
      for (let k = 0; k < 60 * 120 && arrived === undefined; k += 1) { const u = c.update(1 / 60); trail.push(u.position); arrived = u.arrived; }
      expect(arrived).toBe(v);
      prev = v;
    });
    // Étapes de la config, dans l'ordre : chaque caméra de la visite (à hauteur des yeux) est atteinte à 5 cm près.
    const tourPts = env.config.navigation.tour.map((id) => env.nav.graph.points.find((p) => p.id === id)).filter(Boolean);
    let from = 0;
    const order = tourPts.map((p) => {
      const k = trail.findIndex((q, i) => i >= from && Math.hypot(q[0] - p.position[0], q[2] - p.position[2]) < 0.05);
      if (k >= 0) from = k;
      return { id: p.id, atteint: k >= 0 };
    });
    report[`${name}-visite`] = { legs, order };
    expect(order.filter((o) => !o.atteint)).toEqual([]);
  }, 120000);
});

maybe('Alluvions : T1 à T6 (trajets fautifs relevés par Adam) rejoués, 0 contact', async () => {
  const env = await loadExpo('alluvions');
  const viewOf = (slot) => env.layout.placements.find((p) => p.slot === slot).index;
  const T = [['ALV-001', 'ALV-006'], ['ALV-006', 'ALV-002'], ['ALV-002', 'ALV-003'], ['ALV-003', 'ALV-004'], ['ALV-004', 'ALV-005'], ['ALV-008', 'ALV-007']];
  const out = T.map(([x, y], k) => {
    const { c, res } = walk(env, viewOf(`ART_${x}`), viewOf(`ART_${y}`), { tour: true });
    const cl = pathClearance(env.truthIndex, c.route.points, 1);
    return { t: `T${k + 1}`, de: x, vers: y, status: res.status, via: c.route.ids, degagement: +cl.distance.toFixed(3) };
  });
  report.T1aT6 = out;
  out.forEach((o) => { expect(o.status).toBe('marche'); expect(o.degagement).toBeGreaterThanOrEqual(R); });
}, 60000);

// Changement de destination en marche, à 10, 30, 50, 70 et 90 % de chaque trajet d'Alluvions, vers chaque autre vue.
maybe('Alluvions : changement de destination à 10/30/50/70/90 %, 0 contact, toujours un chemin', async () => {
  const env = await loadExpo('alluvions');
  const fails = []; let count = 0; let joined = 0;
  pairsOf(env.views).forEach(([a, b]) => {
    [0.1, 0.3, 0.5, 0.7, 0.9].forEach((f) => {
      const { c } = walk(env, a, b);
      const m = c.motion;
      let k = 0;
      while (sampleMotion(m, (k + 1) / 60).s < f * m.length) { c.update(1 / 60); k += 1; }
      c.update(1 / 60);
      const before = c.position.slice();
      env.views.filter((v) => v !== b && v !== 'intro').forEach((d) => {
        const k2 = Object.assign(Object.create(NavController.prototype), c, { position: before.slice(), offset: { ...c.offset }, offsetGoal: { ...c.offsetGoal } });
        const r = k2.goTo(env.targets[d]);
        count += 1;
        if (k2.route?.joined) joined += 1;
        const cl = r.status === 'marche' ? pathClearance(env.truthIndex, k2.route.points, 1) : null;
        const startsHere = r.status === 'marche' && Math.hypot(k2.route.points[0][0] - before[0], k2.route.points[0][2] - before[2]) < 1e-6;
        if (r.status !== 'marche' || cl.distance < R || !startsHere) fails.push({ a, b, f, d, status: r.status, cl: cl?.distance, startsHere });
      });
    });
  });
  report.changementDestination = { essais: count, parLeCheminEnCours: joined, echecs: fails.length };
  expect(fails).toEqual([]);
  expect(count).toBe(pairsOf(env.views).length * 5 * (env.views.length - 2));
}, 600000);

// Œuvre entière visible à l'arrivée : les 4 coins de la face avant du FRAME et les 4 coins de la toile dans le champ
// (16:9 et 4:3), sans solide entre l'œil et chaque coin.
describe.each(['alluvions', 'hemicycle'])('%s : œuvre entière visible à l\'arrivée', (name) => {
  maybe('coins du cadre et de la toile dans le champ, sans obstacle', async () => {
    const env = await loadExpo(name);
    const solids = env.meshes.filter((m) => isSolidName(decidingName(m), TRUTH_NON_SOLID));
    const ray = new Raycaster();
    const out = [];
    env.layout.placements.forEach((p) => {
      const t = env.targets[p.index];
      const frame = env.meshes.filter((m) => m.name === p.slot.replace(/^ART_/, 'FRAME_'));
      // Repère du mur (three) : centre de l'emplacement, droite, haut, face (vers le visiteur).
      const C = new Vector3(p.center.x, p.center.z, -p.center.y);
      const F = new Vector3(p.facing.x, 0, -p.facing.y).normalize();
      const Rt = new Vector3(-p.facing.y, 0, -p.facing.x).normalize();
      const U = new Vector3(0, 1, 0);
      const corners = [];
      if (frame.length) {
        // Face avant du cadre : étendue en largeur et en hauteur, plan le plus avancé vers le visiteur.
        let r0 = Infinity; let r1 = -Infinity; let u0 = Infinity; let u1 = -Infinity; let f1 = -Infinity;
        frame.forEach((m) => { const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 1) {
          const v = new Vector3(a.getX(i), a.getY(i), a.getZ(i)).sub(C);
          r0 = Math.min(r0, v.dot(Rt)); r1 = Math.max(r1, v.dot(Rt)); u0 = Math.min(u0, v.dot(U)); u1 = Math.max(u1, v.dot(U)); f1 = Math.max(f1, v.dot(F));
        } });
        [r0, r1].forEach((r) => [u0, u1].forEach((u) => corners.push(C.clone().addScaledVector(Rt, r).addScaledVector(U, u).addScaledVector(F, f1))));
      }
      // toile (taille réelle de l'accrochage) : 4 coins, 1 cm devant le mur
      [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => corners.push(C.clone().addScaledVector(Rt, sx * p.width / 2).addScaledVector(U, sz * p.height / 2).addScaledVector(F, 0.01))));
      expect(corners.length).toBe(8);
      [16 / 9, 4 / 3].forEach((aspect) => {
        const cam = new PerspectiveCamera(t.fov, aspect, 0.1, 500);
        cam.position.set(...t.position); cam.lookAt(new Vector3(...t.lookAt)); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
        corners.forEach((q, k) => {
          const ndc = q.clone().project(cam);
          const inView = Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 && ndc.z < 1;
          const eye = cam.position.clone(); const d = q.clone().sub(eye);
          ray.set(eye, d.clone().normalize()); ray.far = d.length() - 0.03; ray.near = 0;
          const hit = ray.intersectObjects(solids.filter((m) => !frame.includes(m)), false)[0];
          if (!inView || hit) out.push({ slot: p.slot, aspect: aspect.toFixed(2), coin: k, inView, obstacle: hit?.object.name ?? null });
        });
      });
    });
    report[`${name}-visible`] = { coinsParVue: 8, ecarts: out };
    expect(out).toEqual([]);
  }, 60000);
});

// Mutants : chacun doit être vu par les contrôles ci-dessus (sinon le test ne prouve rien).
describe('mutants (doivent échouer)', () => {
  maybe('marge 0 : des trajets touchent', async () => {
    const env = await loadExpo('alluvions');
    const g0 = buildGraph(env.nav.graph.points, env.nav.index, 0);
    const res = check(env, { graph: { ...g0, radius: 0 } });
    expect(res.filter((r) => r.clearance === null || r.clearance < R).length).toBeGreaterThan(0);
  }, 120000);
  maybe('banc ignoré : des trajets passent à moins de 0,30 m d\'un banc', async () => {
    const mut = new RegExp(`${NON_SOLID.source.replace('^(', '^(BENCH_|')}`);
    const res = [];
    for (const name of ['alluvions', 'hemicycle']) {
      const envMut = await loadExpo(name, { nonSolid: mut });
      const env = await loadExpo(name);
      res.push(...check({ ...envMut, truthIndex: env.truthIndex }, { graph: envMut.nav.graph }));
    }
    const bad = res.filter((r) => r.clearance === null || r.clearance < R);
    report.mutantBanc = { touchent: bad.length, exemples: bad.slice(0, 5) };
    expect(bad.length).toBeGreaterThan(0);
    expect(bad.some((r) => /^BENCH_/.test(r.near ?? ''))).toBe(true);
  }, 240000);
  maybe('ligne droite (Dijkstra retiré) : échec sur les 50 trajets de la nuit au moins', async () => {
    const env = await loadExpo('alluvions');
    const res = check(env, { straight: true });
    const bad = res.filter((r) => r.clearance < R);
    report.mutantLigneDroite = { touchent: bad.length, sur: res.length };
    expect(bad.length).toBeGreaterThanOrEqual(50);
  }, 120000);
});

afterAll(() => { if (REPORT) fs.writeFileSync(REPORT, JSON.stringify(report, null, 1)); });
