import { useEffect, useRef, useState } from 'react';
import { postPresence } from '../../lib/api/siteModeApi';
import { useT } from '../../lib/i18n/I18nProvider';
import logo from '../../assets/logo-header.png';

// Salle d'attente (forte affluence, réglée dans Admin · Mode du site). Chaque visiteur envoie un signal de présence :
// toutes les 30 s sur le site, toutes les 8 s en file, toutes les 60 s quand la salle est éteinte (pour que le plafond
// soit juste dès l'allumage). Au-delà du nombre de places, le visiteur voit son rang et entre tout seul dès qu'une place
// se libère. L'équipe, les robots d'indexation et la page de désinscription ne sont jamais retenus. En cas d'erreur
// réseau, on laisse entrer (on ne bloque jamais un visiteur par erreur).
const KEY = 'mimiarte.visiteur';
const BOT = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|embedly|whatsapp|telegram|lighthouse/i;
export const PRESENCE_EVERY = { inside: 30000, waiting: 8000, off: 60000 };

const newId = () => (typeof crypto !== 'undefined' && crypto.randomUUID
  ? crypto.randomUUID()
  : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);

export const visitorId = () => {
  try {
    let id = window.localStorage.getItem(KEY);
    if (!id || !/^[A-Za-z0-9-]{8,64}$/.test(id)) { id = newId(); window.localStorage.setItem(KEY, id); }
    return id;
  } catch { return newId(); }   // navigation privée : identifiant de la page
};

export const WaitingRoomPage = ({ position, waiting }) => {
  const t = useT();
  return (
    <main className="maintenance waitroom" id="main">
      <div className="maintenance__card">
        <img src={logo} alt="Mimiarte" className="maintenance__logo" />
        <p className="maintenance__kicker">{t('Forte affluence')}</p>
        <h1 className="maintenance__title">{t('Vous êtes dans la file d’attente')}<span>.</span></h1>
        <p className="maintenance__text">
          {t('Beaucoup de visiteurs sont sur le site en ce moment. Pour que chacun profite d’une visite fluide, vous entrerez dès qu’une place se libère.')}
        </p>
        <div className="waitroom__rank" role="status" aria-live="polite">
          <span className="waitroom__label">{t('Votre rang')}</span>
          <strong className="waitroom__number">{position}</strong>
          <span className="waitroom__count">{t('Personnes en attente : {count}', { count: waiting })}</span>
        </div>
        <p className="maintenance__date">{t('Ne fermez pas cette page : elle se met à jour toute seule et vous fera entrer automatiquement.')}</p>
      </div>
    </main>
  );
};

// enabled : salle allumée d'après /api/site/mode (si oui, on attend la première réponse avant d'afficher la page).
const WaitingRoomGate = ({ enabled, exempt, children }) => {
  const [state, setState] = useState({ checked: false, admitted: true, position: 0, waiting: 0, enabled });
  const timer = useRef(null);
  const skip = exempt || (typeof navigator !== 'undefined' && BOT.test(navigator.userAgent ?? ''));

  useEffect(() => {
    if (skip) return undefined;
    let alive = true;
    const tick = () => {
      Promise.resolve().then(() => postPresence(visitorId()))   // une erreur, même immédiate, laisse entrer
        .then(({ data }) => {
          if (!alive) return;
          setState({ checked: true, admitted: data.admitted !== false, position: data.position ?? 0, waiting: data.waiting ?? 0, enabled: Boolean(data.enabled) });
          const every = !data.enabled ? PRESENCE_EVERY.off : data.admitted === false ? PRESENCE_EVERY.waiting : PRESENCE_EVERY.inside;
          timer.current = setTimeout(tick, every);
        })
        .catch(() => {
          if (!alive) return;
          setState((s) => ({ ...s, checked: true, admitted: true }));
          timer.current = setTimeout(tick, PRESENCE_EVERY.off);
        });
    };
    tick();
    return () => { alive = false; clearTimeout(timer.current); };
  }, [skip]);

  if (skip) return children;
  if (enabled && !state.checked) return <div className="sitegate-wait" aria-busy="true" />;
  if (!state.admitted) return <WaitingRoomPage position={state.position} waiting={state.waiting} />;
  return children;
};

export default WaitingRoomGate;
