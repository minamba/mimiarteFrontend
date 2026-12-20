export const PAVILION_FILE = 'pavillon-chene.glb';
export const PAVILION_URL = `${process.env.PUBLIC_URL || ''}/exhibitions/${PAVILION_FILE}`;

const SCENE = {
  kind: 'glb',
  url: PAVILION_URL,
  sha256: 'ce50f151cf34ffb01db10aed2165f616a5aca548b9f67bc1e916748e80defc41',
  bytes: 4393532,
};

const slots = ['SIGNATURE', '04', '06', '03', '07', '02', '08', '01', '09'];

export const withBundledPavilion = (config, layout) => {
  if (config.sceneKind !== 'Procedural' || layout.left.length || layout.placements.length > slots.length) return config;

  const signature = layout.placements.find(({ role }) => role === 'SIGNATURE') ?? layout.placements[0];
  const placements = [signature, ...layout.placements.filter((placement) => placement !== signature)];
  return {
    ...config,
    sceneKind: 'Glb',
    sceneUrl: PAVILION_URL,
    scene: { ...SCENE, budget: config.scene.budget },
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
