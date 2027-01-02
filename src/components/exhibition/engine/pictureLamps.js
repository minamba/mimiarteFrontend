import { Color, Vector3, Vector4 } from 'three';

// Un spot de musée par œuvre : au plafond, 1,7 m devant la toile. Il éclaire ensemble le mur, le cadre et la toile,
// par-dessus la lumière cuite. Calcul analytique dans le matériau des murs : ni ombre portée, ni second rendu.
export const MAX_LAMPS = 12;
export const LAMP_COLOR = new Color(1, 0.84, 0.64);
const INNER = Math.cos((11 * Math.PI) / 180);
const OUTER = Math.cos((33 * Math.PI) / 180);
const FADE = 1.4;     // au-delà, le spot s'éteint peu à peu (coupé net, il dessinait un arc au sol)
const REACH = 2.6;

/** Position du spot dans le repère de la toile, décalé du côté que la salle éclaire déjà le plus. */
export const lampFor = (height, side = 0) => new Vector3(side * 0.5, height / 2 + 1.5, 1.7);

/** Force du spot : plus douce là où la lumière cuite dessine déjà un faisceau ou une tache de soleil. */
export const lampPower = (mean, contrast, share = 1) => share * (0.5 + 0.55 * Math.min(mean, 2)) * (contrast > 2 ? 0.4 : 1);

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Lumière du spot au point (x, y) du plan de la toile ; 1 au centre. Même formule que dans LAMPS_GLSL. */
export const lampAt = (lamp, x, y) => {
  const reach = lamp.length();
  const d = Math.hypot(x - lamp.x, y - lamp.y, lamp.z);
  const cone = ((lamp.x - x) * lamp.x + (lamp.y - y) * lamp.y + lamp.z * lamp.z) / (d * reach);
  return smooth(OUTER, INNER, cone) * (reach / d) ** 3 * (1 - smooth(FADE, REACH, d / reach));
};

export const createLamps = () => ({
  lampPlace: { value: Array.from({ length: MAX_LAMPS }, () => new Vector4(0, 0, 0, 0)) },   // w : force (1 par défaut : un spot fantôme au centre de la salle)
  lampAim: { value: Array.from({ length: MAX_LAMPS }, () => new Vector3(0, 0, 1)) },
  lampFace: { value: Array.from({ length: MAX_LAMPS }, () => new Vector3(0, 0, 1)) },
  lampColor: { value: LAMP_COLOR },
});

/** Allume le spot n ; rend la fonction qui l'éteint. */
export const lightLamp = (lamps, n, { place, center, normal, power }) => {
  if (!lamps || n >= MAX_LAMPS) return () => {};
  lamps.lampPlace.value[n].set(place.x, place.y, place.z, power);
  lamps.lampAim.value[n].copy(center).sub(place);
  lamps.lampFace.value[n].copy(normal);
  return () => { lamps.lampPlace.value[n].w = 0; };
};

const LAMPS_GLSL = `
  uniform vec4 lampPlace[ ${MAX_LAMPS} ]; uniform vec3 lampAim[ ${MAX_LAMPS} ]; uniform vec3 lampFace[ ${MAX_LAMPS} ]; uniform vec3 lampColor;
  varying vec3 vLampAt;
  vec3 pictureLamps( vec3 face ) {
    float total = 0.0;
    for ( int i = 0; i < ${MAX_LAMPS}; i ++ ) {
      if ( lampPlace[ i ].w <= 0.0 ) continue;
      vec3 ray = vLampAt - lampPlace[ i ].xyz;
      float away = length( ray );
      float reach = length( lampAim[ i ] );
      if ( away > reach * ${REACH.toFixed(2)} ) continue;
      ray /= away;
      vec3 axis = lampAim[ i ] / reach;
      float straight = max( dot( -axis, lampFace[ i ] ), 0.1 );   // incidence au centre de la toile
      total += lampPlace[ i ].w * smoothstep( ${OUTER.toFixed(5)}, ${INNER.toFixed(5)}, dot( ray, axis ) )
        * ( 1.0 - smoothstep( ${FADE.toFixed(2)}, ${REACH.toFixed(2)}, away / reach ) ) * pow( reach / away, 2.0 ) * clamp( dot( -ray, face ) / straight, 0.0, 1.6 );
    }
    return total * lampColor;
  }`;

/** Ajoute les spots à un matériau à lumière cuite (mur, plafond, sol, mobilier). */
export const patchLamps = (material, lamps) => {
  const { onBeforeCompile } = material;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, lamps);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLampAt;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvLampAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${LAMPS_GLSL}`)
      .replace('vec3 outgoingLight = reflectedLight.indirectDiffuse;', `
        vec3 lampX = dFdx( vLampAt ), lampY = dFdy( vLampAt );
        vec3 face = normalize( cross( lampX, lampY ) );
        face *= sign( dot( face, cameraPosition - vLampAt ) );
        // grain de l'enduit, du bois ou de la pierre, révélé par la lumière qui tombe d'en haut
        float grain = dot( diffuseColor.rgb, vec3( 0.333 ) );
        vec3 gx = cross( lampY, face ), gy = cross( face, lampX );
        float det = dot( lampX, gx );
        vec3 slope = sign( det ) * ( dFdx( grain ) * gx + dFdy( grain ) * gy ) / max( abs( det ), 1e-10 );
        slope *= 0.006;
        slope /= max( 1.0, length( slope ) / 0.3 );
        reflectedLight.indirectDiffuse += diffuseColor.rgb * pictureLamps( normalize( face - slope ) );
        vec3 outgoingLight = reflectedLight.indirectDiffuse;`);
    onBeforeCompile?.call(material, shader, renderer);
  };
  material.customProgramCacheKey = () => `${key}|mimiarte-spots-2`;
};
