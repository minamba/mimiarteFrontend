// MICROSOFT CLARITY (choix de l'utilisateur, 2026-12-17) : enregistrements de sessions et cartes de chaleur.
// Comme Google Analytics : chargé UNIQUEMENT après « Accepter », jamais pour l'équipe ni dans l'admin.
// Les champs de saisie sont masqués par Clarity ; les zones personnelles (compte, commande, suivi, admin) portent en plus
// data-clarity-mask="True" : rien de ce qu'elles affichent n'est enregistré.
// Pages privées (page à jeton, paramètre privé, référent privé : privatePage.js) : jamais chargé (ni script ni window.clarity).

import { thirdPartyBlocked } from './privatePage';

let loadedId = null;

export const isClarityLoaded = () => loadedId !== null;

// Pour les tests.
export const resetClarity = () => { loadedId = null; };

const consent = (granted) => {
  if (typeof window.clarity === 'function') {
    window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: granted ? 'granted' : 'denied' });
  }
};

export const loadClarity = (projectId) => {
  if (!projectId || typeof window === 'undefined' || !/^[a-z0-9]+$/i.test(projectId) || thirdPartyBlocked()) return false;
  if (loadedId === projectId) { consent(true); return true; }
  loadedId = projectId;
  // File d'attente officielle : les appels faits avant l'arrivée du script sont rejoués par lui.
  window.clarity = window.clarity || function clarity() {
    (window.clarity.q = window.clarity.q || []).push(arguments);   // eslint-disable-line prefer-rest-params
  };
  const script = document.createElement('script');
  script.async = true;
  script.src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`;
  script.dataset.mimiarteClarity = projectId;
  document.head.appendChild(script);
  consent(true);
  return true;
};

/** Refus (ou retrait de l'accord) : Clarity cesse d'enregistrer et ses cookies sont effacés. */
export const disableClarity = () => {
  if (typeof window === 'undefined') return;
  consent(false);
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, `.${host.split('.').slice(-2).join('.')}`];
  document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => ['_clck', '_clsk', 'CLID', 'ANONCHK', 'MR', 'MUID', 'SM'].includes(n))
    .forEach((name) => domains.forEach((d) => {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ''}`;
    }));
};
