import { buildObstacleIndex, solidPolygonsFromObject3D, NON_SOLID, CAPSULE } from './solids';
import { buildGraph, waypoints } from './navGraph';
import { buildGrid, floorPolygonsFromObject3D } from './navGrid';

/**
 * Navigation d'un décor GLB chargé : obstacles (tous les solides de la liste blanche, tranche 0,15-2,0 m) et graphe
 * des points de passage (CAM_* à hauteur des yeux + NAVPT_*), grille de marche (sol NAV_*). Calculé une fois, au chargement.
 * @param glb { root, nodes, cameras } (cameras en repère du JSON, comme config.cameras)
 * @returns {{ index, graph, polygons:number }}
 */
export const buildNavigation = (glb, { eyeHeight = 1.65, radius = CAPSULE.radius, nonSolid = NON_SOLID } = {}) => {
  const polygons = solidPolygonsFromObject3D(glb.root, { nonSolid });
  const index = buildObstacleIndex(polygons);
  const points = waypoints({ cameras: glb.cameras ?? [], nodes: glb.nodes ?? [], eyeHeight });
  const graph = buildGraph(points, index, radius);
  // N1 v2 : grille de marche sur le sol NAV_* (chemins au milieu des passages, sans détour) ; sans NAV_* : graphe seul.
  const floor = floorPolygonsFromObject3D(glb.root);
  graph.grid = floor.length ? buildGrid(index, floor, { radius }) : null;
  return { index, graph, polygons: polygons.length };
};
