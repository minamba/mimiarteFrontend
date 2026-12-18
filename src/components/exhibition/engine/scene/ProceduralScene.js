import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Matrix4, PlaneGeometry } from 'three';
import { createDecorMaterials } from '../materials';

// Décor procédural (niveau 0) : une salle en arc construite depuis la géométrie de la configuration.
// Module de travée (facette, pilier, nervure, sol, plafond, vitrage) bâti UNE fois dans le repère d'une travée
// tournée vers le nord, puis répété par rotation (InstancedMesh) : un appel de dessin par pièce, quel que soit le mode.
// Travée 0 : niche ; travées sans œuvre : alcôves avec banc ; murs de fin aux extrémités du mode.
// Repère three : Y vers le haut, nord = −Z ; une travée à l'azimut a est tournée de −a autour de Y. Mètres.
//
// Interface commune des décors : { config, layout, palette, quality, onReady }.

const rad = (deg) => (deg * Math.PI) / 180;

// Plafond rampant : hauteur à la distance r du centre (mur d'accrochage → vitrage).
export const ceilingAt = (g, r) => g.ceilingArtWall + ((g.ceilingGlass - g.ceilingArtWall) * (g.artWallApothem - r)) / (g.artWallApothem - g.glassApothem);

// Quadrilatère (4 sommets [x, y, z]) en deux triangles.
const quad = (a, b, c, d) => {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  geo.computeVertexNormals();
  return geo;
};

// Géométries du module de travée (azimut 0). Toutes les dimensions viennent de la configuration.
export const bayModule = (g) => {
  const half = Math.tan(rad(g.bayAngleDeg / 2));
  const A = g.artWallApothem;
  const G = g.glassApothem;
  const E = g.eaveApothem;
  const wA = A * half;
  const wG = G * half;
  const wE = E * half;
  const facet = new BoxGeometry(2 * wA, g.ceilingArtWall, g.wallThickness).translate(0, g.ceilingArtWall / 2, -(A + g.wallThickness / 2));
  const floor = quad([-wG, 0, -G], [wG, 0, -G], [wA, 0, -A], [-wA, 0, -A]);
  const ceiling = quad([-wA, g.ceilingArtWall, -A], [wA, g.ceilingArtWall, -A], [wG, g.ceilingGlass, -G], [-wG, g.ceilingGlass, -G]);
  const eaveY = ceilingAt(g, E) + 0.07;
  const eave = quad([-wE, eaveY, -E], [wE, eaveY, -E], [wG, g.ceilingGlass + 0.05, -G], [-wG, g.ceilingGlass + 0.05, -G]);
  const glass = new PlaneGeometry(2 * wG, g.ceilingGlass).translate(0, g.ceilingGlass / 2, -G);
  const transom = new BoxGeometry(2 * wG, g.mullionWidth, 0.3).translate(0, g.transomHeight, -G);
  return { facet, floor, ceiling, eave, glass, transom };
};

// Pièces posées aux limites de travées (azimut 0 = limite) : pilier, nervure, meneau.
export const boundaryModule = (g) => {
  const A = g.artWallApothem;
  const E = g.eaveApothem;
  const G = g.glassApothem;
  const pier = new BoxGeometry(g.pierWidth, g.ceilingArtWall, g.pierProjection).translate(0, g.ceilingArtWall / 2, -(A - g.pierProjection / 2));
  const length = A - E;
  const slope = Math.atan((g.ceilingGlass - g.ceilingArtWall) / (A - G));
  const mid = (A + E) / 2;
  const rib = new BoxGeometry(g.ribWidth, g.ribDepth, length / Math.cos(slope))
    .rotateX(-slope)
    .translate(0, ceilingAt(g, mid) - g.ribDepth / 2, -mid);
  const mullion = new BoxGeometry(g.mullionWidth, g.ceilingGlass, 0.3).translate(0, g.ceilingGlass / 2, -G);
  return { pier, rib, mullion };
};

// Matrices de rotation autour de Y pour une liste d'azimuts (degrés).
export const rotations = (azimuths) => azimuths.map((a) => new Matrix4().makeRotationY(-rad(a)));

const Instanced = ({ geometry, material, matrices }) => {
  const ref = useRef(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    matrices.forEach((m, i) => ref.current.setMatrixAt(i, m));
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [matrices]);
  if (!matrices.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, matrices.length]} frustumCulled={false} />;
};

// Renfoncement (niche ou alcôve) dans la facette d'une travée : fond, joues, plafond, sol, et facette autour.
const Recess = ({ g, azimuth, width, depth, height, materials, back, children }) => {
  const A = g.artWallApothem;
  const t = g.wallThickness;
  const facetW = 2 * A * Math.tan(rad(g.bayAngleDeg / 2));
  const sideW = Math.max(0, (facetW - width) / 2);
  const topH = g.ceilingArtWall - height;
  return (
    <group rotation={[0, -rad(azimuth), 0]}>
      {/* fond */}
      <mesh position={[0, height / 2, -(A + depth + t / 2)]} material={back}><boxGeometry args={[width, height, t]} /></mesh>
      {/* joues */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (width / 2 + t / 4), height / 2, -(A + depth / 2)]} material={back}>
          <boxGeometry args={[t / 2, height, depth]} />
        </mesh>
      ))}
      {/* plafond et sol du renfoncement */}
      <mesh position={[0, height, -(A + depth / 2)]} rotation={[Math.PI / 2, 0, 0]} material={materials.ceiling}>
        <planeGeometry args={[width, depth]} />
      </mesh>
      <mesh position={[0, 0.001, -(A + depth / 2)]} rotation={[-Math.PI / 2, 0, 0]} material={materials.floor}>
        <planeGeometry args={[width, depth]} />
      </mesh>
      {/* facette autour de l'ouverture */}
      {sideW > 0.01 && [-1, 1].map((s) => (
        <mesh key={`s${s}`} position={[s * (width / 2 + sideW / 2), g.ceilingArtWall / 2, -(A + t / 2)]} material={materials.plaster}>
          <boxGeometry args={[sideW, g.ceilingArtWall, t]} />
        </mesh>
      ))}
      {topH > 0.01 && (
        <mesh position={[0, height + topH / 2, -(A + t / 2)]} material={materials.plaster}>
          <boxGeometry args={[width, topH, t]} />
        </mesh>
      )}
      {children}
    </group>
  );
};

// Alcôve-banc : renfoncement bas, banc en bois encastré, fente verticale de jour.
const Alcove = ({ g, azimuth, materials }) => {
  const a = g.alcove;
  const A = g.artWallApothem;
  return (
    <Recess g={g} azimuth={azimuth} width={a.width} depth={a.depth} height={a.height} materials={materials} back={materials.plaster}>
      <mesh position={[0, a.benchHeight / 2, -(A + a.depth - a.benchDepth / 2)]} material={materials.wood}>
        <boxGeometry args={[a.width - 0.02, a.benchHeight, a.benchDepth]} />
      </mesh>
      <mesh position={[0, a.slitSill + a.slitHeight / 2, -(A + a.depth) + 0.005]} material={materials.slit}>
        <planeGeometry args={[a.slitWidth, a.slitHeight]} />
      </mesh>
    </Recess>
  );
};

// Murs de fin (radiaux) aux extrémités du mode, avec leur fente de jour.
const EndWall = ({ g, azimuth, materials }) => {
  const inner = g.glassApothem;
  const outer = g.artWallApothem + g.wallThickness;
  const length = outer - inner;
  const mid = (outer + inner) / 2;
  return (
    <group rotation={[0, -rad(azimuth), 0]}>
      <mesh position={[0, g.ceilingGlass / 2, -mid]} material={materials.plaster}>
        <boxGeometry args={[g.wallThickness, g.ceilingGlass, length]} />
      </mesh>
    </group>
  );
};

const ProceduralScene = ({ config, layout, palette, quality, onReady }) => {
  const g = config.geometry;
  const low = Boolean(quality?.low);
  const materials = useMemo(() => createDecorMaterials(palette, { low }), [palette, low]);
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);

  const geo = useMemo(() => ({ ...bayModule(g), ...boundaryModule(g) }), [g]);
  useEffect(() => () => Object.values(geo).forEach((x) => x.dispose()), [geo]);

  const theta = g.bayAngleDeg;
  const bays = layout.bays;
  const h = bays.length ? Math.max(...bays.map(Math.abs)) : 0;
  const recessed = new Set([0, ...layout.alcoves]);

  const m = useMemo(() => {
    const all = rotations(bays.map((k) => k * theta));
    const facets = rotations(bays.filter((k) => !recessed.has(k)).map((k) => k * theta));
    const inner = [];
    for (let b = -h + 0.5; b <= h - 0.5 + 1e-9; b += 1) inner.push(b * theta);
    const edges = [];
    for (let b = -h - 0.5; b <= h + 0.5 + 1e-9; b += 1) edges.push(b * theta);
    return { all, facets, piers: rotations(inner), ribs: rotations(edges) };
  }, [bays.join(','), layout.alcoves.join(','), theta, h]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Le décor est prêt dès le premier rendu : les toiles peuvent commencer à se charger.
  useEffect(() => { onReady?.(); }, [onReady]);

  const endAz = (h + 0.5) * theta;
  const ground = 6 * g.artWallApothem;
  return (
    <group name="decor">
      <Instanced geometry={geo.facet} material={materials.plaster} matrices={m.facets} />
      <Instanced geometry={geo.floor} material={materials.floor} matrices={m.all} />
      <Instanced geometry={geo.ceiling} material={materials.ceiling} matrices={m.all} />
      <Instanced geometry={geo.eave} material={materials.wood} matrices={m.all} />
      <Instanced geometry={geo.glass} material={materials.glass} matrices={m.all} />
      <Instanced geometry={geo.transom} material={materials.wood} matrices={m.all} />
      <Instanced geometry={geo.pier} material={materials.plaster} matrices={m.piers} />
      <Instanced geometry={geo.rib} material={materials.wood} matrices={m.ribs} />
      <Instanced geometry={geo.mullion} material={materials.wood} matrices={m.ribs} />

      {bays.includes(0) && (
        <Recess g={g} azimuth={0} width={g.nicheWidth} depth={g.nicheDepth} height={g.ceilingArtWall} materials={materials} back={materials.niche} />
      )}
      {layout.alcoves.map((k) => <Alcove key={k} g={g} azimuth={k * theta} materials={materials} />)}
      {bays.length > 0 && [-endAz, endAz].map((a) => <EndWall key={a} g={g} azimuth={a} materials={materials} />)}

      {/* jardin et terrain */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]} material={materials.gravel}>
        <circleGeometry args={[g.gardenRadius, low ? 32 : 64]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} material={materials.ground}>
        <planeGeometry args={[ground, ground]} />
      </mesh>
    </group>
  );
};

export default ProceduralScene;
