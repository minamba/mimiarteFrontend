import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Link } from '../../lib/i18n/router';
import { trackOrder } from '../../lib/api/orderApi';
import { getErrorMessage } from '../../lib/api/errors';
import { useT } from '../../lib/i18n/I18nProvider';
import OrderTracking from './OrderTracking';

// Suivi sans compte (/suivi/:jeton) : lien sécurisé reçu dans l'e-mail de confirmation.
const TrackOrderPage = () => {
  const t = useT();
  const { jeton } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = `${t('Suivi de commande')} · Mimiarte`;
    // Page privée : jamais indexée.
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [t]);

  useEffect(() => {
    let alive = true;
    setError(null);
    trackOrder(jeton)
      .then(({ data }) => { if (alive) setOrder(data); })
      .catch((e) => { if (alive) setError(e?.response?.status === 404 ? t('Ce lien de suivi n’est pas valide. Vérifiez qu’il est complet dans votre e-mail.') : getErrorMessage(e)); });
    return () => { alive = false; };
  }, [jeton]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="otrack-page container">
      <p className="eyebrow eyebrow--line">{t('Suivi de commande')}</p>
      {error && <p className="alert alert--error" role="alert">{error}</p>}
      {!order && !error && <p className="acct__state">{t('Chargement de votre commande…')}</p>}
      {order && (
        <OrderTracking order={order}>
          <p className="otrack__footer">
            {t('Une question sur votre commande ? Répondez simplement à l’e-mail de confirmation.')}
            {' '}{t('Vous avez un compte ?')} <Link to="/account/commandes">{t('Retrouvez toutes vos commandes')}</Link>.
          </p>
        </OrderTracking>
      )}
    </section>
  );
};

export default TrackOrderPage;
