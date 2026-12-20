import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { SCENE_HARD_CAP_BYTES } from '../../../lib/content/exhibitionConfig';
import { mediaUrl } from '../../../lib/images/media';

// Chargement d'un décor GLB : choix de la variante, téléchargement en flux (progression réelle), plafond dur,
// délai, vérification sha256 AVANT toute analyse, puis analyse par un GLTFLoader partagé (Meshopt + KTX2).
// Toute erreur est une SceneLoadError avec un code court : le moteur se replie alors sur le décor procédural.

export class SceneLoadError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'SceneLoadError';
    this.code = code;
  }
}

// Variante : mobile sur petit écran si elle existe ; budget (objectif) à part du plafond dur.
export const pickVariant = (scene, mobile) => {
  const useMobile = Boolean(mobile && scene?.mobile);
  const v = useMobile ? scene.mobile : scene;
  const budget = useMobile ? scene.budget?.mobileBytes : scene.budget?.desktopBytes;
  return { url: v.url, sha256: v.sha256, bytes: v.bytes ?? null, mobile: useMobile, overBudget: Boolean(v.bytes && budget && v.bytes > budget) };
};

export const toHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

const defaultSubtle = () => (typeof crypto !== 'undefined' && crypto.subtle ? crypto.subtle : null);

/**
 * @returns {Promise<ArrayBuffer>} octets vérifiés (sha256 identique à celui de la configuration)
 */
export const fetchVerifiedGlb = async (variant, {
  fetchImpl = typeof fetch === 'function' ? fetch : null,
  subtle = defaultSubtle(),
  timeoutMs = 20000,
  maxBytes = SCENE_HARD_CAP_BYTES,
  onProgress,
  resolveUrl = mediaUrl,
  signal,
} = {}) => {
  if (variant.bytes && variant.bytes > maxBytes) {
    throw new SceneLoadError('PLAFOND', `décor annoncé à ${variant.bytes} octets, plafond ${maxBytes} : non téléchargé`);
  }
  if (!fetchImpl) throw new SceneLoadError('RESEAU', 'fetch indisponible');
  if (!subtle) throw new SceneLoadError('SHA256', 'crypto.subtle indisponible : empreinte invérifiable');

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener?.('abort', onAbort);
  try {
    if (signal?.aborted) throw new SceneLoadError('ANNULE', 'chargement annulé');
    let res;
    try {
      res = await fetchImpl(resolveUrl(variant.url), { signal: controller.signal, credentials: 'omit' });
    } catch (e) {
      if (signal?.aborted) throw new SceneLoadError('ANNULE', 'chargement annulé');
      throw timedOut ? new SceneLoadError('DELAI', `délai de ${timeoutMs} ms dépassé`) : new SceneLoadError('RESEAU', e?.message ?? 'réseau');
    }
    if (!res.ok) throw new SceneLoadError('HTTP', `HTTP ${res.status}`);
    const announced = Number(res.headers?.get?.('content-length')) || variant.bytes || 0;
    if (announced > maxBytes) throw new SceneLoadError('PLAFOND', `réponse de ${announced} octets, plafond ${maxBytes}`);

    const chunks = [];
    let received = 0;
    try {
      if (res.body?.getReader) {
        const reader = res.body.getReader();
        // A cancelled stream also rejects its closed promise. read() below
        // remains responsible for reporting the actual download failure.
        reader.closed?.catch(() => {});
        for (;;) {
          // eslint-disable-next-line no-await-in-loop
          const { done, value } = await reader.read();
          if (done) break;
          received += value.byteLength;
          if (received > maxBytes) { controller.abort(); throw new SceneLoadError('PLAFOND', `plus de ${maxBytes} octets reçus`); }
          chunks.push(value);
          onProgress?.(announced ? Math.min(1, received / announced) : 0);
        }
      } else {
        const buf = new Uint8Array(await res.arrayBuffer());
        received = buf.byteLength;
        if (received > maxBytes) throw new SceneLoadError('PLAFOND', `plus de ${maxBytes} octets reçus`);
        chunks.push(buf);
      }
    } catch (e) {
      if (e instanceof SceneLoadError) throw e;
      if (signal?.aborted) throw new SceneLoadError('ANNULE', 'chargement annulé');
      throw timedOut ? new SceneLoadError('DELAI', `délai de ${timeoutMs} ms dépassé`) : new SceneLoadError('RESEAU', e?.message ?? 'réseau');
    }
    const bytes = new Uint8Array(received);
    let at = 0;
    chunks.forEach((c) => { bytes.set(c, at); at += c.byteLength; });
    if (timedOut) throw new SceneLoadError('DELAI', `délai de ${timeoutMs} ms dépassé`);

    const digest = toHex(await subtle.digest('SHA-256', bytes));
    if (digest !== variant.sha256) {
      throw new SceneLoadError('SHA256', `empreinte ${digest.slice(0, 12)}… ≠ attendue ${String(variant.sha256).slice(0, 12)}…`);
    }
    onProgress?.(1);
    return bytes.buffer;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.('abort', onAbort);
  }
};

// ---------------------------------------------------------------- chargeur partagé (un seul pour tout le moteur)
let shared = null;
let users = 0;

// KTX2Loader est importé à la demande (seulement avec un rendu WebGL : detectSupport(gl)) ; transcodeur sous /basis/.
export const acquireGltfLoader = async (gl, { basisPath = '/basis/' } = {}) => {
  users += 1;
  if (!shared) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    shared = { loader, ktx2: null };
    if (gl) {
      const { KTX2Loader } = await import('three/examples/jsm/loaders/KTX2Loader.js');
      if (shared && !shared.ktx2) {
        shared.ktx2 = new KTX2Loader().setTranscoderPath(basisPath).detectSupport(gl);
        loader.setKTX2Loader(shared.ktx2);
      }
    }
  }
  return shared.loader;
};

export const releaseGltfLoader = () => {
  users = Math.max(0, users - 1);
  if (users === 0 && shared) {
    shared.ktx2?.dispose();   // libère les workers du transcodeur
    shared = null;
  }
};

// Analyse (chunk JSON + binaire) ; une extension non prise en charge ou un fichier corrompu → SceneLoadError.
export const parseGlb = (buffer, loader) => new Promise((resolve, reject) => {
  const fail = (e) => {
    const msg = e?.message ?? String(e);
    reject(new SceneLoadError(/extension/i.test(msg) ? 'EXTENSION' : 'ANALYSE', msg));
  };
  try {
    loader.parse(buffer, '', resolve, fail);
  } catch (e) {
    fail(e);
  }
});

// Libère tout ce qu'un décor a créé (géométries, matériaux, textures).
export const disposeObject = (root) => {
  if (!root) return;
  const textures = new Set();
  root.traverse((o) => {
    o.geometry?.dispose?.();
    const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []);
    mats.forEach((m) => {
      Object.values(m).forEach((v) => { if (v && v.isTexture) textures.add(v); });
      m.dispose?.();
    });
  });
  textures.forEach((t) => t.dispose());
};
