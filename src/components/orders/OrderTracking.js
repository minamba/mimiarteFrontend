import { Link } from '../../lib/i18n/router';
import { mediaUrl } from '../../lib/images/media';
import { trackingView } from '../../lib/content/orderTracking';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import useArtworkNames from '../../lib/hooks/useArtworkNames';

// Icônes de la frise (trait fin, comme le reste du site).
const PATHS = {
  check: <path d="m5 12.5 4.2 4.2L19 7" />,
  brush: <><path d="M14.5 4.5 19.5 9.5 11 18l-5-5Z" /><path d="M6 13c-2 0-3 1.6-3 3.4V20h3.6C8.4 20 10 19 10 17" /></>,
  frame: <><rect x="3.5" y="4.5" width="17" height="15" rx="1" /><rect x="7" y="8" width="10" height="8" /></>,
  truck: <><path d="M2 6h11v10H2zM13 9.5h4.5L21 13v3h-8" /><circle cx="6" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></>,
  home: <><path d="M3.5 11 12 4l8.5 7" /><path d="M6 9.5V20h12V9.5" /><path d="M10 20v-5h4v5" /></>,
};

const StepIcon = ({ name }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {PATHS[name]}
  </svg>
);

// Carte « Ma commande » (maquette validée) : numéro, lignes, encart sombre « Votre œuvre », frise verticale de 5 étapes.
// Utilisée par l'espace client (/account/commandes/:numero) et par le suivi sans compte (/suivi/:jeton).
const OrderTracking = ({ order, children }) => {
  const t = useT();
  const names = useArtworkNames();
  const { money, date } = useFormat();
  const view = trackingView(order);
  const parcel = view.parcel;

  return (
    <article className="otrack" aria-labelledby="otrack-title" data-clarity-mask="True">
      <header className="otrack__head">
        <h2 id="otrack-title" className="otrack__title">{t('Ma commande')}</h2>
        <span className="otrack__number">{order.number}</span>
      </header>
      <p className="otrack__meta">
        {order.createdAt && <>{t('Passée le {date}', { date: date(order.createdAt) })}</>}
        {order.testPayment && <span className="otrack__test"> · {t('paiement de test')}</span>}
      </p>

      <ul className="otrack__items">
        {order.items.map((i) => (
          <li key={`${i.slug}-${i.size}-${i.frame}-${i.mat ?? ''}`} className="otrack__item">
            {i.image
              ? <img className="otrack__thumb" src={mediaUrl(i.image)} alt="" loading="lazy" />
              : <span className="otrack__thumb otrack__thumb--empty" aria-hidden="true" />}
            <div className="otrack__info">
              <Link to={`/artworks/${i.slug}`} className="otrack__name">{names(i.slug, i).title}</Link>
              {i.collection && <span className="otrack__line">{t('Collection {name}', { name: names(i.slug, i).collection })}</span>}
              <span className="otrack__line">{i.sizeLabel}</span>
              <span className="otrack__line">{t(i.finishLabel)}</span>
              {i.quantity > 1 && <span className="otrack__line">{t('Quantité : {count}', { count: i.quantity })}</span>}
              {i.codeDiscountUnit > 0 && order.promoCode && (
                <span className="otrack__line cartitem__code">
                  {t('Code {code} : −{amount}', { code: order.promoCode, amount: money(i.codeDiscountUnit * (i.quantity || 1)) })}
                </span>
              )}
            </div>
            <strong className="otrack__price">{money(i.lineTotal)}</strong>
          </li>
        ))}
      </ul>

      <dl className="otrack__totals">
        {/* Code promo de la commande (24/12/2026) : « Code promo BIENVENUE10 : −12,50 € » */}
        {order.promoCode && order.promoCodeDiscount > 0 && (
          <div className="promocode__sum"><dt>{t('Code promo {code}', { code: order.promoCode })}</dt><dd>−{money(order.promoCodeDiscount)}</dd></div>
        )}
        <div><dt>{t('Livraison')}</dt><dd>{order.shipping ? money(order.shipping) : t('Offerte')}</dd></div>
        <div className="otrack__total"><dt>{t('Total')}</dt><dd>{money(order.total)}</dd></div>
        {order.vatNotice && <p className="otrack__vat">{t(order.vatNotice)}</p>}
      </dl>

      <section className={`otrack__story ${view.offTrack ? 'otrack__story--alert' : ''}`} aria-live="polite">
        <p className="otrack__kicker">{t('Votre œuvre')}</p>
        <h3 className="otrack__story-title">{t(view.message.title)}</h3>
        <p className="otrack__story-text">{t(view.message.text)}</p>
      </section>

      <ol className={`otrack__steps ${view.offTrack ? 'is-paused' : ''}`} aria-label={t('Étapes de votre commande')}>
        {view.steps.map((s) => (
          <li key={s.key} className={`otrack__step is-${s.state}`} aria-current={s.state === 'current' ? 'step' : undefined}>
            <span className="otrack__icon"><StepIcon name={s.state === 'done' ? 'check' : s.icon} /></span>
            <span className="otrack__step-body">
              <span className="otrack__step-label">{t(s.label)}</span>
              {s.number === 4 && parcel && (s.state !== 'todo') && (
                <span className="otrack__parcel">
                  {parcel.status && <strong className="otrack__parcel-status">{parcel.status}</strong>}
                  <span>{[parcel.carrier, parcel.number].filter(Boolean).join(' · ')}</span>
                  {parcel.url && (
                    <a className="otrack__parcel-link" href={parcel.url} target="_blank" rel="noopener noreferrer">
                      {parcel.carrier ? t('Suivre mon colis chez {carrier}', { carrier: parcel.carrier }) : t('Suivre mon colis chez le transporteur')} <span aria-hidden="true">↗</span>
                    </a>
                  )}
                </span>
              )}
              {s.number === 5 && s.current && order.deliveredAt && (
                <span className="otrack__parcel">{t('Livrée le {date}', { date: date(order.deliveredAt) })}</span>
              )}
            </span>
            {s.state === 'current' && <span className="otrack__now">{t('Étape actuelle')}</span>}
          </li>
        ))}
      </ol>

      {children}
    </article>
  );
};

export default OrderTracking;
