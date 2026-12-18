import { Component, lazy, Suspense, useMemo } from 'react';
import ProceduralScene from './ProceduralScene';

// Aiguillage du décor, choisi par la configuration (sceneKind) : un module interchangeable.
//  - 'Procedural' : décor construit par le code depuis la géométrie (niveau 0) ;
//  - 'Glb'        : décor chargé depuis sceneUrl. Le chargeur arrive en E4 : son point d'import paresseux est réservé
//                   ci-dessous. Tant qu'il n'existe pas, ou si sceneUrl est vide, ou si le chargement échoue :
//                   repli sur le décor procédural, sans casser la page.
// Interface commune des décors : { config, layout, palette, quality, onReady }.

// E4 : () => import('./GlbScene')  (GLTFLoader, KTX2, Meshopt). Aucun chargeur GLB dans cette version.
export const GLB_DECOR_LOADER = null;

export const pickDecor = (config, loader = GLB_DECOR_LOADER) => {
  if (config?.sceneKind === 'Glb' && config.sceneUrl && typeof loader === 'function') return 'Glb';
  return 'Procedural';
};

// Décor GLB en échec (fichier absent, réseau…) : on affiche le décor procédural à la place.
export class DecorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() { return { failed: true }; }

  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

const Decor = ({ loader = GLB_DECOR_LOADER, procedural: Procedural = ProceduralScene, ...props }) => {
  const kind = pickDecor(props.config, loader);
  const Glb = useMemo(() => (kind === 'Glb' ? lazy(loader) : null), [kind, loader]);
  const fallback = <Procedural {...props} />;
  if (!Glb) return fallback;
  return (
    <DecorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <Glb {...props} />
      </Suspense>
    </DecorBoundary>
  );
};

export default Decor;
