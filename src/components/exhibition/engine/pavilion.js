export const PAVILION_FILE = 'pavillon-chene.glb';
export const PAVILION_URL = `${process.env.PUBLIC_URL || ''}/exhibitions/${PAVILION_FILE}`;

const SCENE = {
  kind: 'glb',
  url: PAVILION_URL,
  sha256: 'ce50f151cf34ffb01db10aed2165f616a5aca548b9f67bc1e916748e80defc41',
  bytes: 4393532,
};

// Même pavillon, lumière calculée par Cycles et cuite (scripts/blender/pavillon_realiste.py).
const REALISTIC_FOLDER = `${process.env.PUBLIC_URL || ''}/exhibitions/pavillon-realiste`;
export const REALISTIC_SCENE = {
  kind: 'glb',
  url: `${REALISTIC_FOLDER}/pavillon-realiste.glb`,
  sha256: '279e2351696ec85ff736a553217607c8bbd38b9a819459b5f527d464e803a26d',
  bytes: 5645576,
  maxBytes: 30 * 1024 * 1024,
  timeoutS: 90,
  realistic: {
    parkUrl: `${REALISTIC_FOLDER}/parc.jpg`,
    parkRotation: -1.286,
    parkHeight: 4.5,
    parkRadius: 18,
  },
};

const slots = ['SIGNATURE', '04', '06', '03', '07', '02', '08', '01', '09'];

// Marche libre : la galerie en arc et la cour, jamais l'arrière du bâtiment (repère three : la galerie est vers -Z).
const GALLERY = { court: 7.6, outer: 13.4, halfAngle: 1.11 };
export const pavilionZone = (x, z) => {
  const r = Math.hypot(x, z);
  return r <= GALLERY.court || (r <= GALLERY.outer && Math.abs(Math.atan2(x, -z)) <= GALLERY.halfAngle);
};

export const withBundledPavilion = (config, layout, { realistic = false } = {}) => {
  if (config.sceneKind !== 'Procedural' || layout.left.length || layout.placements.length > slots.length) return config;

  const signature = layout.placements.find(({ role }) => role === 'SIGNATURE') ?? layout.placements[0];
  const placements = [signature, ...layout.placements.filter((placement) => placement !== signature)];
  const decor = realistic ? REALISTIC_SCENE : SCENE;
  return {
    ...config,
    sceneKind: 'Glb',
    walkZone: pavilionZone,
    sceneUrl: decor.url,
    exposureEv: realistic ? 0.7 : config.exposureEv,
    scene: { ...decor, budget: config.scene.budget },
    pavilionArtworkRefs: placements.map(({ artwork }, index) => ({
      slot: `ART_${slots[index]}`,
      catalogId: artwork.id ?? null,
      catalogSlug: artwork.slug,
      role: index === 0 ? 'SIGNATURE' : 'COLLECTION',
      maxWidth: index === 0 ? 1.95 : 1.88,
      maxHeight: 1.72,
    })),
  };
};
