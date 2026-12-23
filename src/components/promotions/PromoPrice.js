import { useEffect, useState } from 'react';
import { useT } from '../../lib/i18n/I18nProvider';
import { remaining } from '../../lib/hooks/usePromotions';
import './promotions.css';

// Prix remisé : prix barré SEULEMENT si le serveur a donné le prix de référence légal (le plus bas des 30 jours avant
// la remise, art. L112-1-1 du Code de la consommation) ; sinon la mention seule. Badge sobre, jamais « soldes ».
export const PromoPrice = ({ promo, format, className = '' }) => {
  const t = useT();
  if (!promo) return null;
  return (
    <span className={`promo-price ${className}`}>
      {promo.reference != null && (
        <del className="promo-price__ref" title={t('Prix le plus bas des 30 jours précédant l’offre')}>{format(promo.reference)}</del>
      )}
      <span className="promo-price__now">{format(promo.price)}</span>
      {promo.mention && <span className="promo-badge">{promo.mention}</span>}
    </span>
  );
};

// Compte à rebours sobre jusqu'à la vraie date de fin (mis à jour chaque minute) ; rien si la date est passée.
export const PromoCountdown = ({ endsAt, mention, className = '' }) => {
  const t = useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  const left = remaining(endsAt, now);
  if (!left) return null;
  const text = left.days > 0
    ? t('Fin de l’offre dans {days} j {hours} h', { days: left.days, hours: left.hours })
    : t('Fin de l’offre dans {hours} h {minutes} min', { hours: left.hours, minutes: left.minutes });
  return (
    <p className={`promo-countdown ${className}`} role="timer" aria-live="off">
      {mention && <span className="promo-badge">{mention}</span>} {text}
    </p>
  );
};
