// JSON-only imports can use a bundled building until the curator supplies a GLB.
const buildings = new Map([
  ['EXPO-DCA-01', {
    url: (process.env.PUBLIC_URL || '') + '/exhibitions/du-crepuscule-a-l-aube/du-crepuscule-a-l-aube.glb',
    bytes: 2790200,
    sha256: '230abe13aae8cd7ded6764e6f7ad157b53cedc25e450a955f71e6219a4439678',
  }],
  ['EXPO-GDL-01', {
    url: (process.env.PUBLIC_URL || '') + '/exhibitions/les-grottes-de-lumiere/les-grottes-de-lumiere.glb',
    bytes: 138824,
    sha256: '59e4d19785be6b9ff3d7a7018138ec7eed5c262f6e0955b13d428320efcb2641',
  }],
  ['EXPO-JPN-01', {
    url: (process.env.PUBLIC_URL || '') + '/exhibitions/la-feuille-retournee/la-feuille-retournee.glb',
    bytes: 126380,
    sha256: '1c3bae6d4cbab394a51f73b4054c99716ca170e4821993aa0caa18f19ffef5e1',
  }],
  ['EXPO-PT-01', {
    url: (process.env.PUBLIC_URL || '') + '/exhibitions/le-paysage-traverse/le-paysage-traverse.glb',
    bytes: 165216,
    sha256: '1f77b883264009abfb5dac1cc3f76bfacbf6960928522ace5d321e430149a73b',
  }],
  ['EXPO-SER-01', {
    url: (process.env.PUBLIC_URL || '') + '/exhibitions/la-serre/la-serre.glb',
    bytes: 879204,
    sha256: '20a49f43a813a3b2e610921332b219af9a3d95b64bfd6a30a5d789d804ad1588',
  }],
  ['EXPO-BAL-01', {
    url: (process.env.PUBLIC_URL || '') + '/exhibitions/apres-le-bal/apres-le-bal.glb',
    bytes: 218932,
    sha256: 'f1d9c17af3bc8218a3cdbda0f5ccaabcacc6fcd6ec230cd5ebf380d9c264308a',
  }],
  ['EXPO-BPR-01', {
    url: (process.env.PUBLIC_URL || '') + '/exhibitions/basse-pression/basse-pression.glb',
    bytes: 44388,
    sha256: '5e01fdf05d557f9cd54e66f8bd2db1583155b232774bd458ee79c620b28cf31f',
  }],
  ['EXPO-HBL-01', {
    url: (process.env.PUBLIC_URL || '') + '/exhibitions/heure-blanche/heure-blanche.glb',
    bytes: 980348,
    sha256: 'a533f7aa8fccdc6b22ce7d039cc8214211f3b3258764548db4b3b01f44a55d2f',
  }],
  ['EXPO-ALV-01', {
    url: (process.env.PUBLIC_URL || '') + '/exhibitions/alluvions-c3d522.glb',
    bytes: 5979728,
    sha256: 'c3d522a15b63ed0cdac3ce0345f11fe46b1ce4c046f5837306f3c67598287036',
  }],
]);

export function resolveBundledGallery(exhibition, config) {
  const building = buildings.get(exhibition?.code);
  if (!building || config.sceneKind !== 'Procedural' || exhibition.sceneUrl
      || exhibition.scene?.kind?.toLowerCase() === 'glb') return config;
  return { ...config, sceneKind: 'Glb', sceneUrl: building.url,
    scene: { ...config.scene, ...building, kind: 'glb' } };
}
