import { lazy, Suspense } from 'react';
import RoomCss from './RoomCss';
import { useT } from '../../lib/i18n/I18nProvider';

// Salle d'exposition 3D.
//  - WebGL (three.js) quand le navigateur le permet : rendu par la carte graphique, mémoire maîtrisée,
//    qualité adaptée automatiquement à l'appareil. Le moteur n'est chargé que sur les pages d'exposition.
//  - Sinon, l'ancienne salle en CSS 3D prend le relais.
const RoomGL = lazy(() => import('./gallery/RoomGL'));

const supportsWebGL = (() => {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
})();

const Room3D = (props) => {
  const t = useT();
  if (!supportsWebGL) return <RoomCss {...props} />;
  return (
    <Suspense fallback={<div className="room room--loading"><p>{t('Ouverture de la salle…')}</p></div>}>
      <RoomGL {...props} />
    </Suspense>
  );
};

export default Room3D;
