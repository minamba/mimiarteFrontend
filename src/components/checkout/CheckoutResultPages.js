import { useEffect, useLayoutEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useLocation, useNavigate as useRouterNavigate, useSearchParams } from 'react-router-dom';
import { Link, useNavigate } from '../../lib/i18n/router';
import { clearCart } from '../../lib/actions/cartActions';
import { confirmTestPayment, trackOrder } from '../../lib/api/orderApi';
import { getErrorMessage, isPaymentMaintenance } from '../../lib/api/errors';
import useSiteMode, { PAYMENT_MAINTENANCE_TEXT, isMaintenance } from '../../lib/hooks/useSiteMode';
import { trackEvent } from '../../lib/analytics/tracker';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import OrderTracking from '../orders/OrderTracking';

const PAID = ['confirmee', 'preparation', 'impression', 'expediee', 'livree', 'incident'];
const PURCHASE_KEY = 'mimiarte.achats-mesures';
// Lien de retour du paiement (?commande=…&jeton=…) : le jeton ouvre le suivi de la commande (prénom, adresse). Il est
// gardé dans l'onglet (sessionStorage, par numéro de commande), puis ôté de l'adresse AVANT tout envoi du pixel Meta, qui
// joint l'adresse complète de la page. Rechargement de /commande/merci sans paramètre : relu ici.
export const DONE_KEY = 'mimiarte.commande-merci';
const ORDER_REF = /^[A-Za-z0-9-]{1,40}$/;

const readSaved = () => {
  try {
    const v = JSON.parse(window.sessionStorage.getItem(DONE_KEY) || '{}');
    return v && typeof v === 'object' && v.jetons && typeof v.jetons === 'object' ? v : { jetons: {} };
  } catch { return { jetons: {} }; }
};

/** { token, number } depuis l'adresse (et mémorisés), sinon depuis le sessionStorage (commande de l'historique, ou la dernière). */
export const readDoneRef = (params, routeState) => {
  const token = params.get('jeton');
  const fromUrl = params.get('commande');
  const number = fromUrl && ORDER_REF.test(fromUrl) ? fromUrl : null;
  const saved = readSaved();
  if (token) {
    if (number) {
      try {
        window.sessionStorage.setItem(DONE_KEY, JSON.stringify({ derniere: number, jetons: { ...saved.jetons, [number]: token } }));
      } catch { /* stockage indisponible : la page marche, un rechargement ne retrouvera pas la commande */ }
    }
    return { token, number };
  }
  const wanted = number ?? (ORDER_REF.test(routeState?.commande ?? '') ? routeState.commande : null) ?? saved.derniere ?? null;
  const known = wanted && typeof saved.jetons[wanted] === 'string' ? saved.jetons[wanted] : null;
  return { token: known, number: wanted };
};

// « purchase » n'est mesuré qu'une fois par commande, même si la page est rechargée.
const trackPurchaseOnce = (order) => {
  try {
    const seen = JSON.parse(window.sessionStorage.getItem(PURCHASE_KEY) || '[]');
    if (seen.includes(order.number)) return;
    window.sessionStorage.setItem(PURCHASE_KEY, JSON.stringify([...seen, order.number]));
  } catch { /* stockage indisponible : on mesure quand même */ }
  // orderNumber : eventID du pixel Meta (déduplication avec l'API Conversions) ; slugs : identifiants des œuvres seulement.
  trackEvent('purchase', { value: order.total, orderNumber: order.number, slugs: (order.items ?? []).map((i) => i.slug) });
};

// Après le paiement : la confirmation de Stripe peut arriver quelques secondes après le retour du client,
// on relit donc le suivi quelques fois tant que la commande est « en attente de paiement ».
export const CheckoutDonePage = () => {
  const t = useT();
  const [params] = useSearchParams();
  const location = useLocation();
  const routerNavigate = useRouterNavigate();
  const dispatch = useDispatch();
  const [{ token, number }] = useState(() => readDoneRef(params, location.state));
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);
  const [tries, setTries] = useState(0);

  useEffect(() => { document.title = `${t('Merci pour votre commande')} · Mimiarte`; }, [t]);

  // Adresse nettoyée dès le montage (avant l'affichage, avant tout pixel) : même chemin (langue comprise), sans ?… ni #….
  const dirty = Boolean(location.search || location.hash);
  useLayoutEffect(() => {
    if (!dirty) return;
    routerNavigate({ pathname: location.pathname }, { replace: true, state: number ? { commande: number } : null });
  }, [dirty, location.pathname, number, routerNavigate]);

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    trackOrder(token)
      .then(({ data }) => { if (alive) setOrder(data); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); });
    return () => { alive = false; };
  }, [token, tries]);

  const paid = order && PAID.includes(order.status);
  useEffect(() => {
    if (!order) return undefined;
    if (paid) {
      dispatch(clearCart());
      trackPurchaseOnce(order);
      return undefined;
    }
    if (order.status !== 'en_attente_paiement' || tries >= 10) return undefined;
    const timer = setTimeout(() => setTries((n) => n + 1), 2000);
    return () => clearTimeout(timer);
  }, [order, paid, tries, dispatch]);

  return (
    <section className="ckdone container" data-clarity-mask="True">
      <p className="eyebrow eyebrow--line">{t('Commande {number}', { number })}</p>
      <h1 className="ckdone__title">{paid ? <>{t('Merci')}{order.firstName ? <>, <em>{order.firstName}</em></> : ''}.</> : t('Merci pour votre commande.')}</h1>
      {!token && <p className="alert alert--error">{t('Lien incomplet : retrouvez votre commande grâce à l’e-mail de confirmation.')}</p>}
      {error && <p className="alert alert--error" role="alert">{error}</p>}
      {order && !paid && order.status === 'en_attente_paiement' && (
        <p className="alert alert--info" role="status">
          {tries < 10 ? t('Nous attendons la confirmation de votre paiement…') : t('La confirmation du paiement tarde : vous recevrez un e-mail dès qu’elle arrive.')}
        </p>
      )}
      {paid && (
        <p className="ckdone__lead">
          {t('Votre commande est confirmée. Un e-mail récapitulatif vous a été envoyé avec le lien de suivi : vous serez prévenu à chaque étape, jusqu’à la livraison.')}
        </p>
      )}
      {order && (
        <OrderTracking order={order}>
          <p className="otrack__footer">
            <Link to={`/suivi/${token}`}>{t('Garder le lien de suivi de cette commande')}</Link>
          </p>
        </OrderTracking>
      )}
      <p className="ckdone__back"><Link to="/expositions" className="btn btn--gold">{t('Continuer la visite')}</Link></p>
    </section>
  );
};

// Paiement abandonné sur la page Stripe : le panier est conservé.
export const CheckoutCancelledPage = () => {
  const t = useT();
  useEffect(() => { document.title = `${t('Paiement annulé')} · Mimiarte`; }, [t]);
  return (
    <section className="ckdone container" data-clarity-mask="True">
      <p className="eyebrow eyebrow--line">{t('Paiement annulé')}</p>
      <h1 className="ckdone__title">{t('Votre paiement n’a pas abouti.')}</h1>
      <p className="ckdone__lead">{t('Aucun montant n’a été débité. Votre panier vous attend : vous pouvez reprendre votre commande quand vous le souhaitez.')}</p>
      <p className="ckdone__back">
        <Link to="/cart" className="btn btn--gold">{t('Revenir au panier')}</Link>
      </p>
    </section>
  );
};

// Paiement de TEST (développement sans clé Stripe) : imite la page de paiement, sans aucun débit.
export const TestPaymentPage = () => {
  const t = useT();
  const { money } = useFormat();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const number = params.get('commande');
  const token = params.get('jeton');
  const [order, setOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const site = useSiteMode();
  const maintenance = isMaintenance(site);   // paiement simulé bloqué aussi (le serveur le refuse de toute façon)

  useEffect(() => { document.title = `${t('Paiement de test')} · Mimiarte`; }, [t]);
  useEffect(() => {
    if (!token) return;
    trackOrder(token).then(({ data }) => setOrder(data)).catch((e) => setError(getErrorMessage(e)));
  }, [token]);

  const answer = async (success) => {
    setBusy(true);
    setError(null);
    try {
      await confirmTestPayment(number, token, success);
      const q = `commande=${encodeURIComponent(number)}&jeton=${encodeURIComponent(token)}`;
      navigate(success ? `/commande/merci?${q}` : `/commande/annulee?${q}`, { replace: true });
    } catch (e) {
      setError(isPaymentMaintenance(e) ? t(PAYMENT_MAINTENANCE_TEXT) : getErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <section className="testpay container">
      <div className="testpay__card">
        <p className="testpay__badge">{t('Mode test · aucun débit')}</p>
        <h1 className="testpay__title">{t('Paiement de test')}</h1>
        <p>
          {t('Aucune clé Stripe n’est configurée : ce paiement est simulé (développement uniquement).')}
          {' '}{t('Il déclenche exactement la suite réelle : confirmation, e-mail, envoi au fabricant.')}
        </p>
        <dl className="testpay__sum">
          <div><dt>{t('Commande')}</dt><dd>{number}</dd></div>
          <div><dt>{t('Montant')}</dt><dd>{order ? money(order.total) : '…'}</dd></div>
        </dl>
        {maintenance && !error && <p className="alert alert--info" role="status">{t(PAYMENT_MAINTENANCE_TEXT)}</p>}
        {error && <p className="alert alert--error" role="alert">{error}</p>}
        <div className="testpay__actions">
          <button type="button" className="btn btn--gold" disabled={busy || !token || maintenance} onClick={() => answer(true)}>{t('Simuler un paiement réussi')}</button>
          <button type="button" className="abtn abtn--ghost" disabled={busy || !token} onClick={() => answer(false)}>{t('Abandonner le paiement')}</button>
        </div>
      </div>
    </section>
  );
};
