import {
  AlwaysStencilFunc, CircleGeometry, ClampToEdgeWrapping, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, NotEqualStencilFunc, ReplaceStencilOp,
  ImageBitmapLoader, PerspectiveCamera, PlaneGeometry, PMREMGenerator, ShaderMaterial, SRGBColorSpace, Texture, Vector3,
} from 'three';
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { createLamps, patchLamps } from '../pictureLamps';
import { LIGHTMAP_INTENSITY_KEY, LIGHTMAP_KEY } from './glbPrepare';
import { insetAllLight } from './lightEdges';
import { closeSeams, keepLightInside } from './seams';
import { installSpots } from './trackSpots';

// Décor réaliste (scripts/blender/pavillon_realiste.py) : la lumière du soleil, du ciel et ses rebonds ont été
// calculés par Cycles et cuits dans des lightmaps. Le navigateur n'ajoute que ce qui dépend du point de vue :
// reflets sur la pierre, le bois et les vitres, et le parc photographié autour du pavillon.
export const REALISTIC_MARKER = 'RENDER_REALISTE';

// Lumière enregistrée / plage (RANGE du script). Le rendu diffus de three divise par pi, d'où le facteur pi.
const DEFAULT_RANGE = 6;
const lightScale = (material) => Math.PI * (Number(material.userData?.[LIGHTMAP_INTENSITY_KEY]) || DEFAULT_RANGE);

// Toute la lumière étant cuite, murs, bois et gravier sont de simples images (MeshBasicMaterial) : presque gratuits
// pour la carte graphique, même modeste. Seuls la pierre et les vitres ajoutent un reflet, le plus court possible.
const toBaked = (material, lightMap) => {
  const baked = new MeshBasicMaterial({ map: material.map, color: material.color, side: material.side, alphaTest: material.alphaTest });
  baked.name = material.name;
  baked.userData = material.userData;
  const glow = (material.emissiveIntensity ?? 1) * Math.max(...(material.emissive?.toArray() ?? [0]));
  if (glow > 0.05) {   // verre dépoli, lentille des spots : leur propre lumière
    if (material.emissiveMap) baked.map = material.emissiveMap;   // verre coloré, vitrail
    baked.color.copy(material.emissive).multiplyScalar(material.emissiveIntensity ?? 1);
    return baked;
  }
  baked.lightMap = lightMap;
  baked.lightMapIntensity = lightScale(material);
  return baked;
};

// Feuillages : la lumière cuite est portée par les sommets (couleurs, même plage que les lightmaps).
const VERTEX_LIGHT_KEY = 'mimiarte_sommets';
const toVertexLit = (material) => {
  const lit = new MeshBasicMaterial({
    map: material.map, side: DoubleSide, alphaTest: material.alphaTest, vertexColors: true,
  });
  lit.color.copy(material.color).multiplyScalar(Number(material.userData[VERTEX_LIGHT_KEY]) || DEFAULT_RANGE);
  lit.name = material.name;
  lit.userData = material.userData;
  return lit;
};

// Sol ciré ou eau : image de la salle vue de dessous, floutée, plus forte en vision rasante.
// Force et ondulation par matière (extras du GLB) ; sans indication, le groupe du sol est ciré.
const GLOSS_KEY = 'mimiarte_reflet';
const RIPPLE_KEY = 'mimiarte_onde';
const glossOf = (material, lightmap) => material.userData?.[GLOSS_KEY] ?? (lightmap === 'LM_SOL' ? 1 : 0);

const patchStone = (material, shared) => {
  const uniforms = {
    ...shared,
    mirrorGloss: { value: glossOf(material, 'LM_SOL') },
    mirrorRipple: { value: Number(material.userData?.[RIPPLE_KEY]) || 0 },
  };
  const { onBeforeCompile } = material;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile?.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 mirrorMatrix;\nvarying vec4 vMirror;\nvarying vec3 vStone;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 stonePosition = modelMatrix * vec4( transformed, 1.0 );
        vStone = stonePosition.xyz;
        vMirror = mirrorMatrix * stonePosition;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D mirrorMap;\nuniform float mirrorStrength;\nuniform float mirrorGloss;\nuniform float mirrorRipple;\nvarying vec4 vMirror;\nvarying vec3 vStone;')
      .replace('#include <opaque_fragment>', `
        if ( mirrorStrength > 0.0 ) {
          vec3 toEye = normalize( cameraPosition - vStone );
          float sheen = mirrorStrength * mirrorGloss * ( 0.045 + 0.42 * pow( 1.0 - clamp( toEye.y, 0.0, 1.0 ), 4.0 ) );
          vec2 mirrorUv = vMirror.xy / vMirror.w;
          if ( mirrorRipple > 0.0 ) {
            vec2 p = vStone.xz;
            mirrorUv += mirrorRipple * vec2( sin( p.x * 7.0 + 2.0 * sin( p.y * 3.1 ) ) + 0.5 * sin( p.y * 17.0 + p.x * 5.0 ),
              sin( p.y * 9.0 + 2.0 * sin( p.x * 2.7 ) ) + 0.5 * sin( p.x * 19.0 - p.y * 6.0 ) );
          }
          vec2 spread = vec2( 0.004, 0.009 );
          vec4 mirrored = textureLod( mirrorMap, mirrorUv + spread * vec2( 0.5, 1.0 ), 1.6 )
            + textureLod( mirrorMap, mirrorUv + spread * vec2( -1.0, 0.5 ), 1.6 )
            + textureLod( mirrorMap, mirrorUv + spread * vec2( -0.5, -1.0 ), 1.6 )
            + textureLod( mirrorMap, mirrorUv + spread * vec2( 1.0, -0.5 ), 1.6 );
          outgoingLight = mix( outgoingLight, min( mirrored.rgb / max( mirrored.a, 0.05 ), vec3( 4.0 ) ), min( sheen, 0.92 ) * smoothstep( 0.0, 0.4, mirrored.a ) );
        }
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `${key}|mimiarte-pierre-4`;
};

// Le reflet du sol est flou : au pied d'un mur, il mêlait ce qu'on verrait dehors, derrière le mur (liseré de ciel).
// Dans l'image du reflet, tout ce qui est hors du sol est donc effacé (alpha 0), puis ignoré par la moyenne.
const createMirrorMask = (level) => {
  const flat = `
    void main() {
      vec4 world = modelMatrix * vec4( position, 1.0 );
      world.y = ${level.toFixed(4)};
      gl_Position = projectionMatrix * viewMatrix * world;
    }`;
  const empty = 'void main() { gl_FragColor = vec4( 0.0 ); }';
  const inside = new ShaderMaterial({
    vertexShader: flat, fragmentShader: empty, side: DoubleSide, colorWrite: false, depthWrite: false, depthTest: false,
    stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp,
  });
  const outside = new Mesh(new CircleGeometry(300, 24).rotateX(-Math.PI / 2), new ShaderMaterial({
    vertexShader: flat, fragmentShader: empty, side: DoubleSide, stencilWrite: true, stencilRef: 1, stencilFunc: NotEqualStencilFunc,
  }));
  outside.name = 'HORS_SOL';
  outside.renderOrder = -999;
  outside.frustumCulled = false;
  outside.visible = false;
  outside.raycast = () => {};
  return { inside, outside, dispose: () => { inside.dispose(); outside.geometry.dispose(); outside.material.dispose(); } };
};

// Vitre : presque invisible de face, reflet du parc en vision rasante (une seule lecture du panorama).
const createGlass = (park, settings) => new ShaderMaterial({
  transparent: true, depthWrite: false, side: DoubleSide, forceSinglePass: true,
  uniforms: {
    park: { value: park }, turn: { value: settings.parkRotation }, level: { value: DEFAULT_RANGE * 0.8 },
  },
  vertexShader: `
    varying vec3 vWorld; varying vec3 vFace;
    void main() {
      vec4 world = modelMatrix * vec4( position, 1.0 );
      vWorld = world.xyz;
      vFace = mat3( modelMatrix ) * normal;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: `
    uniform sampler2D park; uniform float turn; uniform float level;
    varying vec3 vWorld; varying vec3 vFace;
    void main() {
      vec3 ray = normalize( vWorld - cameraPosition );
      vec3 face = normalize( vFace );
      float facing = abs( dot( ray, face ) );
      vec3 r = reflect( ray, face );
      float c = cos( turn ), s = sin( turn );
      r = vec3( c * r.x - s * r.z, r.y, s * r.x + c * r.z );
      vec2 uv = vec2( atan( r.z, r.x ) * 0.15915494 + 0.5, asin( clamp( r.y, -1.0, 1.0 ) ) * 0.31830989 + 0.5 );
      gl_FragColor = vec4( textureLod( park, uv, 1.5 ).rgb * level, 0.018 + 0.7 * pow( 1.0 - facing, 5.0 ) );
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** Remplace les matériaux du GLB par leur version à lumière cuite ; fonction sans GPU, testable. */
export const applyBakedLight = (root, lightmaps) => {
  const stone = new Set();
  const missing = new Set();
  const glassMeshes = [];
  const replaced = new Map();
  root.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = false;
    object.receiveShadow = false;
    if (/^(NAV_|COL_)/.test(object.name)) {
      object.visible = false;
      [object.material].flat().forEach((m) => { m.side = DoubleSide; });
      return;
    }
    const { material } = object;
    if (material.transparent) { glassMeshes.push(object); return; }
    if (material.userData?.[VERTEX_LIGHT_KEY]) {
      if (!replaced.has(material)) replaced.set(material, toVertexLit(material));
      object.material = replaced.get(material);
      return;
    }
    const name = material.userData?.[LIGHTMAP_KEY];
    if (!name) return;
    const map = lightmaps.get(name);
    if (map && map.minFilter !== LinearFilter) {   // à distance, les réductions mêlaient la lumière de murs voisins dans l'image
      map.generateMipmaps = false;
      map.wrapS = map.wrapT = ClampToEdgeWrapping;   // un mur au bord de l'image ne lit pas la lumière du bord opposé
      map.minFilter = LinearFilter;
      map.needsUpdate = true;
    }
    if (!map) { missing.add(name); return; }
    if (object.name.startsWith('FLOOR_Sous_couche')) {   // mortier sous les dalles : hors de la zone cuite
      object.material = new MeshBasicMaterial({ color: material.color });
      return;
    }
    map.channel = 1;
    map.colorSpace = SRGBColorSpace;
    if (!replaced.has(material)) replaced.set(material, toBaked(material, map));
    object.material = replaced.get(material);
    if (glossOf(material, name) > 0) stone.add(object.material);
  });
  replaced.forEach((_, old) => { old.normalMap?.dispose(); old.roughnessMap?.dispose(); old.dispose(); });
  return { baked: replaced.size, stone: [...stone], glassMeshes, missing: [...missing] };
};

const loadPark = (url) => new Promise((resolve) => {
  // ImageBitmap : l'image est décodée hors du fil principal, la page ne gèle pas.
  new ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).load(url, (bitmap) => {
    const texture = new Texture(bitmap);
    texture.flipY = false;
    texture.colorSpace = SRGBColorSpace;
    texture.needsUpdate = true;
    resolve(texture);
  }, undefined, () => resolve(null));   // sans parc : fond uni, la salle reste visitable
});

const nextFrame = () => new Promise((resolve) => { setTimeout(resolve, 0); });

// Textures envoyées une par une à la carte graphique, puis shaders compilés en parallèle, avant d'ouvrir la salle.
const warmUp = async (root, gl, scene, isAlive) => {
  const textures = new Set();
  root.traverse((object) => [object.material].flat().filter(Boolean).forEach((m) => {
    [m.map, m.normalMap, m.roughnessMap, m.lightMap].forEach((t) => { if (t) textures.add(t); });
  }));
  for (const texture of textures) {
    if (!isAlive()) return;
    gl.initTexture(texture);
    await nextFrame();   // eslint-disable-line no-await-in-loop
  }
  await gl.compileAsync(root, new PerspectiveCamera(), scene).catch(() => {});
};

/**
 * Termine le décor. Rend { ready, dispose }.
 * @param settings { parkUrl, parkRotation, parkHeight, parkRadius, parkLevel, probe, mirrorHeight }
 */
export const finishRealisticGallery = ({ root, lightmaps, gl, scene, settings, mobile, invalidate }) => {
  const { stone, glassMeshes } = applyBakedLight(root, lightmaps);
  installSpots(root);
  insetAllLight(root);
  closeSeams(root);
  const lit = new Set();
  root.traverse((object) => { if (object.isMesh && object.material?.isMeshBasicMaterial && object.material.lightMap) lit.add(object.material); });
  lit.forEach(keepLightInside);
  // Spots des œuvres (allumés par Artwork) : sur les matériaux à lumière cuite, avant le reflet du sol.
  if (!mobile) {
    const lamps = createLamps();
    root.userData.lamps = lamps;
    root.userData.lampShare = settings.lamps ?? 1;
    lit.forEach((material) => patchLamps(material, lamps));
  }
  const owned = [];
  let alive = true;
  const anisotropy = Math.min(mobile ? 2 : 8, gl.capabilities.getMaxAnisotropy());
  root.traverse((object) => {
    [object.material].flat().filter(Boolean).forEach((m) => [m.map, m.normalMap, m.roughnessMap].forEach((t) => {
      if (t && t.anisotropy !== anisotropy) { t.anisotropy = anisotropy; t.needsUpdate = true; }
    }));
  });

  // Reflet plan du sol (rendu une seconde fois, vu de dessous, à résolution réduite).
  const floors = [];
  root.traverse((object) => { if (object.isMesh && stone.includes(object.material)) floors.push(object); });
  if (floors.length && !mobile) {
    const mirror = new Reflector(new PlaneGeometry(1, 1), { textureWidth: 512, textureHeight: 288, multisample: 0 });
    const target = mirror.getRenderTarget();
    target.texture.generateMipmaps = true;
    target.stencilBuffer = true;
    target.texture.minFilter = LinearMipmapLinearFilter;
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = settings.mirrorHeight ?? 0;
    mirror.updateMatrixWorld(true);
    const inverse = new Matrix4().copy(mirror.matrixWorld).invert();
    const matrix = new Matrix4();
    const uniforms = { mirrorMap: { value: target.texture }, mirrorMatrix: { value: matrix }, mirrorStrength: { value: 1 } };
    stone.forEach((material) => patchStone(material, uniforms));
    const mask = createMirrorMask((settings.mirrorHeight ?? 0) + 0.004);
    root.add(mask.outside);
    owned.push(() => { root.remove(mask.outside); mask.dispose(); });
    let rendering = false;
    floors[0].onBeforeRender = (renderer, currentScene, camera) => {
      if (rendering || !camera.isPerspectiveCamera || renderer.getRenderTarget()) return;
      // appareil modeste (ExhibitionEngine) : plus de second rendu de la salle
      uniforms.mirrorStrength.value = scene.userData.lightweight ? 0 : 1;
      if (scene.userData.lightweight) return;
      rendering = true;
      const worn = floors.map((f) => [f.material, f.renderOrder]);
      floors.forEach((f) => { f.material = mask.inside; f.renderOrder = -1000; });
      mask.outside.visible = true;
      mirror.onBeforeRender(renderer, currentScene, camera);
      mask.outside.visible = false;
      floors.forEach((f, i) => { [f.material, f.renderOrder] = worn[i]; });
      matrix.copy(mirror.material.uniforms.textureMatrix.value).multiply(inverse);
      rendering = false;
    };
    owned.push(() => { floors[0].onBeforeRender = () => {}; mirror.dispose(); mirror.geometry.dispose(); });
  }

  const previous = { environment: scene.environment, intensity: scene.environmentIntensity };
  const ready = (settings.parkUrl ? loadPark(settings.parkUrl) : Promise.resolve(null)).then(async (park) => {
    if (!alive) { park?.dispose(); return; }
    const generator = new PMREMGenerator(gl);
    if (park) {
      park.anisotropy = anisotropy;
      const dome = new GroundedSkybox(park, settings.parkHeight, settings.parkRadius, 96);
      dome.name = 'PARC';
      dome.position.y = settings.parkHeight + (settings.parkLevel ?? -0.06);
      dome.rotation.y = settings.parkRotation;
      dome.material.color.setScalar(DEFAULT_RANGE * 0.8);
      dome.renderOrder = -10;
      dome.raycast = () => {};
      root.add(dome);
      owned.push(() => { root.remove(dome); dome.geometry.dispose(); dome.material.dispose(); park.dispose(); });

      const glass = createGlass(park, settings);
      glassMeshes.forEach((mesh) => { mesh.material = glass; mesh.renderOrder = 2; });
      owned.push(() => { glass.dispose(); });
    }
    await nextFrame();
    await warmUp(root, gl, scene, () => alive);
    if (!alive) { generator.dispose(); return; }
    // Reflets du bois, des murs et des cadres : la salle elle-même, vue depuis le point choisi (par défaut, la baie centrale du pavillon).
    const probe = generator.fromScene(scene, 0, 0.1, 200, { position: new Vector3(...(settings.probe ?? [0, 1.5, -10.6])), size: 128 });
    generator.dispose();
    scene.environment = probe.texture;
    scene.environmentIntensity = 1;
    owned.push(() => probe.dispose());
    invalidate();
  });

  return {
    ready,
    dispose: () => {
      alive = false;
      scene.environment = previous.environment;
      scene.environmentIntensity = previous.intensity;
      owned.forEach((free) => free());
    },
  };
};
