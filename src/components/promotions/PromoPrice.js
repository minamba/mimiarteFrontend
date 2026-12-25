import { useEffect, useState } from 'react';
import { useT } from '../../lib/i18n/I18nProvider';
import { remaining } from '../../lib/hooks/usePromotions';
import './promotions.css';

// Pourcentage de remise arrondi (« −10 % ») ; null si rien à afficher.
export const discountPercent = (reference, price) => {
  if (reference == null || price == null || !(reference > price)) return null;
  const pct = Math.round((1 - price / reference) * 100);
  return pct > 0 ? pct : null;
};

// Prix remisé : prix normal barré (donné par le serveur), nouveau prix, pourcentage de remise et mention de l'offre.
export const PromoPrice = ({ promo, format, className = '' }) => {
  if (!promo) return null;
  const pct = discountPercent(promo.reference, promo.price);
  return (
    <span className={`promo-price ${className}`}>
      {promo.reference != null && <del className="promo-price__ref">{format(promo.reference)}</del>}
      <span className="promo-price__now">{format(promo.price)}</span>
      {(pct != null || promo.mention) && (
        <span className="promo-badge">
          {pct != null && <span className="promo-badge__pct">−{pct}&nbsp;%</span>}
          {pct != null && promo.mention && <span aria-hidden="true"> · </span>}
          {promo.mention}
        </span>
      )}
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

// « À partir de » d'une carte de liste (œuvre ou collection). promo = réponse du serveur (api/promotions/cards) : nouveau prix,
// prix barré LÉGAL seulement s'il est fourni (sinon mention seule), badge sobre. Sans promo : le texte habituel, inchangé.
// La phrase traduite garde sa place pour le prix (« À partir de {price} », « {price}起 ») : on la coupe autour du prix.
const MARK = '\u0000';   // caractère NUL écrit en échappement (jamais l'octet brut dans le source)
export const FromPrice = ({ from, promo, format, className = '', as: Tag = 'span' }) => {
  const t = useT();
  if (from == null && !promo) return null;
  if (!promo) return <Tag className={className}>{t('À partir de {price}', { price: format(from) })}</Tag>;
  const [before, after = ''] = t('À partir de {price}', { price: MARK }).split(MARK);
  return (
    <Tag className={`${className} promo-from`}>
      {before}
      <PromoPrice promo={promo} format={format} className="promo-price--card" />
      {after}
    </Tag>
  );
};
