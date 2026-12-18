import { lazy, Suspense } from 'react';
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

const Room3D = ({ engine, ...props }) => {
  const t = useT();
  const choice = chooseRoom(supportsWebGL, engine);
  const loading = <div className="room room--loading"><p>{t('Ouverture de la salle…')}</p></div>;
  if (choice === 'css') return <RoomCss {...props} />;
  if (choice === 'pending') return loading;
  return (
    <Suspense fallback={loading}>
      {choice === 'engine'
        ? <ExhibitionEngine model={engine} view={props.view} onSelect={props.onSelect} />
        : <RoomGL {...props} />}
    </Suspense>
  );
};

export default Room3D;
