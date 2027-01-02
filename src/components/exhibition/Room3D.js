import { Suspense, useEffect } from 'react';
// lazy = React.lazy + un seul rechargement de la page si un morceau a disparu après une MEP (ChunkLoadError).
import lazy from '../../lib/lazyWithReload';
import RoomCss from './RoomCss';
import { supportsWebGL } from './webgl';
import { useT } from '../../lib/i18n/I18nProvider';

// Salle d'exposition 3D : CHOIX DU MOTEUR seulement.
//  - engine = modèle du moteur unique (exposition publiée, GET api/exhibitions/collection/{slug} en 200)
//    → ExhibitionEngine (R3F), chargé en paresseux : les autres pages ne chargent ni three ni R3F ;
//  - engine = 'pending' → réponse attendue ; engine = null ou absent (404, erreur réseau)
//    → ancienne salle, strictement inchangée : WebGL (three.js) quand le navigateur le permet, sinon CSS 3D.
//  - Sans WebGL, l'ancienne salle en CSS 3D reste le repli, quel que soit le moteur.
const RoomGL = lazy(() => import('./gallery/RoomGL'));
const ExhibitionEngine = lazy(() => import('./engine/ExhibitionEngine'));

export const chooseRoom = (webgl, engine) => {
  if (!webgl) return 'css';
  if (engine === 'pending') return 'pending';
  return engine && typeof engine === 'object' ? 'engine' : 'gl';
};

// onArrive(vue) : la caméra est posée sur la vue (le panneau de l'œuvre et la visite guidée attendent ce signal).
//  - moteur unique : signalé par le moteur à l'arrivée réelle ; tour = visite guidée (vitesse de marche) ;
//  - ancienne salle : signalé à chaque changement de vue (panneau immédiat, comportement d'avant) ; ses props ne
//    changent pas (ni onArrive ni tour ne lui sont passés).
const Room3D = ({ engine, onArrive, tour = false, keyboard = false, onWalk, ...props }) => {
  const t = useT();
  const choice = chooseRoom(supportsWebGL, engine);
  const legacy = choice === 'gl' || choice === 'css';
  useEffect(() => {
    if (legacy) onArrive?.(props.view);
  }, [legacy, props.view, onArrive]);
  const loading = <div className="room room--loading"><p>{t('Ouverture de la salle…')}</p></div>;
  if (choice === 'css') return <RoomCss {...props} />;
  if (choice === 'pending') return loading;
  return (
    <Suspense fallback={loading}>
      {choice === 'engine'
        ? <ExhibitionEngine model={engine} view={props.view} onSelect={props.onSelect} onArrive={onArrive} tour={tour}
          keyboard={keyboard} onWalk={onWalk} />
        : <RoomGL {...props} />}
    </Suspense>
  );
};

export default Room3D;
