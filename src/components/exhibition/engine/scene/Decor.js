import { Component, lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import ProceduralScene from './ProceduralScene';

// Aiguillage du décor, choisi par la configuration (sceneKind) : un module interchangeable.
//  - 'Procedural' : décor construit par le code depuis la géométrie (niveau 0) ;
//  - 'Glb'        : décor chargé depuis le bloc scene (GlbScene, morceau paresseux : GLTFLoader, KTX2, Meshopt).
// Repli automatique : toute erreur du décor GLB (réseau, 404, sha256, analyse, extension, délai, plafond, structure)
// → décor procédural avec la même configuration, sans casser la page ; message discret pour l'admin (console +
// statut remonté au moteur, attribut data-decor-error). Le visiteur ne voit rien d'alarmant.
// Interface commune des décors : { config, layout, palette, quality, onReady }.

export const GLB_DECOR_LOADER = () => import('./GlbScene');

export const pickDecor = (config, loader = GLB_DECOR_LOADER) => {
  if (config?.sceneKind === 'Glb' && config.sceneUrl && config.scene?.sha256 && typeof loader === 'function') return 'Glb';
  return 'Procedural';
};

// Décor GLB en échec pendant le rendu : on affiche le décor procédural à la place.
export class DecorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error) { this.props.onError?.(error); }

  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

const Decor = ({ loader = GLB_DECOR_LOADER, procedural: Procedural = ProceduralScene, onStatus, onGlb, onProgress, ...props }) => {
  const kind = pickDecor(props.config, loader);
  const [failed, setFailed] = useState(null);
  const [ready, setReady] = useState(false);
  const Glb = useMemo(() => (kind === 'Glb' ? lazy(loader) : null), [kind, loader]);

  const fail = useCallback((error) => {
    const code = error?.code ?? 'RENDU';
    // eslint-disable-next-line no-console
    console.warn(`[exposition] décor GLB indisponible (${code}) : salle procédurale. ${error?.message ?? ''}`);
    setFailed(code);
  }, []);
  const glbReady = useCallback((d) => { setReady(true); onGlb?.(d); }, [onGlb]);

  let status = 'procedural';
  if (Glb && !failed) status = ready ? 'glb' : 'glb-chargement';
  useEffect(() => { onStatus?.({ decor: status, error: failed }); }, [status, failed, onStatus]);

  const fallback = <Procedural {...props} />;
  if (!Glb || failed) return fallback;
  return (
    <DecorBoundary fallback={fallback} onError={fail}>
      <Suspense fallback={null}>
        <Glb {...props} onGlb={glbReady} onFail={fail} onProgress={onProgress} />
      </Suspense>
    </DecorBoundary>
  );
};

export default Decor;
