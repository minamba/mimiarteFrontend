import { cameraForView } from '../cameras';
import { settleView } from '../collision';

/**
 * Cible de caméra d'une vue de la page, PORTANT sa vue (le contrôleur reconnaît « même destination » et signale
 * l'arrivée par elle). Point de vue calculé (sans caméra nommée) recalé par les collisions du décor GLB.
 */
export const viewTarget = (view, config, layout, collider = null) => {
  if (view === 'libre') return null;   // marche au clavier : le visiteur est où il veut, aucune destination
  const raw = cameraForView(view, config, layout);
  if (!raw) return null;
  const t = collider && raw.computed
    ? settleView(collider, raw, { margin: config.navigation.collisionMargin, eyeHeight: config.navigation.eyeHeight })
    : raw;
  return { ...t, view };
};
