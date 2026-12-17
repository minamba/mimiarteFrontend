import { useEffect, useState } from 'react';
import { Link } from '../../lib/i18n/router';
import Icon from '../Icons';
import { getMyOrders } from '../../lib/api/orderApi';
import { getErrorMessage } from '../../lib/api/errors';
import { mediaUrl } from '../../lib/images/media';
import { STATUS_LABELS } from '../../lib/content/orderTracking';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import useArtworkNames from '../../lib/hooks/useArtworkNames';

// « Mes commandes » : commandes du compte, et celles passées sans compte avec la même adresse e-mail confirmée.
const OrdersPage = () => {
  const t = useT();
  const names = useArtworkNames();
  const { money, date } = useFormat();
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    getMyOrders()
      .then(({ data }) => { if (alive) setOrders(data); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); });
    return () => { alive = false; };
  }, []);

  return (
    <div>
      <h2 className="acct__h2">{t('Mes commandes')}</h2>
      {error && <p className="alert alert--error" role="alert">{error}</p>}
      {!orders && !error && <p className="acct__state">{t('Chargement de vos commandes…')}</p>}

      {orders && orders.length === 0 && (
        <div className="acct__empty">
          <span className="acct__empty-icon"><Icon name="diamond" size={28} /></span>
          <p className="acct__empty-title">{t('Vous n’avez pas encore passé de commande.')}</p>
          <p className="acct__empty-text">{t('Vos commandes et leur suivi de livraison apparaîtront ici.')}</p>
          <Link to="/expositions" className="abtn abtn--primary">{t('Découvrir les collections')}</Link>
        </div>
      )}

      {orders && orders.length > 0 && (
        <ul className="olist">
          {orders.map((o) => (
            <li key={o.number}>
              <Link to={`/account/commandes/${o.number}`} className="olist__row">
                {o.thumb ? <img className="olist__thumb" src={mediaUrl(o.thumb)} alt="" loading="lazy" /> : <span className="olist__thumb" />}
                <span className="olist__main">
                  <strong className="olist__number">{o.number}</strong>
                  <span className="olist__title">{names(o.slug, { title: o.title }).title}{o.itemCount > 2 && <>{' '}{t('et {count} autres', { count: o.itemCount - 1 })}</>}{o.itemCount === 2 && <>{' '}{t('et 1 autre')}</>}</span>
                  <span className="olist__date">{date(o.createdAt)}</span>
                </span>
                <span className={`ostatus ostatus--${o.status}`}>{STATUS_LABELS[o.status] ? t(STATUS_LABELS[o.status]) : o.statusLabel}</span>
                <span className="olist__total">{money(o.total)}</span>
                <span className="olist__go" aria-hidden="true">›</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default OrdersPage;
