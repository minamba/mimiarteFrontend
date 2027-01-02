// Salles en version réaliste (lumière cuite, scripts/blender/salles/*.py), affichées par défaut sur ordinateur.
// Empreintes et poids : écrits par scripts/blender/salles/alleger.py dans realisticRooms.json.
import files from './realisticRooms.json';

const folder = (process.env.PUBLIC_URL || '') + '/exhibitions';

// park : paysage derrière les vitres (rotation en radians, hauteur de prise de vue, rayon, altitude du terrain).
const rooms = {
  'EXPO-PT-01': { folder: 'le-paysage-traverse', exposureEv: 0.7, probe: [1, 1.5, 0], park: { height: 14, radius: 90, level: -12.4 } },
  'EXPO-BPR-01': { folder: 'basse-pression', exposureEv: 1.15, probe: [0, 1.5, 0], park: { height: 10, radius: 90, level: -8 } },
  'EXPO-JPN-01': { folder: 'la-feuille-retournee', exposureEv: 0.7, probe: [0, 1.5, 6], park: { height: 4, radius: 80, level: -0.15 } },
  'EXPO-HBL-01': { folder: 'heure-blanche', exposureEv: 0.7, probe: [0, 1.5, 0], lamps: 0.5, park: { height: 6, radius: 90, level: -1 } },
  'EXPO-DCA-01': { folder: 'du-crepuscule-a-l-aube', exposureEv: 0.7, probe: [0, 1.5, -4], background: '#0a0d1a' },
  'EXPO-ALV-01': { folder: 'ce-que-l-eau-laisse', exposureEv: 0.7, probe: [0, 1.5, 0], park: { height: 6, radius: 90, level: -0.6 } },
  'EXPO-GDL-01': { folder: 'les-grottes-de-lumiere', exposureEv: 0.7, probe: [0, 1.5, -4], park: { height: 6, radius: 90, level: -1 } },
  'EXPO-BAL-01': { folder: 'apres-le-bal', exposureEv: 0.7, probe: [0, 1.5, 0], park: { height: 8, radius: 90, level: -5 } },
  'EXPO-SER-01': { folder: 'la-serre', exposureEv: 0.7, probe: [-1, 1.5, 0], lamps: 0.6, park: { height: 4, radius: 80, level: -0.15 } },
};

/** Configuration réaliste d'une salle, ou la configuration d'origine si elle n'en a pas. */
export const withRealisticRoom = (code, config) => {
  const room = rooms[code];
  const file = files[code];
  if (!room || !file) return config;
  const base = `${folder}/${room.folder}`;
  return {
    ...config,
    sceneKind: 'Glb',
    sceneUrl: `${base}/realiste.glb`,
    exposureEv: room.exposureEv,
    scene: {
      kind: 'glb',
      url: `${base}/realiste.glb`,
      sha256: file.sha256,
      bytes: file.bytes,
      maxBytes: 30 * 1024 * 1024,
      timeoutS: 90,
      budget: config.scene?.budget,
      realistic: {
        parkUrl: room.park ? `${base}/parc.jpg` : null,
        parkRotation: file.parkRotation ?? 0,
        parkHeight: room.park?.height,
        parkRadius: room.park?.radius,
        parkLevel: room.park?.level,
        probe: room.probe,
        mirrorHeight: room.mirrorHeight ?? 0,
        background: room.background,
        lamps: room.lamps ?? 1,   // part des spots d'œuvre ; plus faible dans les salles éclairées par le jour seul
      },
    },
  };
};
