import { MeshStandardMaterial, MirroredRepeatWrapping, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2, Vector3 } from 'three';
import { lampFor } from './pictureLamps';
import { FRAME } from './woodFrame';

// Toiles, cadres et cartels d'une salle réaliste : éclairés par la lumière lue sur leur mur (wallLight.js), avec ce
// qui change quand on marche : le brillant du vernis sous le spot et le reflet de la salle.
// L'image du catalogue garde ses couleurs (pas de tone mapping) : la lumière ne fait que la moduler.

const WOOD_URL = `${process.env.PUBLIC_URL || ''}/exhibitions/cadre-bois.webp`;
export const LIGHT_MARGIN = 0.06;   // la lumière est lue un peu au-delà de la toile, pour le cadre

/** Niveau d'une toile selon la lumière de la salle : jamais éteinte, jamais délavée. */
export const levelFor = (mean, exposureEv = 0) => Math.min(1.04, Math.max(0.7, (mean * 2 ** exposureEv) ** 0.3));

const COMMON = `
  uniform sampler2D roomLight; uniform vec2 roomSpan; uniform vec3 roomLamp; uniform float roomMean;
  uniform vec3 roomOffset; uniform float roomGain;
  varying vec3 vPlace;
  vec3 roomAt( vec2 p ) { return texture2D( roomLight, p / roomSpan + 0.5 ).rgb; }
  float lumaOf( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
  // brillant d'un spot sur une surface (GGX), pour une lumière reçue de 1
  float lampShine( vec3 n, vec3 l, vec3 v, float rough ) {
    vec3 h = normalize( l + v );
    float a2 = rough * rough * rough * rough;
    float nh = max( dot( n, h ), 0.0 );
    float d = nh * nh * ( a2 - 1.0 ) + 1.0;
    return a2 / ( d * d ) * 0.25 * max( dot( n, l ), 0.0 ) / max( l.z, 0.2 );
  }`;

const wire = (material, uniforms, fragment) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPlace;${fragment.vertexPars ?? ''}\nuniform vec3 roomOffset;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPlace = position + roomOffset;${fragment.vertex ?? ''}`);
    let code = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform mat3 normalMatrix;${COMMON}${fragment.pars ?? ''}`);
    Object.entries(fragment.after).forEach(([chunk, text]) => { code = code.replace(`#include <${chunk}>`, `#include <${chunk}>\n${text}`); });
    shader.fragmentShader = code;
  };
  material.customProgramCacheKey = () => fragment.key;
};

const roomUniforms = (light, width, height, exposureEv, offset = new Vector3()) => ({
  roomLight: { value: light.texture },
  roomSpan: { value: new Vector2(width + LIGHT_MARGIN, height + LIGHT_MARGIN) },
  roomLamp: { value: light.lamp ?? lampFor(height, light.side) },
  roomMean: { value: light.mean },
  roomGain: { value: 2 ** exposureEv },
  roomOffset: { value: offset },
});

/** Toile vernie : image du catalogue × lumière du mur, relief de la pâte et trame vus de près, brillant du vernis. */
export const createLitArtworkMaterial = (texture, { light, width, height, exposureEv = 0, low = false }) => {
  texture.colorSpace = SRGBColorSpace;
  const material = new MeshStandardMaterial({
    color: 0x000000, emissive: 0xffffff, emissiveMap: texture, roughness: 0.46, metalness: 0, toneMapped: false,
  });
  material.name = 'artwork';
  const uniforms = {
    ...roomUniforms(light, width, height, exposureEv),
    artHalf: { value: new Vector2(width / 2, height / 2) },
    artLevel: { value: levelFor(light.mean, exposureEv) },
    artTexel: { value: new Vector2(1 / (texture.image?.width || 1024), 1 / (texture.image?.height || 1024)) },
  };
  wire(material, uniforms, {
    key: `mimiarte-toile-2${low ? '-leger' : ''}`,
    pars: `
      uniform vec2 artHalf; uniform float artLevel; uniform vec2 artTexel;
      vec3 artNormal = vec3( 0.0, 0.0, 1.0 );`,
    after: {
      normal_fragment_maps: low ? '' : `
        {
          vec2 stepUv = max( artTexel, fwidth( vEmissiveMapUv ) );
          float right = lumaOf( texture2D( emissiveMap, vEmissiveMapUv + vec2( stepUv.x, 0.0 ) ).rgb );
          float left = lumaOf( texture2D( emissiveMap, vEmissiveMapUv - vec2( stepUv.x, 0.0 ) ).rgb );
          float up = lumaOf( texture2D( emissiveMap, vEmissiveMapUv + vec2( 0.0, stepUv.y ) ).rgb );
          float down = lumaOf( texture2D( emissiveMap, vEmissiveMapUv - vec2( 0.0, stepUv.y ) ).rgb );
          vec2 slope = clamp( vec2( right - left, up - down ) * 1.1, -0.35, 0.35 );
          // trame de la toile (fils de 0,8 mm), seulement quand chaque fil couvre plusieurs pixels
          float weave = 1.0 - smoothstep( 0.00012, 0.0003, fwidth( vPlace.x ) + fwidth( vPlace.y ) );
          vec2 thread = vPlace.xy * 3926.99;
          slope += weave * 0.10 * vec2( sin( thread.x ) * ( 0.6 + 0.4 * sin( thread.y * 0.5 ) ), sin( thread.y ) * ( 0.6 + 0.4 * sin( thread.x * 0.5 ) ) );
          artNormal = normalize( vec3( -slope, 1.0 ) );
          normal = normalize( normalMatrix * artNormal );
        }`,
      emissivemap_fragment: `
        vec3 received = roomAt( vPlace.xy );
        float amount = max( lumaOf( received ), 1e-4 );
        // rapport ombre / soleil du mur, gardé presque entier : les rayons traversent la toile comme le mur
        float relative = pow( clamp( amount / roomMean, 0.1, 6.0 ), 0.9 ) * artLevel;
        vec3 toLamp = normalize( roomLamp - vPlace );
        float relief = mix( 1.0, max( dot( artNormal, toLamp ), 0.0 ) / toLamp.z, 0.7 );
        // ombre du cadre sur la toile en retrait : le spot vient d'en haut
        vec2 edge = artHalf - abs( vPlace.xy );
        float fromTop = artHalf.y - vPlace.y;
        float inFrame = ( 0.62 + 0.38 * smoothstep( 0.0, 0.016, fromTop ) ) * ( 0.84 + 0.16 * smoothstep( 0.0, 0.007, min( edge.x, edge.y ) ) );
        totalEmissiveRadiance *= relative * relief * inFrame * mix( vec3( 1.0 ), received / amount, 0.7 );
        // voile de lumière sur la pâte et le vernis : sans lui, un rayon serait invisible sur un tableau sombre
        totalEmissiveRadiance += 0.03 * relative * relief * inFrame * received / amount;
        vec3 toEye = normalize( normalize( vViewPosition ) * normalMatrix );
        float varnish = lampShine( artNormal, toLamp, toEye, 0.44 ) * 0.04;
        totalEmissiveRadiance += min( varnish * relative, 0.5 ) * inFrame * received / amount;`,
      aomap_fragment: `
        reflectedLight.indirectDiffuse = vec3( 0.0 );
        reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular * roomGain * 0.85, vec3( 0.4 ) ) * inFrame;
        // en plein soleil, les clairs montent vers le blanc sans se brûler d'un coup
        totalEmissiveRadiance = mix( totalEmissiveRadiance, 1.0 - 0.3 * exp( ( 0.7 - totalEmissiveRadiance ) / 0.3 ), step( 0.7, totalEmissiveRadiance ) );`,
    },
  });
  return material;
};

let wood = null;
const woodTexture = () => {
  if (!wood) {
    wood = new TextureLoader().load(WOOD_URL);
    wood.colorSpace = SRGBColorSpace;
    wood.wrapS = RepeatWrapping;
    wood.wrapT = MirroredRepeatWrapping;
    wood.anisotropy = 8;
  }
  return wood;
};

/** Bois ciré : veinage photographié, pores en creux, onglet visible, arêtes qui accrochent le spot. */
export const createFrameMaterial = ({ light, width, height, exposureEv = 0 }) => {
  const material = new MeshStandardMaterial({ map: woodTexture(), color: '#b58a62', roughness: 0.5, metalness: 0 });
  material.name = 'cadre';
  const uniforms = {
    ...roomUniforms(light, width, height, exposureEv),
    frameHalf: { value: new Vector2(width / 2 + FRAME.gap, height / 2 + FRAME.gap) },
  };
  wire(material, uniforms, {
    key: 'mimiarte-cadre-2',
    vertexPars: '\nattribute float shade; varying float vShade; varying vec3 vFaceLocal;',
    vertex: '\nvShade = shade; vFaceLocal = normal;',
    pars: '\nuniform vec2 frameHalf; varying float vShade; varying vec3 vFaceLocal; vec3 woodNormal; float woodTone;',
    after: {
      map_fragment: `
        woodTone = lumaOf( sampledDiffuseColor.rgb );
        diffuseColor.rgb *= clamp( pow( woodTone / 0.24, 2.4 ), 0.16, 1.7 );
        vec2 beyond = abs( vPlace.xy ) - frameHalf;
        float mitre = abs( beyond.x - beyond.y );
        diffuseColor.rgb *= 1.0 - 0.6 * ( 1.0 - smoothstep( 0.0002, 0.0002 + max( 0.0004, fwidth( mitre ) ), mitre ) );`,
      normal_fragment_maps: `
        woodNormal = normalize( vFaceLocal );
        {
          vec3 px = dFdx( vPlace ), py = dFdy( vPlace );
          vec3 r1 = cross( py, woodNormal ), r2 = cross( woodNormal, px );
          float det = dot( px, r1 );
          vec3 grad = sign( det ) * ( dFdx( woodTone ) * r1 + dFdy( woodTone ) * r2 );
          woodNormal = normalize( max( abs( det ), 1e-12 ) * woodNormal - 0.0016 * grad );
          normal = normalize( normalMatrix * woodNormal );
        }`,
      aomap_fragment: `
        vec3 received = roomAt( vPlace.xy );
        // le tone mapping écrase l'écart ombre / soleil sur le bois : on le rend, pour que le rayon se lise aussi sur le cadre
        received *= clamp( pow( max( lumaOf( received ), 1e-4 ) / roomMean, 0.5 ), 0.5, 1.6 );
        vec3 toLamp = normalize( roomLamp - vPlace );
        vec3 toEye = normalize( normalize( vViewPosition ) * normalMatrix );
        float direct = min( max( dot( woodNormal, toLamp ), 0.0 ) / toLamp.z, 2.0 );
        reflectedLight.indirectDiffuse = diffuseColor.rgb * received * vShade * ( 0.34 + 0.66 * direct );
        reflectedLight.indirectSpecular *= 0.7 * vShade;
        reflectedLight.indirectSpecular += received * vShade * 0.04 * lampShine( woodNormal, toLamp, toEye, 0.4 + 0.15 * woodTone );`,
    },
  });
  return material;
};

/** Cartel en laiton : gravure inchangée, métal brossé qui prend la lumière du mur et reflète la salle. */
export const createBrassMaterial = (texture, { light, width, height, exposureEv = 0, offset }) => {
  const material = new MeshStandardMaterial({
    color: '#b98d4c', emissive: 0xffffff, emissiveMap: texture, roughness: 0.34, metalness: 1, toneMapped: false,
  });
  material.name = 'cartel';
  const uniforms = { ...roomUniforms(light, width, height, exposureEv, offset), artLevel: { value: levelFor(light.mean, exposureEv) } };
  wire(material, uniforms, {
    key: 'mimiarte-cartel-1',
    pars: '\nuniform float artLevel;',
    after: {
      emissivemap_fragment: `
        vec3 received = roomAt( vec2( vPlace.x, -0.5 * roomSpan.y ) );
        float amount = max( lumaOf( received ), 1e-4 );
        float engraved = smoothstep( 0.05, 0.3, lumaOf( emissiveColor.rgb ) );
        vec3 toLamp = normalize( roomLamp - vPlace );
        vec3 toEye = normalize( normalize( vViewPosition ) * normalMatrix );
        float brushed = lampShine( vec3( 0.0, 0.0, 1.0 ), toLamp, toEye, 0.5 );
        totalEmissiveRadiance *= artLevel * clamp( pow( amount / roomMean, 0.5 ), 0.6, 1.15 ) * ( 0.8 + min( 0.5 * brushed, 0.7 ) );`,
      aomap_fragment: `
        reflectedLight.indirectDiffuse = vec3( 0.0 );
        reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular * roomGain * 0.28, vec3( 0.35 ) ) * engraved;`,
    },
  });
  return material;
};
