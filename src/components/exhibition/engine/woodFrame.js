import { BufferAttribute, BufferGeometry } from 'three';

// Caisse américaine en bois massif : quatre baguettes coupées d'onglet, arêtes adoucies, séparées de la toile par un
// joint creux. Rien ne recouvre la toile.
export const FRAME = { gap: 0.008, width: 0.02, front: 0.012, back: -0.044, round: 0.0018, inner: -0.03 };

// Coupe de la baguette, du joint creux vers l'extérieur : [écart, profondeur, normale (écart, profondeur), ombre].
const profile = () => {
  const { width: w, front: f, back, round: r, inner } = FRAME;
  const d = Math.SQRT1_2;
  return [
    [0, inner, -1, 0, 0.04], [0, f - r, -1, 0, 0.6],
    [0.3 * r, f - 0.3 * r, -d, d, 0.9], [r, f, 0, 1, 1],
    [w - r, f, 0, 1, 1], [w - 0.3 * r, f - 0.3 * r, d, d, 1],
    [w, f - r, 1, 0, 1], [w, back, 1, 0, 0.3],
  ];
};

const VENEER = { length: 0.8, width: 0.1 };   // taille réelle de la photo du bois

export const createFrameGeometry = (width, height) => {
  const points = profile();
  const position = [];
  const normal = [];
  const uv = [];
  const shade = [];
  const index = [];
  // [direction de la baguette, direction vers l'extérieur, demi-longueur, demi-écart]
  [[[1, 0], [0, 1], width / 2, height / 2], [[0, -1], [1, 0], height / 2, width / 2],
    [[-1, 0], [0, -1], width / 2, height / 2], [[0, 1], [-1, 0], height / 2, width / 2]].forEach(([along, out, half, far], bar) => {
    const first = position.length / 3;
    let run = 0;
    points.forEach(([o, z, no, nz, ao], k) => {
      if (k) run += Math.hypot(o - points[k - 1][0], z - points[k - 1][1]);
      [-1, 1].forEach((end) => {
        const t = end * (half + FRAME.gap + o);
        const e = far + FRAME.gap + o;
        position.push(along[0] * t + out[0] * e, along[1] * t + out[1] * e, z);
        normal.push(out[0] * no, out[1] * no, nz);
        uv.push(t / VENEER.length + 0.37 * bar, run / VENEER.width + 0.5 * (bar % 2));
        shade.push(ao);
      });
      if (k) {
        const q = first + (k - 1) * 2;
        index.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
    });
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setAttribute('shade', new BufferAttribute(new Float32Array(shade), 1));
  geometry.setIndex(index);
  return geometry;
};
