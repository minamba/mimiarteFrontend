import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Link } from '../../lib/i18n/router';
import { CHANGE_EVENT, OPEN_EVENT, readConsent, saveConsent } from '../../lib/analytics/consent';
import { loadClarityProjectId, loadGaMeasurementId, loadMetaPixelId } from '../../lib/analytics/config';
import { disableClarity, isClarityLoaded, loadClarity } from '../../lib/analytics/clarity';
import { disableGa, gaPageView, isGaLoaded, loadGa } from '../../lib/analytics/ga';
import { disablePixel, isPixelActive, loadPixel, pixelPageView } from '../../lib/analytics/pixel';
import { isExcludedPath, isStaffDevice } from '../../lib/analytics/tracker';
import { useT } from '../../lib/i18n/I18nProvider';

// Bandeau de consentement aux cookies (CNIL) :
// - affiché seulement si Google Analytics, Clarity ou le pixel Meta est configuré (la mesure maison, anonyme et sans
//   cookie, n'en a pas besoin) ;
// - deux cases séparées, décochées par défaut : « Statistiques » (GA + Clarity) et « Publicité (Meta) » (pixel) ;
//   « Accepter » = tout, « Refuser » = tout refuser, « Enregistrer mes choix » = les deux cases ;
// - choix enregistré avant la case « Publicité » : bandeau rouvert une fois (statistiques pré-réglées sur l'ancien
//   choix, appliqué en attendant) ; aucun pixel tant que marketing !== true ;
// - « Tout accepter » et « Tout refuser » ont le même poids ; « Personnaliser » détaille les choix ;
// - choix gardé 6 mois, modifiable à tout moment par le lien « Gérer les cookies » du pied de page ;
// - Google Analytics n'est chargé qu'après accord ; jamais en cas de refus.
const CookieConsent = () => {
  const t = useT();
  const { pathname, search } = useLocation();
  const [gaId, setGaId] = useState(null);
  const [clarityId, setClarityId] = useState(null);
  const [pixelId, setPixelId] = useState(null);
  const [checked, setChecked] = useState(false);     // l'identifiant GA a-t-il été lu ?
  const [open, setOpen] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  // Applique un choix enregistré (au chargement ou après une décision).
  const apply = useCallback((id, consent, clarityId, pixelId) => {
    // Pixel Meta : uniquement si marketing === true ; sinon retiré (plus d'envoi, cookies _fbp/_fbc effacés).
    if (consent?.marketing === true) {
      if (pixelId) {
        const wasActive = isPixelActive();
        if (loadPixel(pixelId, consent) && !wasActive) pixelPageView(window.location.pathname);   // page en cours
      }
    } else if (consent) {
      disablePixel();
    }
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
    Promise.all([loadGaMeasurementId(), loadClarityProjectId(), loadMetaPixelId()]).then(([id, cid, pid]) => {
      if (!alive) return;
      setGaId(id);
      setClarityId(cid);
      setPixelId(pid);
      setChecked(true);
      if (!id && !cid && !pid) return;   // ni Google Analytics, ni Clarity, ni pixel : aucun cookie, pas de bandeau
      const consent = readConsent();
      if (consent) apply(id, consent, cid, pid);
      if (!consent) setOpen(true);
      else if (consent.legacy) {
        // Ancien choix (sans la case « Publicité ») : redemandé une fois, statistiques pré-réglées sur l'ancien choix.
        setAnalytics(consent.analytics);
        setMarketing(false);
        setCustomizing(true);
        setOpen(true);
      }
    });
    return () => { alive = false; };
  }, [apply]);

  // Adresse changée (chemin ou requête) : le choix est réappliqué. Google Analytics et Clarity, refusés sur une adresse
  // privée (privatePage.js), se chargent ainsi sur l'adresse redevenue propre (confirmation après replaceState).
  // Seulement s'il manque un outil accepté : rien n'est rejoué quand tout est déjà chargé.
  useEffect(() => {
    if (!checked) return;
    const consent = readConsent();
    if (!consent) return;
    const missing = (consent.analytics && ((gaId && !isGaLoaded()) || (clarityId && !isClarityLoaded())))
      || (consent.marketing === true && pixelId && !isPixelActive());
    if (missing) apply(gaId, consent, clarityId, pixelId);
  }, [checked, pathname, search, apply, gaId, clarityId, pixelId]);

  // Lien « Gérer les cookies » du pied de page.
  useEffect(() => {
    const onOpen = () => {
      const saved = readConsent();
      setAnalytics(Boolean(saved?.analytics));
      setMarketing(saved?.marketing === true);
      setCustomizing(true);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  // Choix fait dans un autre composant (ou un autre onglet de cette page).
  useEffect(() => {
    const onChange = (e) => apply(gaId, e.detail, clarityId, pixelId);
    window.addEventListener(CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CHANGE_EVENT, onChange);
  }, [apply, gaId, clarityId, pixelId]);

  const decide = (stats, ads) => {
    saveConsent(stats, ads);   // déclenche CHANGE_EVENT → apply
    setOpen(false);
    setCustomizing(false);
  };

  if (!open || !checked || isExcludedPath(pathname)) return null;

  // Ni Google Analytics ni Clarity configurés : le site ne dépose aucun cookie de mesure.
  if (!gaId && !clarityId && !pixelId) {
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
    <section className={`cookies ${customizing ? 'is-customizing' : ''}`} role="dialog" aria-labelledby="cookies-title" aria-live="polite">
      {/* Message court et rassurant (demande de l'utilisateur, 2026-12-17). Le détail et le choix fin restent accessibles
          par « Gérer les cookies » en bas de page ; refuser est aussi simple qu'accepter (CNIL). */}
      {/* Bloc du message : seul à défiler sur un petit téléphone, les boutons restent toujours visibles. */}
      <div className="cookies__msg">
        <h2 id="cookies-title" className="cookies__title">{t('Un petit cookie ?')}</h2>
        <p className="cookies__text">
          {t('Il nous aide à savoir ce qui vous plaît dans la galerie, pour l’améliorer. C’est vous qui choisissez.')}{' '}
          {pixelId && <>{t('Avec votre accord, Meta (Facebook, Instagram) mesure aussi l’efficacité de nos publicités.')}{' '}</>}
          <Link to="/legal/cookies" className="cookies__link" onClick={() => setOpen(false)}>{t('En savoir plus')}</Link>
        </p>
      </div>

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
          {pixelId && (
          <li className="cookies__choice">
            <div>
              <p className="cookies__choice-title" id="cookies-ads-label">{t('Publicité (Meta)')}</p>
              <p className="cookies__choice-text">{t('Meta (Facebook, Instagram) mesure l’efficacité de nos publicités et peut vous montrer des œuvres MimiArte. Cookies conservés 13 mois au plus.')}</p>
            </div>
            <label className="cookies__switch">
              <input type="checkbox" role="switch" checked={marketing} aria-labelledby="cookies-ads-label"
                onChange={(e) => setMarketing(e.target.checked)} />
              <span aria-hidden="true" />
            </label>
          </li>
          )}
        </ul>
      )}

      <div className="cookies__actions">
        <button type="button" className="cookies__btn" onClick={() => decide(false, false)}>{t('Refuser')}</button>
        <button type="button" className="cookies__btn" onClick={() => decide(true, true)}>{t('Accepter')}</button>
        {customizing && (
          <button type="button" className="cookies__btn cookies__btn--text" onClick={() => decide(analytics, marketing)}>{t('Enregistrer mes choix')}</button>
        )}
      </div>
    </section>
  );
};

export default CookieConsent;
