/**
 * @jest-environment node
 */
// N1 v2 : réglages d'Issa sur géométrie de synthèse (rapides, sans GLB). Mesures sur les vrais GLB : navConfort.test.js.
import { BoxGeometry, Group, Mesh } from 'three';
import { buildNavigation } from './buildNavigation';
import { NavController } from './navController';
import { pathClearance } from './navGraph';

const DEG = Math.PI / 180;
const box = (name, x, z, sx, sz, h = 3, y0 = 0) => { const m = new Mesh(new BoxGeometry(sx, h, sz)); m.position.set(x, y0 + h / 2, z); m.name = name; return m; };
const scene = (...ms) => { const g = new Group(); ms.forEach((m) => g.add(m)); g.updateMatrixWorld(true); return g; };
const cam = (id, x, z, y = 1.65) => ({ id, position: { x, y: -z, z: y } });

// Deux salles séparées par une cloison en x = 0, porte de 2,0 m centrée en z = 0 ; sol de marche NAV_FLOOR.
const rooms = () => scene(
  box('WALL_CLOISON_SUD', 0, -3, 0.2, 4), box('WALL_CLOISON_NORD', 0, 3, 0.2, 4),
  box('WALL_N', 0, 5.1, 20.4, 0.2), box('WALL_S', 0, -5.1, 20.4, 0.2), box('WALL_O', -10.1, 0, 0.2, 10.4), box('WALL_E', 10.1, 0, 0.2, 10.4),
  box('NAV_FLOOR', 0, 0, 20, 10, 0.01),
);
const cams = [cam('CAM_A', -5, -0.9), cam('CAM_B', 5, -0.9)];
const A = { position: [-5, 1.65, -0.9], lookAt: [-5, 1.55, -5], fov: 50, view: 0 };   // œuvre sur le mur sud
const B = { position: [5, 1.65, -0.9], lookAt: [5, 1.55, -5], fov: 50, view: 1 };   // œuvre sur le mur sud
// La ligne droite A → B passe à 0,1 m du jambage sud (z = −1,0) : la capsule l'interdit ; le chemin doit monter vers le milieu.

const run = (fps) => {
  const { graph } = buildNavigation({ root: rooms(), nodes: [], cameras: cams });
  const c = new NavController({ graph });
  c.jump(A); for (let k = 0; k < fps; k += 1) c.update(1 / fps);
  const yaw0 = c.yaw; c.goTo(B);
  const f = []; let t = 0; let arrived;
  for (let k = 0; k < 60 * fps && arrived === undefined; k += 1) { const u = c.update(1 / fps); t += 1 / fps; f.push({ t, yaw: u.yaw }); arrived = u.arrived; }
  return { c, f, yaw0, arrived, graph };
};

test('rotation du regard de marche ≤ 40°/s, accélération angulaire ≤ 62°/s², à 30 et 60 i/s ; arrivée sans à-coup', () => {
  [30, 60].forEach((fps) => {
    const { f, arrived } = run(fps);
    expect(arrived).toBe(1);
    let wmax = 0; let amax = 0; let wp = null;
    for (let i = 1; i < f.length; i += 1) {
      const w = Math.atan2(Math.sin(f[i].yaw - f[i - 1].yaw), Math.cos(f[i].yaw - f[i - 1].yaw)) * fps;
      wmax = Math.max(wmax, Math.abs(w)); if (wp !== null) amax = Math.max(amax, Math.abs(w - wp) * fps); wp = w;
    }
    expect(wmax / DEG).toBeLessThanOrEqual(40);
    expect(amax / DEG).toBeLessThanOrEqual(62);
  });
});

test('départ d\'une œuvre : le regard y reste (≤ 1° pendant les 0,5 premières secondes), puis tourne progressivement', () => {
  const { f, yaw0 } = run(60);
  const early = f.filter((x) => x.t <= 0.5).map((x) => Math.abs(Math.atan2(Math.sin(x.yaw - yaw0), Math.cos(x.yaw - yaw0))));
  expect(Math.max(...early) / DEG).toBeLessThanOrEqual(1);
  const later = f.find((x) => x.t >= 2.5);
  expect(Math.abs(Math.atan2(Math.sin(later.yaw - yaw0), Math.cos(later.yaw - yaw0))) / DEG).toBeGreaterThan(10);
});

test('chemin au milieu de la porte de 2 m : ≥ 0,6 m des jambages (la ligne droite les raserait)', () => {
  const { c, graph } = run(60);
  const inDoor = c.route.points.filter((p) => Math.abs(p[0]) < 0.4);
  expect(inDoor.length).toBeGreaterThan(0);
  expect(pathClearance(graph.index, inDoor, 1).distance).toBeGreaterThanOrEqual(0.6);
});
