import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from '../../lib/i18n/router';
import { removeFromCart, setCartPromoCode, setCartQuantity } from '../../lib/actions/cartActions';
import { quoteCart } from '../../lib/api/orderApi';
import { getErrorMessage } from '../../lib/api/errors';
import { prixIndisponibles } from '../../lib/checkout/commandeDisponible';
import { signalerDevis, useDevisIndisponible } from '../../lib/checkout/devisIndisponible';
import CommandeIndisponible from '../checkout/CommandeIndisponible';
import './promoCodeLayout.css';
import { mediaUrl } from '../../lib/images/media';
import { useLang, useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { tk } from '../../lib/i18n/keys';
import useArtworkNames from '../../lib/hooks/useArtworkNames';
import '../promotions/promotions.css';
import { ApproxPrice, CurrencyNote } from '../common/ApproxPrice';
import DeliveryTimes from '../common/DeliveryTimes';
import PromoCodeField from './PromoCodeField';
import useSiteMode, { MODE_TEXTS, PAYMENT_MAINTENANCE_TEXT, isMaintenance, reopenText } from '../../lib/hooks/useSiteMode';

// Panier recalculé par le serveur à chaque changement : les prix affichés sont ceux de l'offre réelle,
// jamais un prix gardé dans le navigateur. promoCode / email : code promo du panier et e-mail connu (24/12/2026).
// Trop d'essais de codes (429) : le devis est redemandé sans le code (le panier continue de marcher) et le code est
// marqué refusé (PROMO_TOO_MANY).
// Devis refusé 503 PRIX_INDISPONIBLES (grille de prix illisible) : signalé à part (devisIndisponible), levé par le prochain devis réussi.
export const useCartQuote = (items, country, { promoCode = null, email = null } = {}) => {
  const lang = useLang();
  const [state, setState] = useState({ quote: null, loading: items.length > 0, error: null });
  const [devis] = useState(() => ({}));   // identité de ce devis (devisIndisponible)
  useEffect(() => () => signalerDevis(devis, false), [devis]);
  const signature = JSON.stringify([country ?? '', lang, promoCode ?? '', email ?? '', items.map((i) => [i.key, i.quantity, i.artworkId])]);

  useEffect(() => {
    if (!items.length) { signalerDevis(devis, false); setState({ quote: null, loading: false, error: null }); return undefined; }
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    const t = setTimeout(() => {
      quoteCart(items, country, lang, { promoCode, email })
        .catch((e) => {
          if (!promoCode || e?.response?.status !== 429) throw e;
          return quoteCart(items, country, lang, { email }).then(({ data }) => ({
            data: { ...data, promoCode: { code: promoCode, valid: false, discount: 0, stackable: false, errorCode: 'PROMO_TOO_MANY', error: null } },
          }));
        })
        .then(({ data }) => {
          if (!alive) return;
          signalerDevis(devis, false);
          setState({ quote: data, loading: false, error: null });
        })
        .catch((e) => {
          if (!alive) return;
          const refuse = prixIndisponibles(e);
          signalerDevis(devis, refuse);
          setState({ quote: null, loading: false, error: refuse ? null : getErrorMessage(e) });
        });
    }, 150);
    return () => { alive = false; clearTimeout(t); };
  }, [signature]);   // eslint-disable-line react-hooks/exhaustive-deps

  return state;
};

// Remise du code promo à afficher (null : aucun code valable sur ce devis).
export const codeDiscount = (quote, code) => (quote?.promoCode?.valid && quote.promoCode.code === code && quote.promoCode.discount > 0
  ? quote.promoCode.discount : null);

// Message à afficher quand la boutique n'accepte pas de commande (mode du site).
// t (facultatif) : traduction des textes par défaut (le message saisi dans l'admin reste tel quel).
export const closedText = (site, quote, t = (x) => x) => {
  if (site.canBuy && (quote?.canBuy ?? true)) return null;
  const mode = quote && !quote.canBuy ? quote.siteMode : site.mode;
  // Maintenance : le panier marche, seul le paiement attend (message clair, traduit).
  if (isMaintenance({ mode }) || isMaintenance(site)) return t(PAYMENT_MAINTENANCE_TEXT);
  return [site.message || quote?.siteMessage || (MODE_TEXTS[mode]?.banner ? t(MODE_TEXTS[mode].banner) : t('Les commandes sont momentanément suspendues.')), reopenText(site.reopenAt)]
    .filter(Boolean).join(' ');
};

// Messages du serveur sur une ligne du panier (en français), traduits à l'affichage.
tk('Cette œuvre n’est plus disponible.');
tk('Cette finition n’est plus proposée pour cette œuvre : choisissez-en une autre sur sa fiche.');
tk('Quantité invalide.');

const QtyInput = ({ value, max, onChange, label }) => {
  const t = useT();
  return (
    <div className="cart__qty" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= 1} aria-label={t('Retirer un exemplaire')}>−</button>
      <span aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={t('Ajouter un exemplaire')}>+</button>
    </div>
  );
};

const CartPage = () => {
  const t = useT();
  const { money } = useFormat();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const items = useSelector((s) => s.cart.items);
  const promoCode = useSelector((s) => s.cart.promoCode ?? null);
  const email = useSelector((s) => s.auth?.user?.email ?? null);
  const site = useSiteMode();
  const { quote, loading, error } = useCartQuote(items, undefined, { promoCode, email });
  const indispo = useDevisIndisponible();
  const names = useArtworkNames();

  useEffect(() => { document.title = `${t('Panier')} · Mimiarte`; }, [t]);

  if (!items.length) {
    return (
      <section className="cart container">
        <p className="eyebrow eyebrow--line">{t('Votre sélection')}</p>
        <h1 className="cart__title">{t('Panier')}</h1>
        <div className="cart__empty">
          <p className="cart__empty-title">{t('Votre panier est vide.')}</p>
          <p>{t('Promenez-vous dans nos expositions : chaque œuvre est imprimée et encadrée pour vous, à la commande.')}</p>
          <Link to="/expositions" className="btn btn--gold">{t('Découvrir les expositions')}</Link>
        </div>
      </section>
    );
  }

  const lines = quote?.lines ?? [];
  const unavailable = lines.some((l) => !l.available);
  const closed = closedText(site, quote, t);
  const canCheckout = !indispo && quote && !unavailable && !closed && quote.paymentMode !== 'indisponible' && !loading;
  const max = quote?.maxQuantity ?? 10;

  return (
    <section className="cart container">
      <h1 className="sr-only">{t('Panier')}</h1>

      <div className="cartcard">
        <h2 className="cartcard__title">{t('Récapitulatif')}</h2>
        {error && <p className="alert alert--error" role="alert">{error}</p>}

        <ul className="cartcard__lines" aria-busy={loading} aria-label={t('Œuvres du panier')}>
          {items.map((item, index) => {
            const line = lines.find((l) => l.index === index);
            const price = line?.lineTotal;
            const { title, collection } = names(item.slug, { title: line?.title ?? item.title, collection: line?.collection ?? item.collection });
            const finish = t(line?.finishLabel ?? item.summary);
            return (
              <li key={item.key} className={`cartitem ${line && !line.available ? 'is-unavailable' : ''}`}>
                <Link to={`/artworks/${item.slug}`} className="cartitem__thumb" tabIndex={-1} aria-hidden="true">
                  {(line?.image || item.image)
                    ? <img src={line?.image ? mediaUrl(line.image) : item.image} alt="" loading="lazy" />
                    : <span />}
                </Link>
                <div className="cartitem__info">
                  <Link to={`/artworks/${item.slug}`} className="cartitem__name">{title}</Link>
                  {collection && <span className="cartitem__muted">{t('Collection {name}', { name: collection })}</span>}
                  {finish && <span className="cartitem__finish">{finish}</span>}
                  {line?.sizeLabel && <span className="cartitem__muted">{line.sizeLabel}</span>}
                  {line && !line.available && <span className="cartitem__warn" role="alert">{t(line.error)}</span>}
                  {line?.promoMention && <span className="promo-badge cartitem__promo">{line.promoMention}</span>}
                  {line?.codeDiscountUnit > 0 && quote?.promoCode?.code && (
                    <span className="cartitem__code">
                      {t('Code {code} : −{amount}', { code: quote.promoCode.code, amount: money(line.codeDiscountUnit * item.quantity) })}
                    </span>
                  )}
                </div>
                <div className="cartitem__side">
                  <QtyInput value={item.quantity} max={max} label={t('Quantité de {title}', { title })}
                    onChange={(q) => dispatch(setCartQuantity(item.key, q))} />
                  <span className="cartitem__price">
                    {/* Prix barré (offre) : prix de référence légal du serveur seulement (le plus bas des 30 jours) */}
                    {price != null && line?.referenceUnitPrice != null && (
                      <del className="promo-price__ref">{money(line.referenceUnitPrice * item.quantity)}</del>
                    )}
                    {price != null ? money(price) : (loading ? '…' : '—')}
                    {line?.unitPrice != null && item.quantity > 1 && <small>{t('{price} l’unité', { price: money(line.unitPrice) })}</small>}
                  </span>
                  <button type="button" className="cartitem__remove" onClick={() => dispatch(removeFromCart(item.key))}>
                    {t('Retirer')}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <PromoCodeField className="cartcard__promocode" code={promoCode} result={quote?.promoCode} checking={loading}
          onApply={(c) => dispatch(setCartPromoCode(c))} onRemove={() => dispatch(setCartPromoCode(null))} />

        <dl className="cartcard__sums">
          {codeDiscount(quote, promoCode) != null && (
            <div className="promocode__sum">
              <dt>{t('Code promo {code}', { code: promoCode })}</dt><dd>−{money(codeDiscount(quote, promoCode))}</dd>
            </div>
          )}
          <div><dt>{t('Sous-total')}</dt><dd>{quote ? money(quote.subtotal) : '…'}</dd></div>
          <div><dt>{t('Livraison')}</dt>
            <dd className={quote && quote.shipping > 0 ? '' : 'cartcard__free'}>{quote && quote.shipping > 0 ? money(quote.shipping) : t('Offerte')}</dd>
          </div>
          {/* Panier sans adresse : France (offerte). Autres pays : frais et délais affichés à la commande, avant le paiement. */}
          <div className="cartcard__intl"><dt className="sr-only">{t('Livraison internationale')}</dt>
            <dd><small>{t('Offerte dans l’Union européenne. Autres pays : frais et délai à l’étape suivante.')}{' '}<Link to="/livraison">{t('Livraison internationale')}</Link></small></dd>
          </div>
        </dl>
        <div className="cartcard__total">
          <span>{t('Total')}</span>
          <strong>{quote ? money(quote.total) : '…'}</strong>
        </div>
        {quote && <ApproxPrice value={quote.total} className="cartcard__approx" />}
        {quote?.vatNotice && <p className="cartcard__vat">{t(quote.vatNotice)}</p>}
        <CurrencyNote className="cartcard__curr" />

        {closed && <p className="alert alert--info" role="status">{closed}</p>}
        {!closed && quote?.paymentMode === 'indisponible' && (
          <p className="alert alert--info" role="status">{t('Paiement indisponible pour le moment. Réessayez un peu plus tard.')}</p>
        )}
        {unavailable && <p className="alert alert--error">{t('Retirez ou modifiez les œuvres signalées pour continuer.')}</p>}

        <CommandeIndisponible visible={indispo} />
        <button type="button" className="cartcard__cta" disabled={!canCheckout} onClick={() => navigate('/commande')}>
          {t('Passer commande')} <span aria-hidden="true">→</span>
        </button>
        <DeliveryTimes className="cartcard__delivery" />

        <p className="cartcard__secure">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /><circle cx="12" cy="15.2" r="1.3" /></svg>
          <span>{t('Paiement sécurisé avec')} <strong>Stripe</strong></span>
        </p>
        <ul className="cartcard__pay" aria-label={t('Moyens de paiement acceptés')}>
          <li className="paybadge paybadge--visa" aria-label="Visa"><span aria-hidden="true">VISA</span></li>
          <li className="paybadge" aria-label="Mastercard">
            <svg className="paybadge__mc" viewBox="0 0 36 20" aria-hidden="true" focusable="false">
              <circle cx="12" cy="10" r="10" fill="#EB001B" />
              <circle cx="24" cy="10" r="10" fill="#F79E1B" />
              <path d="M18 2a10 10 0 0 1 0 16a10 10 0 0 1 0-16z" fill="#FF5F00" />
            </svg>
          </li>
          <li className="paybadge paybadge--wallet paybadge--apple" aria-label="Apple Pay">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path fill="#000" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
            </svg>
            <span aria-hidden="true">Pay</span>
          </li>
          <li className="paybadge paybadge--wallet paybadge--google" aria-label="Google Pay">
            <svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
            <span aria-hidden="true">Pay</span>
          </li>
        </ul>

        <ul className="cartcard__trust">
          <li>
            <svg viewBox="0 0 32 24" aria-hidden="true" focusable="false"><path d="M2 5h17v12H2zM19 9h6l4 4.5V17h-10z" /><circle cx="8" cy="19" r="2.4" /><circle cx="24" cy="19" r="2.4" /></svg>
            <span><strong>{t('Livraison suivie offerte')}</strong></span>
          </li>
          <li>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="1" /><rect x="7" y="7" width="10" height="10" /></svg>
            <span><strong>{t('Imprimé et encadré à la commande')}</strong><small>{t('en atelier européen')}</small></span>
          </li>
        </ul>

        <Link to="/expositions" className="cartcard__continue"><span aria-hidden="true">←</span> <u>{t('Continuer la visite')}</u></Link>
      </div>
    </section>
  );
};

export default CartPage;
