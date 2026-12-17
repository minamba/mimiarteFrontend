import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Link } from '../../lib/i18n/router';
import { getMyOrder } from '../../lib/api/orderApi';
import { getErrorMessage } from '../../lib/api/errors';
import { countryName } from './countries';
import { useT } from '../../lib/i18n/I18nProvider';
import OrderTracking from '../orders/OrderTracking';

// Détail d'une commande dans « Mes commandes » (même carte de suivi que le lien sans compte, avec l'adresse).
const OrderDetailPage = () => {
  const t = useT();
  const { numero } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    setOrder(null);
    setError(null);
    getMyOrder(numero)
      .then(({ data }) => { if (alive) setOrder(data); })
      .catch((e) => { if (alive) setError(e?.response?.status === 404 ? t('Commande introuvable.') : getErrorMessage(e)); });
    return () => { alive = false; };
  }, [numero]);   // eslint-disable-line react-hooks/exhaustive-deps

  const a = order?.address;
  return (
    <div>
      <Link to="/account/commandes" className="acct__back">← {t('Mes commandes')}</Link>
      {error && <p className="alert alert--error" role="alert">{error}</p>}
      {!order && !error && <p className="acct__state">{t('Chargement de la commande…')}</p>}
      {order?.status === 'livree' && (
        // Avis client : réservé aux commandes livrées (un avis par œuvre).
        <div className="rv-cta">
          <p>{t('Votre œuvre est arrivée : partagez votre avis avec les autres amateurs d’art.')}</p>
          <Link to={`/account/commandes/${encodeURIComponent(order.number)}/avis`} className="abtn abtn--primary">{t('Donner mon avis')}</Link>
        </div>
      )}
      {order && (
        <OrderTracking order={order}>
          {a?.line1 && (
            <div className="otrack__address">
              <p className="otrack__kicker otrack__kicker--light">{t('Livraison')}</p>
              <address>
                {a.name}<br />
                {a.line1}<br />
                {a.line2 && <>{a.line2}<br /></>}
                {a.postalCode} {a.city}<br />
                {countryName(a.country, t)}
              </address>
            </div>
          )}
        </OrderTracking>
      )}
    </div>
  );
};

export default OrderDetailPage;
