import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Link } from '../../lib/i18n/router';
import { CHANGE_EVENT, OPEN_EVENT, readConsent, saveConsent } from '../../lib/analytics/consent';
import { loadClarityProjectId, loadGaMeasurementId } from '../../lib/analytics/config';
import { disableClarity, loadClarity } from '../../lib/analytics/clarity';
import { disableGa, gaPageView, isGaLoaded, loadGa } from '../../lib/analytics/ga';
import { isExcludedPath, isStaffDevice } from '../../lib/analytics/tracker';
import { useT } from '../../lib/i18n/I18nProvider';

// Bandeau de consentement aux cookies (CNIL) :
// - affiché seulement si Google Analytics est configuré (la mesure maison, anonyme et sans cookie, n'en a pas besoin) ;
// - « Tout accepter » et « Tout refuser » ont le même poids ; « Personnaliser » détaille les choix ;
// - choix gardé 6 mois, modifiable à tout moment par le lien « Gérer les cookies » du pied de page ;
// - Google Analytics n'est chargé qu'après accord ; jamais en cas de refus.
const CookieConsent = () => {
  const t = useT();
  const { pathname } = useLocation();
  const [gaId, setGaId] = useState(null);
  const [clarityId, setClarityId] = useState(null);
  const [checked, setChecked] = useState(false);     // l'identifiant GA a-t-il été lu ?
  const [open, setOpen] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  // Applique un choix enregistré (au chargement ou après une décision).
  const apply = useCallback((id, consent, clarityId) => {
    if (consent?.analytics) {
      if (id) {
        const wasLoaded = isGaLoaded();
        loadGa(id);
        if (!wasLoaded && !isExcludedPath(window.location.pathname)) gaPageView(window.location.pathname);
      }
      // Clarity : jamais pour un appareil de l'équipe, ni ouvert directement dans l'admin.
      if (clarityId && !isStaffDevice() && !isExcludedPath(window.location.pathname)) loadClarity(clarityId);
    } else if (consent && !consent.analytics) {
      if (id) disableGa(id);
      if (clarityId) disableClarity();
    }
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([loadGaMeasurementId(), loadClarityProjectId()]).then(([id, cid]) => {
      if (!alive) return;
      setGaId(id);
      setClarityId(cid);
      setChecked(true);
      if (!id && !cid) return;   // ni Google Analytics ni Clarity : aucun cookie, pas de bandeau
      const consent = readConsent();
      if (consent) apply(id, consent, cid);
      else setOpen(true);
    });
    return () => { alive = false; };
  }, [apply]);

  // Lien « Gérer les cookies » du pied de page.
  useEffect(() => {
    const onOpen = () => {
      setAnalytics(Boolean(readConsent()?.analytics));
      setCustomizing(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  // Choix fait dans un autre composant (ou un autre onglet de cette page).
  useEffect(() => {
    const onChange = (e) => apply(gaId, e.detail, clarityId);
    window.addEventListener(CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CHANGE_EVENT, onChange);
  }, [apply, gaId, clarityId]);

  const decide = (value) => {
    saveConsent(value);   // déclenche CHANGE_EVENT → apply
    setOpen(false);
    setCustomizing(false);
  };

  if (!open || !checked || isExcludedPath(pathname)) return null;

  // Ni Google Analytics ni Clarity configurés : le site ne dépose aucun cookie de mesure.
  if (!gaId && !clarityId) {
    return (
      <section className="cookies" role="dialog" aria-labelledby="cookies-title" aria-live="polite">
        <h2 id="cookies-title" className="cookies__title">{t('Cookies')}</h2>
        <p className="cookies__text">
          {t('Ce site ne dépose aucun cookie de mesure d’audience. Nous comptons les visites de façon anonyme, sans cookie ni conservation de votre adresse IP.')}
        </p>
        <div className="cookies__actions">
          <button type="button" className="cookies__btn" onClick={() => setOpen(false)}>{t('Fermer')}</button>
        </div>
      </section>
    );
  }

  return (
    <section className="cookies" role="dialog" aria-labelledby="cookies-title" aria-live="polite">
      {/* Message court et rassurant (demande de l'utilisateur, 2026-12-17). Le détail et le choix fin restent accessibles
          par « Gérer les cookies » en bas de page ; refuser est aussi simple qu'accepter (CNIL). */}
      <h2 id="cookies-title" className="cookies__title">{t('Un petit cookie ?')}</h2>
      <p className="cookies__text">
        {t('Il nous aide à savoir ce qui vous plaît dans la galerie, pour l’améliorer. C’est vous qui choisissez.')}{' '}
        <Link to="/legal/cookies" className="cookies__link" onClick={() => setOpen(false)}>{t('En savoir plus')}</Link>
      </p>

      {customizing && (
        <ul className="cookies__choices" aria-label={t('Choix des cookies')}>
          <li className="cookies__choice">
            <div>
              <p className="cookies__choice-title">{t('Mesure d’audience anonyme')}</p>
              <p className="cookies__choice-text">{t('Compte les visites sans cookie ni adresse IP conservée. Toujours active.')}</p>
            </div>
            <span className="cookies__always">{t('Toujours active')}</span>
          </li>
          <li className="cookies__choice">
            <div>
              <p className="cookies__choice-title" id="cookies-ga-label">{t('Statistiques et amélioration du site')}</p>
              <p className="cookies__choice-text">{t('Google Analytics (pages consultées, provenance des visites) et Microsoft Clarity (parcours sur les pages, clics, défilement ; données personnelles masquées). Cookies conservés 13 mois au plus.')}</p>
            </div>
            <label className="cookies__switch">
              <input type="checkbox" role="switch" checked={analytics} aria-labelledby="cookies-ga-label"
                onChange={(e) => setAnalytics(e.target.checked)} />
              <span aria-hidden="true" />
            </label>
          </li>
        </ul>
      )}

      <div className="cookies__actions">
        <button type="button" className="cookies__btn" onClick={() => decide(false)}>{t('Refuser')}</button>
        <button type="button" className="cookies__btn" onClick={() => decide(true)}>{t('Accepter')}</button>
        {customizing && (
          <button type="button" className="cookies__btn cookies__btn--text" onClick={() => decide(analytics)}>{t('Enregistrer mes choix')}</button>
        )}
      </div>
    </section>
  );
};

export default CookieConsent;
