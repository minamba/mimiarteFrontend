import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate } from '../../lib/i18n/router';
import { fetchAccount } from '../../lib/actions/accountActions';
import { isAuthenticated } from '../../lib/reducers/authReducer';
import { createCheckout, toCheckoutLine } from '../../lib/api/orderApi';
import { getErrorMessage, isPaymentMaintenance } from '../../lib/api/errors';
import { prixIndisponibles } from '../../lib/checkout/commandeDisponible';
import { useDevisIndisponible } from '../../lib/checkout/devisIndisponible';
import CommandeIndisponible from './CommandeIndisponible';
import '../cart/promoCodeLayout.css';
import { trackEvent } from '../../lib/analytics/tracker';
import { mediaUrl } from '../../lib/images/media';
import { useLang, useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { COUNTRIES } from '../account/countries';
import { countryName } from '../../lib/content/residenceCountries';
import useSiteMode, { PAYMENT_MAINTENANCE_TEXT, refreshSiteMode } from '../../lib/hooks/useSiteMode';
import useArtworkNames from '../../lib/hooks/useArtworkNames';
import { ApproxPrice } from '../common/ApproxPrice';
import { getAddresses } from '../../lib/api/accountApi';
import { closedText, codeDiscount, useCartQuote } from '../cart/CartPage';
import PromoCodeField, { promoErrorCodeOf } from '../cart/PromoCodeField';
import { setCartPromoCode } from '../../lib/actions/cartActions';
import AddressForm from '../addresses/AddressForm';
import { COUNTRY_NOT_SERVED_TEXT, DUTIES_TEXT, delayText, shippingErrorText, shippingFee, zoneFor } from '../shipping/shipping';
import { EMPTY_ADDRESS, addressName, isShippable, isValidPhone, oneLine, toPayload, validateAddress } from '../addresses/addressRules';

const EMPTY = { email: '', firstName: '', lastName: '', phone: '' };
const NEW = 'new';
const ACCOUNT = 'account';

// Message de validation en minuscule après « : » (« Adresse de livraison : indiquez la ville. »).
const lowerFirst = (message) => `${message.charAt(0).toLowerCase()}${message.slice(1)}`;

// Choix initial dans le carnet : la favorite si on y livre, sinon la première adresse livrable, sinon une nouvelle adresse.
export const initialShippingChoice = (book, allowed) => {
  const list = book?.shipping ?? [];
  const pick = list.find((a) => a.isDefault && isShippable(a, allowed)) ?? list.find((a) => isShippable(a, allowed));
  return pick ? String(pick.id) : NEW;
};

// Redirection vers la page de paiement (Stripe, ou paiement de test). Isolée pour les tests.
export const goTo = (url) => { window.location.assign(url); };

// Passage de commande : coordonnées et adresse (pré-remplies depuis le compte), récapitulatif, CGV, paiement.
// Fonctionne sans compte : le client recevra un lien de suivi par e-mail.
const CheckoutPage = () => {
  const t = useT();
  const lang = useLang();
  const { money } = useFormat();
  const names = useArtworkNames();
  const dispatch = useDispatch();
  const items = useSelector((s) => s.cart.items);
  const promoCode = useSelector((s) => s.cart.promoCode ?? null);
  const auth = useSelector((s) => s.auth);
  const account = useSelector((s) => s.account);
  const signedIn = isAuthenticated(auth);
  const site = useSiteMode();
  const [form, setForm] = useState(EMPTY);
  // E-mail envoyé au devis dès qu'il est valable (contrôles du code promo « une fois par personne » possibles).
  const quoteEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? form.email.trim() : null;
  const { quote, loading, error: quoteError } = useCartQuote(items, undefined, { promoCode, email: quoteEmail });
  // Code promo refusé à la commande (400 PROMO_…) : affiché près du champ, pour ce code seulement.
  const [promoRefusal, setPromoRefusal] = useState(null);
  const [terms, setTerms] = useState(false);
  // « Soft opt-in » (art. L.34-5 CPCE) : un acheteur reçoit les nouveautés sauf s'il coche cette case (décochée par défaut).
  const [refuseOffers, setRefuseOffers] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  // Commande refusée 503 PRIX_INDISPONIBLES : « Payer » désactivé jusqu'au prochain devis réussi.
  const [orderIndispo, setOrderIndispo] = useState(false);

  // Adresses (demande de Min's, 26/12/2026) : d'abord la FACTURATION (carnet, adresse de facturation du compte ou
  // saisie), puis la LIVRAISON, « identique à l'adresse de facturation » par défaut ; décochée : carnet ou saisie.
  const [book, setBook] = useState(null);
  // null : pas encore choisi par le client → choix par défaut calculé (favorite livrable), sans course entre chargements.
  const [chosenBilling, setChosenBilling] = useState(null);
  const [billing, setBilling] = useState(EMPTY_ADDRESS);
  const [saveBilling, setSaveBilling] = useState(false);
  const [shippingSame, setShippingSame] = useState(true);
  const [chosenShipping, setChosenShipping] = useState(null);
  const [shipping, setShipping] = useState(EMPTY_ADDRESS);
  const [saveShipping, setSaveShipping] = useState(false);

  useEffect(() => { document.title = `${t('Commande')} · Mimiarte`; }, [t]);
  useEffect(() => {
    if (signedIn && !account.loaded && !account.loading && !account.error) dispatch(fetchAccount());
  }, [signedIn, account.loaded, account.loading, account.error, dispatch]);

  // Carnet d'adresses (client connecté). En cas d'échec : saisie d'une adresse, comme un invité.
  useEffect(() => {
    if (!signedIn) { setBook(null); return undefined; }
    let alive = true;
    getAddresses().then(({ data }) => { if (alive) setBook(data); }).catch(() => {});
    return () => { alive = false; };
  }, [signedIn]);

  // Client connecté : coordonnées reprises du compte, non modifiables ici (le client les change dans « Mes informations »).
  // La fiche fait foi (repli : le compte de connexion) ; reprise chaque fois qu'elle arrive ou change.
  useEffect(() => {
    if (!signedIn) return;
    const p = account.profile;
    setForm({
      email: p?.email || auth.user?.email || '',
      firstName: p?.firstName || auth.user?.firstName || '',
      lastName: p?.lastName || auth.user?.lastName || '',
      phone: p?.phone || '',
    });
  }, [signedIn, account.profile, auth.user]);

  const allowed = quote?.shippingCountries;
  const countries = useMemo(() => (allowed?.length ? COUNTRIES.filter(([c]) => allowed.includes(c)) : COUNTRIES.filter(([c]) => c === 'FR')), [allowed]);

  // Adresse de facturation du compte, proposée quand elle diffère de la livraison favorite.
  const accountBilling = book && !book.billingSameAsShipping ? book.billing : null;
  const billingChoice = chosenBilling ?? initialShippingChoice(book, allowed);
  const shippingChoice = chosenShipping ?? initialShippingChoice(book, allowed);
  const carnet = book?.shipping ?? [];
  const fromCarnet = (choice) => carnet.find((a) => String(a.id) === choice);
  const billingCountry = billingChoice === NEW ? billing.country : billingChoice === ACCOUNT ? accountBilling?.country : fromCarnet(billingChoice)?.country;
  // Pays de livraison : celui de la facturation tant que « identique » est coché.
  const shipCountry = shippingSame ? billingCountry : shippingChoice === NEW ? shipping.country : fromCarnet(shippingChoice)?.country;
  // Devis du pays de livraison choisi (frais serveur) : hook appelé avant tout retour anticipé.
  const countryForQuote = shipCountry;
  const { quote: shipQuote } = useCartQuote(items, countryForQuote || undefined, { promoCode, email: quoteEmail });
  useEffect(() => { if (quote) setOrderIndispo(false); }, [quote]);
  useEffect(() => { if (shipQuote) setOrderIndispo(false); }, [shipQuote]);
  const devisIndispo = useDevisIndisponible();   // devis du panier ou de la livraison refusé 503
  const indispo = devisIndispo || orderIndispo;

  if (!items.length) return <Navigate to="/cart" replace />;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  // Client connecté : coordonnées du compte, en lecture seule. Prénom et nom manquants (fiche chargée) : à compléter dans le compte.
  const contactMissing = signedIn && account.loaded
    && (!form.firstName.trim() || !form.lastName.trim() || !form.phone.trim() || !account.profile?.country);
  // Le client tape une adresse : ce choix est gardé, même si le carnet arrive ensuite.
  const typeShipping = (value) => { setChosenShipping(NEW); setShipping(value); };
  const typeBilling = (value) => { setChosenBilling(NEW); setBilling(value); };
  const contactName = { firstName: form.firstName, lastName: form.lastName };
  // Frais calculés par le serveur pour le pays choisi (tarifs par pays et format de l'admin « Livraison ») ;
  // à défaut (réponse ancienne), miroir des zones.
  const serverShip = shipCountry && shipQuote && 'shippingAvailable' in shipQuote
    && shipQuote.shippingCountry === String(shipCountry).trim().toUpperCase();
  const shipItems = (quote?.lines ?? []).filter((l) => l.available).reduce((n, l) => n + (l.quantity || 0), 0);
  const shipZone = serverShip ? (shipQuote.shippingAvailable ? shipQuote.shippingZone : null) : zoneFor(quote?.shippingZones, shipCountry);
  const shipFee = serverShip
    ? (shipQuote.shippingAvailable ? shipQuote.shipping : null)
    : quote?.shippingZones ? shippingFee(quote.shippingZones, shipCountry, shipItems) : 0;
  // B010 : message choisi d'après le motif du serveur (shippingErrorCode), donc traduit par t() ci-dessous.
  const shipError = (serverShip ? shippingErrorText(shipQuote) : null) ?? COUNTRY_NOT_SERVED_TEXT;
  const total = quote ? Math.round((quote.subtotal + (shipFee ?? 0)) * 100) / 100 : null;

  // Adresses envoyées au serveur (qui revérifie tout : appartenance au carnet, pays livré, champs).
  // Contrat inchangé : shippingAddressId | shippingAddress, billingSameAsShipping, useAccountBilling | billingAddress.
  const addressPayload = () => {
    if (billingChoice === NEW) {
      const problem = validateAddress(billing, { requireName: false });
      if (problem) return { error: t('Adresse de facturation : {message}', { message: lowerFirst(t(problem)) }) };
    }
    if (shippingSame) {
      // Une seule adresse, de facturation et de livraison.
      const payload = { billingSameAsShipping: true };
      if (billingChoice === NEW) {
        payload.shippingAddress = toPayload(billing);
        payload.saveShippingAddress = signedIn && saveBilling;
      } else if (billingChoice === ACCOUNT) payload.shippingAddress = toPayload(accountBilling);
      else payload.shippingAddressId = Number(billingChoice);
      return { payload };
    }
    const payload = { billingSameAsShipping: false };
    if (shippingChoice === NEW) {
      const problem = validateAddress(shipping, { requireName: false });
      if (problem) return { error: t('Adresse de livraison : {message}', { message: lowerFirst(t(problem)) }) };
      payload.shippingAddress = toPayload(shipping);
      payload.saveShippingAddress = signedIn && saveShipping;
    } else {
      payload.shippingAddressId = Number(shippingChoice);
    }
    if (billingChoice === ACCOUNT) payload.useAccountBilling = true;
    else if (billingChoice === NEW) {
      payload.billingAddress = toPayload(billing);
      payload.saveBillingAddress = signedIn && saveBilling;
    } else payload.billingAddress = toPayload(fromCarnet(billingChoice));
    return { payload };
  };
  const closed = closedText(site, quote, t);
  const unavailable = quote?.lines?.some((l) => !l.available);
  const refusedCode = promoRefusal && promoRefusal.code === promoCode ? promoRefusal.errorCode : null;
  const codeInvalid = Boolean(promoCode) && (Boolean(refusedCode) || (quote?.promoCode?.code === promoCode && quote.promoCode.valid === false));
  const setCode = (c) => { setPromoRefusal(null); setError(null); dispatch(setCartPromoCode(c)); };
  const blocked = indispo || Boolean(closed) || quote?.paymentMode === 'indisponible' || unavailable;

  // Ce qui manque encore pour payer (null : tout est prêt). Tant qu'il manque quelque chose, le bouton « Payer » est grisé.
  const missing = () => {
    if (signedIn) {
      if (!account.loaded) return t('Chargement de vos coordonnées…');
      if (contactMissing) return t('Complétez votre prénom, votre nom, votre pays et votre téléphone dans « Mes informations ».');
      if (!isValidPhone(form.phone)) return t('Le numéro de téléphone de votre compte n’est pas valide : corrigez-le dans « Mes informations ».');
    } else {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return t('Indiquez une adresse e-mail valide.');
      if (!form.firstName.trim() || !form.lastName.trim()) return t('Indiquez votre prénom et votre nom.');
      if (!form.phone.trim()) return t('Indiquez votre numéro de téléphone : il sert uniquement au livreur.');
      if (!isValidPhone(form.phone)) return t('Le numéro de téléphone n’est pas valide.');
    }
    const addresses = addressPayload();
    if (addresses.error) return addresses.error;
    if (codeInvalid) return t('Ce code promo n’est pas valable : retirez-le pour payer.');
    if (!terms) return t('Acceptez les conditions générales de vente pour continuer.');
    return null;
  };
  const todo = missing();

  const submit = async (e) => {
    e.preventDefault();
    if (sending || blocked) return;
    if (todo) { setError(todo); return; }
    const addresses = addressPayload();
    setSending(true);
    setError(null);
    trackEvent('begin_checkout', { value: quote?.total, slugs: items.map((i) => i.slug), numItems: items.reduce((n, i) => n + (i.quantity || 0), 0) });
    try {
      const { data } = await createCheckout({
        ...form, ...addresses.payload, acceptTerms: terms, refuseOffers, language: lang, lines: items.map(toCheckoutLine), promoCode: promoCode || null,
      });
      goTo(data.redirectUrl);
    } catch (err) {
      const promoError = promoCode ? promoErrorCodeOf(err) : null;
      // Maintenance décidée pendant la saisie : message traduit, et le mode est relu (le bouton « Payer » se grise).
      if (isPaymentMaintenance(err)) { setError(t(PAYMENT_MAINTENANCE_TEXT)); refreshSiteMode(); }
      // Code promo refusé (une fois par personne, première commande…) : message près du champ ; le client peut le retirer et payer.
      else if (promoError) setPromoRefusal({ code: promoCode, errorCode: promoError });
      else if (prixIndisponibles(err)) setOrderIndispo(true);
      else setError(getErrorMessage(err));
      setSending(false);
    }
  };

  return (
    <section className="checkout container" data-clarity-mask="True">
      <nav className="checkout__crumbs" aria-label={t('Étapes')}>
        <Link to="/cart">{t('Panier')}</Link><span aria-hidden="true">›</span>
        <strong aria-current="step">{t('Livraison')}</strong><span aria-hidden="true">›</span>
        <span>{t('Paiement')}</span>
      </nav>
      <h1 className="checkout__title">{t('Votre commande')}</h1>

      <form className="checkout__grid" onSubmit={submit} noValidate>
        <div className="checkout__form">
          <fieldset className="checkout__block">
            <legend>{t('Vos coordonnées')}</legend>
            {signedIn ? (
              <div className="checkout__contact checkout__field--full">
                <dl className="checkout__contactlist">
                  <div><dt>{t('E-mail')}</dt><dd>{form.email || '—'}</dd></div>
                  <div><dt>{t('Prénom')}</dt><dd>{form.firstName || <em>{t('À compléter')}</em>}</dd></div>
                  <div><dt>{t('Nom')}</dt><dd>{form.lastName || <em>{t('À compléter')}</em>}</dd></div>
                  <div><dt>{t('Téléphone')} <small>{t('(uniquement pour le livreur)')}</small></dt><dd>{form.phone || <em>{t('À compléter')}</em>}</dd></div>
                  <div><dt>{t('Pays')}</dt><dd>{account.profile?.country ? t(countryName(account.profile.country)) : <em>{t('À compléter')}</em>}</dd></div>
                </dl>
                {contactMissing ? (
                  <p className="checkout__hint checkout__hint--alert" role="alert">
                    {t('Votre prénom, votre nom, votre pays et votre téléphone sont nécessaires pour commander.')}{' '}
                    <Link to="/account">{t('Complétez « Mes informations »')}</Link>{t(', puis revenez à votre commande.')}
                  </p>
                ) : (
                  <p className="checkout__hint">
                    {t('Les coordonnées de votre compte.')}{' '}
                    <Link to="/account">{t('Les modifier dans « Mes informations »')}</Link>
                  </p>
                )}
              </div>
            ) : (
            <>
            <p className="checkout__hint">
              {t('Pas besoin de compte : vous recevrez par e-mail un lien pour suivre votre commande.')}
            </p>
            <label className="checkout__field checkout__field--full">
              <span>{t('E-mail')}</span>
              <input type="email" required autoComplete="email" value={form.email} onChange={set('email')} />
            </label>
            <label className="checkout__field">
              <span>{t('Prénom')}</span>
              <input required autoComplete="given-name" value={form.firstName} onChange={set('firstName')} />
            </label>
            <label className="checkout__field">
              <span>{t('Nom')}</span>
              <input required autoComplete="family-name" value={form.lastName} onChange={set('lastName')} />
            </label>
            <label className="checkout__field checkout__field--full">
              <span>{t('Téléphone')} <small>{t('(uniquement pour le livreur)')}</small></span>
              <input type="tel" required autoComplete="tel" inputMode="tel" placeholder="06 12 34 56 78" value={form.phone} onChange={set('phone')} />
            </label>
            </>
            )}
          </fieldset>

          <fieldset className="checkout__block">
            <legend>{t('Adresse de facturation')}</legend>
            {(carnet.length > 0 || accountBilling) && (
              <div className="checkout__field--full addr__choices" role="radiogroup" aria-label={t('Choisir l’adresse de facturation')}>
                {accountBilling && (
                  <label className={`addr__choice ${billingChoice === ACCOUNT ? 'is-checked' : ''}`}>
                    <input type="radio" name="billing-choice" value={ACCOUNT} checked={billingChoice === ACCOUNT} onChange={() => setChosenBilling(ACCOUNT)} />
                    <span><strong>{t('Mon adresse de facturation')}</strong><span className="addr__oneline">{oneLine(accountBilling, t)}</span></span>
                  </label>
                )}
                {carnet.map((a) => (
                  <label key={a.id} className={`addr__choice ${billingChoice === String(a.id) ? 'is-checked' : ''}`}>
                    <input type="radio" name="billing-choice" value={a.id} checked={billingChoice === String(a.id)}
                      onChange={() => setChosenBilling(String(a.id))} />
                    <span>
                      <strong>{a.label || addressName(a) || t('Adresse')}</strong>
                      {a.isDefault && <span className="tag tag--gold addr__fav">{t('Favorite')}</span>}
                      <span className="addr__oneline">{oneLine({ ...a, label: null }, t)}</span>
                    </span>
                  </label>
                ))}
                <label className={`addr__choice ${billingChoice === NEW ? 'is-checked' : ''}`}>
                  <input type="radio" name="billing-choice" value={NEW} checked={billingChoice === NEW} onChange={() => {
                    setChosenBilling(NEW);
                    setBilling((b) => (b.lastName ? b : { ...b, ...contactName }));   // nom des coordonnées proposé
                  }} />
                  <span><strong>{t('Nouvelle adresse')}</strong></span>
                </label>
              </div>
            )}
            {billingChoice === NEW && (
              <>
                {/* Adresse aussi utilisée pour la livraison : seulement les pays livrés. */}
                <AddressForm variant="checkout" value={billing} onChange={typeBilling} withPhone={false} collapseOptional
                  countries={shippingSame ? countries : undefined} withName={!shippingSame} />
                {signedIn && (
                  <label className="check checkout__field--full">
                    <input type="checkbox" checked={saveBilling} onChange={(e) => setSaveBilling(e.target.checked)} />
                    <span>{t(shippingSame ? 'Enregistrer dans mes adresses' : 'Enregistrer comme mon adresse de facturation')}</span>
                  </label>
                )}
              </>
            )}
          </fieldset>

          <fieldset className="checkout__block">
            <legend>{t('Adresse de livraison')}</legend>
            <label className="check checkout__field--full">
              <input type="checkbox" checked={shippingSame} onChange={(e) => setShippingSame(e.target.checked)} />
              <span>{t('Identique à l’adresse de facturation')}</span>
            </label>
            {!shippingSame && carnet.length > 0 && (
              <div className="checkout__field--full addr__choices" role="radiogroup" aria-label={t('Choisir l’adresse de livraison')}>
                {carnet.map((a) => {
                  const ok = isShippable(a, allowed);
                  return (
                    <label key={a.id} className={`addr__choice ${shippingChoice === String(a.id) ? 'is-checked' : ''} ${ok ? '' : 'is-disabled'}`}>
                      <input type="radio" name="shipping-choice" value={a.id} checked={shippingChoice === String(a.id)} disabled={!ok}
                        onChange={() => setChosenShipping(String(a.id))} />
                      <span>
                        <strong>{a.label || addressName(a) || t('Adresse')}</strong>
                        {a.isDefault && <span className="tag tag--gold addr__fav">{t('Favorite')}</span>}
                        <span className="addr__oneline">{oneLine({ ...a, label: null }, t)}</span>
                        {!ok && <small className="addr__warn">{t('Nous ne livrons pas encore dans ce pays.')}</small>}
                      </span>
                    </label>
                  );
                })}
                <label className={`addr__choice ${shippingChoice === NEW ? 'is-checked' : ''}`}>
                  <input type="radio" name="shipping-choice" value={NEW} checked={shippingChoice === NEW}
                    onChange={() => setChosenShipping(NEW)} />
                  <span><strong>{t('Nouvelle adresse')}</strong></span>
                </label>
              </div>
            )}
            {!shippingSame && shippingChoice === NEW && (
              <>
                <AddressForm variant="checkout" value={shipping} onChange={typeShipping} countries={countries} collapseOptional
                  withName={false} withPhone={false} />
                {signedIn && (
                  <label className="check checkout__field--full">
                    <input type="checkbox" checked={saveShipping} onChange={(e) => setSaveShipping(e.target.checked)} />
                    <span>{t('Enregistrer dans mes adresses')}</span>
                  </label>
                )}
              </>
            )}
          </fieldset>
        </div>

        <aside className="checkout__summary" aria-label={t('Récapitulatif')}>
          <h2 className="cart__summary-title">{t('Récapitulatif')}</h2>
          {quoteError && <p className="alert alert--error" role="alert">{quoteError}</p>}
          <ul className="checkout__lines">
            {(quote?.lines ?? []).map((l) => (
              <li key={l.index} className={l.available ? '' : 'is-unavailable'}>
                {l.image ? <img src={mediaUrl(l.image)} alt="" className="checkout__thumb" /> : <span className="checkout__thumb" />}
                <span className="checkout__line-info">
                  <strong>{names(items[l.index]?.slug, { title: l.title ?? items[l.index]?.title }).title}</strong>
                  <small>{l.available ? `${t(l.finishLabel)} · ${l.sizeLabel}${l.quantity > 1 ? ` · × ${l.quantity}` : ''}` : t(l.error)}</small>
                </span>
                <span>
                  {l.lineTotal != null ? money(l.lineTotal) : '—'}
                  {l.codeDiscountUnit > 0 && quote?.promoCode?.code && (
                    <small className="cartitem__code">{t('Code {code} : −{amount}', { code: quote.promoCode.code, amount: money(l.codeDiscountUnit * (l.quantity || 1)) })}</small>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <PromoCodeField className="checkout__promocode" code={promoCode} result={quote?.promoCode} errorCode={refusedCode} checking={loading}
            onApply={setCode} onRemove={() => setCode(null)} />
          <dl className="cart__sums">
            {codeDiscount(quote, promoCode) != null && !refusedCode && (
              <div className="promocode__sum">
                <dt>{t('Code promo {code}', { code: promoCode })}</dt><dd>−{money(codeDiscount(quote, promoCode))}</dd>
              </div>
            )}
            <div><dt>{t('Livraison')}</dt><dd className={shipFee ? '' : 'cartcard__free'}>{shipFee == null ? '—' : shipFee > 0 ? money(shipFee) : t('Offerte')}</dd></div>
            <div className="cart__total"><dt>{t('Total')}</dt><dd>{quote ? money(total) : '…'}{quote && <ApproxPrice value={total} />}</dd></div>
          </dl>
          {shipZone && (
            <p className="cart__vat checkout__delay">
              {t('Livraison estimée : {delay} après expédition.', { delay: delayText(shipZone, t) })}{' '}
              <Link to="/livraison" target="_blank">{t('Livraison internationale')}</Link>
            </p>
          )}
          {shipZone?.dutiesNotice && <p className="alert checkout__duties" role="note">{t(DUTIES_TEXT)}</p>}
          {quote?.shippingZones && shipCountry && !shipZone && <p className="alert alert--error" role="alert">{t(shipError)}</p>}
          {quote?.vatNotice && <p className="cart__vat">{t(quote.vatNotice)}</p>}

          <label className="checkout__terms">
            <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
            <span>
              {t('J’accepte les')} <Link to="/legal/cgv" target="_blank">{t('conditions générales de vente')}</Link>.
            </span>
          </label>

          <label className="checkout__terms checkout__offers">
            <input type="checkbox" checked={refuseOffers} onChange={(e) => setRefuseOffers(e.target.checked)} />
            <span>
              {t('Je ne souhaite pas recevoir par e-mail les nouveautés et offres Mimiarte sur des œuvres similaires.')}
            </span>
          </label>

          {closed && <p className="alert alert--info" role="status">{closed}</p>}
          {!closed && quote?.paymentMode === 'indisponible' && <p className="alert alert--info" role="status">{t('Paiement indisponible pour le moment.')}</p>}
          {unavailable && <p className="alert alert--error">{t('Votre panier a changé :')} <Link to="/cart">{t('mettez-le à jour')}</Link>.</p>}
          {error && <p className="alert alert--error" role="alert">{error}</p>}

          <CommandeIndisponible visible={indispo} />
          <button type="submit" className="btn btn--gold checkout__pay" disabled={sending || loading || !quote || blocked || Boolean(todo)}
            aria-describedby={todo && !blocked ? 'checkout-todo' : undefined}>
            {sending ? t('Redirection vers le paiement…') : (quote ? t('Payer {amount}', { amount: money(quote.total) }) : t('Payer'))}
          </button>
          {todo && !blocked && <p id="checkout-todo" className="checkout__todo">{todo}</p>}
          {quote?.paymentMode === 'test' && (
            <p className="checkout__testnote">{t('Mode développement : aucune clé Stripe, le paiement sera simulé (aucun débit).')}</p>
          )}
          <p className="checkout__secure">{t('Paiement sécurisé par Stripe. Vos données bancaires ne transitent jamais par Mimiarte.')}</p>
        </aside>
      </form>
    </section>
  );
};

export default CheckoutPage;
