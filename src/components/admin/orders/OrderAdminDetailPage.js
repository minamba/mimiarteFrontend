import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  advanceOrder, cancelOrder, deleteOrder, getOrder, updateOrderDetails, resubmitOrder, setOrderAutoUpdate, setOrderNote, setOrderTracking, syncOrder,
} from '../../../lib/api/orderAdminApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { mediaUrl } from '../../../lib/images/media';
import { stepStates } from '../../../lib/content/orderTracking';
import { countryName } from '../../account/countries';
import ConfirmDialog from '../ConfirmDialog';
import OrderEditDialog from './OrderEditDialog';
import { StatusTag, formatDateTime, formatMoney } from './format';

const SITE = typeof window !== 'undefined' ? window.location.origin : '';

// Fiche d'une commande (admin) : lignes, paiement, livraison, fabrication (statut brut), frise, journal et actions.
const OrderAdminDetailPage = () => {
  const { id } = useParams();
  const location = useLocation();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState(null);
  const [tracking, setTracking] = useState({ carrier: '', trackingNumber: '', trackingUrl: '' });
  const [note, setNote] = useState('');
  const [simulate, setSimulate] = useState('');
  const [checkedUncertain, setCheckedUncertain] = useState(false);
  const [notify, setNotify] = useState(true);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [refund, setRefund] = useState(true);
  const [reason, setReason] = useState('');
  const [cancelNotify, setCancelNotify] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const navigate = useNavigate();

  const load = (o) => {
    setOrder(o);
    setTracking({ carrier: o.parcel.carrier ?? '', trackingNumber: o.parcel.number ?? '', trackingUrl: o.parcel.url ?? '' });
    setNote(o.note ?? '');
  };

  useEffect(() => {
    let alive = true;
    setError(null);
    getOrder(id)
      .then(({ data }) => { if (alive) load(data); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); });
    return () => { alive = false; };
  }, [id]);

  // Lance une action ; la fiche renvoyée par le serveur remplace l'affichage (même en cas de refus).
  const run = async (key, call, done) => {
    setBusy(key);
    setNotice(null);
    try {
      const { data } = await call();
      load(data);
      if (done) setNotice({ type: 'success', text: done });
      return true;
    } catch (e) {
      if (e?.response?.data?.order) load(e.response.data.order);
      setNotice({ type: 'error', text: getErrorMessage(e) });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const back = `/admin/orders${location.state?.back ?? ''}`;
  if (error) {
    return (
      <section className="apage">
        <Link className="apage__back" to={back}>← Commandes</Link>
        <div className="alert alert--error" role="alert">{error}</div>
      </section>
    );
  }
  if (!order) return <p className="state apage">Chargement de la commande…</p>;

  const o = order;
  const steps = stepStates(o.status, o.tracking.reachedStep);
  const closed = ['annulee', 'remboursee'].includes(o.status);
  const paid = Boolean(o.payment.paidAt);
  const canResubmit = ['confirmee', 'incident'].includes(o.status);
  // Envoi précédent resté sans réponse : le fabricant a peut-être déjà la commande (pas d'anti-doublon chez lui).
  const uncertain = Boolean(o.attention?.startsWith('Envoi incertain') && !o.fulfillment.providerOrderId);
  const margin = o.total - o.estimatedCost;

  return (
    <section className="apage apage--wide">
      <Link className="apage__back" to={back}>← Commandes</Link>
      <header className="apage__head">
        <div>
          <h1 className="apage__title">{o.number} <StatusTag status={o.status} label={o.statusLabel} /></h1>
          <p className="apage__sub">
            Passée le {formatDateTime(o.dates.createdAt)}
            {o.payment.mode === 'test' && <> · <span className="tag tag--draft">paiement de test</span></>}
            {' · '}<a href={`${SITE}/suivi/${o.trackingToken}`} target="_blank" rel="noopener noreferrer">Page de suivi du client</a>
          </p>
        </div>
        <div className="oadmin__head-actions">
          {!closed && <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setEditOpen(true)}>Modifier les informations…</button>}
          {!closed && (
            <button type="button" className="abtn abtn--ghost abtn--sm abtn--danger-text" onClick={() => setCancelOpen(true)}>
              {paid ? 'Annuler / rembourser…' : 'Annuler…'}
            </button>
          )}
          {o.deletable && <button type="button" className="abtn abtn--ghost abtn--sm abtn--danger-text" onClick={() => setDeleteOpen(true)}>Supprimer…</button>}
        </div>
      </header>

      {o.attention && (
        <div className="alert alert--error oadmin__attention" role="alert">
          <strong>À traiter : </strong>{o.attention}
          <button type="button" className="abtn abtn--ghost abtn--sm" disabled={busy === 'note'}
            onClick={() => run('note', () => setOrderNote(o.id, note, true), 'Point d’attention marqué comme traité.')}>
            Marquer comme traité
          </button>
        </div>
      )}
      {notice && <div className={`alert alert--${notice.type}`} role={notice.type === 'error' ? 'alert' : 'status'}>{notice.text}</div>}

      <div className="cdetail oadmin">
        {/* ---------------- Lignes */}
        <article className="tform__card cdetail__card cdetail__card--wide">
          <h2 className="cdetail__title">Œuvres</h2>
          <ul className="oadmin__items">
            {o.items.map((i) => (
              <li key={`${i.artworkId}-${i.size}-${i.frame}-${i.mat ?? ''}`}>
                {i.image ? <img src={mediaUrl(i.image)} alt="" className="oadmin__thumb" /> : <span className="oadmin__thumb" />}
                <span className="oadmin__item-info">
                  <Link to={`/admin/artworks/${i.artworkId}`}><strong>{i.title}</strong></Link>
                  <small>{i.collection ? `${i.collection} · ` : ''}{i.sizeLabel} · {i.finishLabel}</small>
                  <small className="muted">Codes : {i.support} / {i.size} / {i.frame}{i.mat ? ` / ${i.mat}` : ''}</small>
                  {i.promo && (
                    <small className="oadmin__promo">
                      Offre « {i.promo.name || i.promo.mention} » (n° {i.promo.offerId}) : −{formatMoney(i.promo.discountUnit)} par exemplaire,
                      {' '}prix avant remise {formatMoney(i.promo.originalUnitPrice)}{i.promo.mention ? ` · mention client : ${i.promo.mention}` : ''}
                    </small>
                  )}
                  {i.codeDiscountUnit > 0 && o.promoCode && (
                    <small className="oadmin__promo">Code promo {o.promoCode} : −{formatMoney(i.codeDiscountUnit)} par exemplaire</small>
                  )}
                </span>
                <span className="oadmin__qty">× {i.quantity}</span>
                <span className="oadmin__price">{formatMoney(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="oadmin__sums">
            {o.promoCode && (
              <div><dt>Code promo {o.promoCode}</dt><dd>−{formatMoney(o.promoCodeDiscount ?? 0)}</dd></div>
            )}
            <div><dt>Sous-total</dt><dd>{formatMoney(o.subtotal)}</dd></div>
            <div><dt>Livraison</dt><dd>{o.shipping ? formatMoney(o.shipping) : 'Offerte'}</dd></div>
            <div className="oadmin__total"><dt>Total payé</dt><dd>{formatMoney(o.total)}</dd></div>
            <div className="muted"><dt>Coût fabricant estimé (HT, livraison comprise)</dt><dd>{formatMoney(o.estimatedCost)} · marge brute ≈ {formatMoney(margin)}</dd></div>
          </dl>
          <p className="field__hint">{o.vatNotice}</p>
        </article>

        {/* ---------------- Client et livraison */}
        <article className="tform__card cdetail__card">
          <h2 className="cdetail__title">Client</h2>
          <dl className="cdetail__list">
            <dt>Nom</dt>
            <dd>
              {o.customer.id ? <Link to={`/admin/customers/${o.customer.id}`}>{o.customer.name ?? o.address.name}</Link> : (o.customer.name ?? o.address.name)}
              {o.customer.guest && <> <span className="tag tag--draft">sans compte</span></>}
            </dd>
            <dt>E-mail</dt><dd><a href={`mailto:${o.customer.email}`}>{o.customer.email}</a></dd>
            <dt>Téléphone</dt><dd>{o.customer.phone ?? <span className="muted">non renseigné</span>}</dd>
          </dl>
          {/* Livraison et facturation côte à côte (copiées dans la commande au paiement) */}
          <div className="addr__pair">
            <div>
              <h3 className="cdetail__sub">Adresse de livraison</h3>
              <address className="cdetail__address">
                {o.address.name}<br />
                {o.address.company && <>{o.address.company}<br /></>}
                {o.address.line1}<br />
                {o.address.line2 && <>{o.address.line2}<br /></>}
                {o.address.postalCode} {o.address.city}<br />{countryName(o.address.country)}
              </address>
            </div>
            <div>
              <h3 className="cdetail__sub">Adresse de facturation</h3>
              {!o.billingAddress ? <p className="muted">Non renseignée.</p>
                : o.billingAddress.sameAsShipping ? <p className="muted">Identique à l’adresse de livraison.</p>
                  : (
                    <address className="cdetail__address">
                      {o.billingAddress.name && <>{o.billingAddress.name}<br /></>}
                      {o.billingAddress.company && <>{o.billingAddress.company}<br /></>}
                      {o.billingAddress.line1}<br />
                      {o.billingAddress.line2 && <>{o.billingAddress.line2}<br /></>}
                      {o.billingAddress.postalCode} {o.billingAddress.city}<br />{countryName(o.billingAddress.country)}
                    </address>
                  )}
            </div>
          </div>
        </article>

        {/* ---------------- Paiement */}
        <article className="tform__card cdetail__card">
          <h2 className="cdetail__title">Paiement</h2>
          <dl className="cdetail__list">
            <dt>Moyen</dt><dd>{o.payment.mode === 'test' ? 'Paiement de test (simulé)' : 'Stripe'}</dd>
            <dt>Payé le</dt><dd>{formatDateTime(o.payment.paidAt)}</dd>
            {o.payment.paymentIntentId && <><dt>Paiement Stripe</dt><dd><code>{o.payment.paymentIntentId}</code></dd></>}
            {o.payment.sessionId && <><dt>Session</dt><dd><code className="oadmin__code">{o.payment.sessionId}</code></dd></>}
            {o.payment.refundedAt && <><dt>Remboursé le</dt><dd>{formatDateTime(o.payment.refundedAt)}</dd></>}
          </dl>
          {!closed && (
            <button type="button" className="abtn abtn--ghost abtn--danger-text" onClick={() => setCancelOpen(true)}>
              {paid ? 'Annuler et rembourser…' : 'Annuler la commande…'}
            </button>
          )}
        </article>

        {/* ---------------- Fabrication */}
        <article className="tform__card cdetail__card">
          <h2 className="cdetail__title">Fabrication</h2>
          <dl className="cdetail__list">
            <dt>Fabricant</dt><dd>{o.fulfillment.providerName ?? <span className="muted">pas encore envoyée</span>}</dd>
            <dt>Référence</dt><dd>{o.fulfillment.providerOrderId ? <code>{o.fulfillment.providerOrderId}</code> : '—'}</dd>
            <dt>Statut brut</dt><dd>{o.fulfillment.rawStatus ? <code>{o.fulfillment.rawStatus}</code> : '—'}</dd>
            <dt>Envoyée le</dt><dd>{formatDateTime(o.fulfillment.submittedAt)}</dd>
            <dt>Dernière relecture</dt><dd>{formatDateTime(o.fulfillment.lastSyncAt)}</dd>
          </dl>
          <div className="oadmin__actions">
            {uncertain && canResubmit && (
              <label className="check oadmin__confirm">
                <input type="checkbox" checked={checkedUncertain} onChange={(e) => setCheckedUncertain(e.target.checked)} />
                <span>J’ai vérifié dans l’espace du fabricant : cette commande n’y existe pas.</span>
              </label>
            )}
            <button type="button" className="abtn abtn--primary abtn--sm"
              disabled={!canResubmit || busy === 'resubmit' || (uncertain && !checkedUncertain)}
              onClick={async () => {
                if (await run('resubmit', () => resubmitOrder(o.id, uncertain && checkedUncertain), 'Commande envoyée au fabricant.')) setCheckedUncertain(false);
              }}>
              {busy === 'resubmit' ? 'Envoi…' : 'Renvoyer au fabricant'}
            </button>
            <button type="button" className="abtn abtn--ghost abtn--sm"
              disabled={(!o.fulfillment.providerOrderId && !(o.status === 'expediee' && o.parcel.number)) || busy === 'sync'}
              onClick={() => run('sync', () => syncOrder(o.id), 'État relu chez le fabricant et le transporteur.')}>
              {busy === 'sync' ? 'Lecture…' : 'Actualiser maintenant'}
            </button>
          </div>
          <p className="field__hint">Les statuts sont relus automatiquement toutes les heures (et à chaque notification du fabricant).</p>
        </article>

        {/* ---------------- Suivi du colis */}
        <article className="tform__card cdetail__card">
          <h2 className="cdetail__title">Colis</h2>
          {(o.parcel.carrier || o.parcel.number) && (
            <dl className="cdetail__list oadmin__parcel">
              <dt>Suivi</dt>
              <dd>{o.parcel.trackedBy
                ? <span className="tag tag--online">Automatique ({o.parcel.trackedBy})</span>
                : <span className="tag">Par le lien seulement</span>}</dd>
              <dt>Chez le transporteur</dt><dd>{o.parcel.carrierStatus ?? '—'}</dd>
              {o.parcel.trackedBy && <><dt>Dernière lecture</dt><dd>{formatDateTime(o.parcel.carrierCheckedAt)}</dd></>}
              {o.parcel.url && <><dt>Lien</dt><dd><a href={o.parcel.url} target="_blank" rel="noopener noreferrer">Ouvrir le suivi ↗</a></dd></>}
            </dl>
          )}
          <form className="oadmin__form" onSubmit={(e) => { e.preventDefault(); run('tracking', () => setOrderTracking(o.id, tracking), 'Suivi du colis enregistré.'); }}>
            <label className="field"><span>Transporteur</span>
              <input value={tracking.carrier} onChange={(e) => setTracking((t) => ({ ...t, carrier: e.target.value }))} placeholder="DHL, Colissimo…" />
            </label>
            <label className="field"><span>Numéro de suivi</span>
              <input value={tracking.trackingNumber} onChange={(e) => setTracking((t) => ({ ...t, trackingNumber: e.target.value }))} />
            </label>
            <label className="field"><span>Lien de suivi</span>
              <input type="url" value={tracking.trackingUrl} onChange={(e) => setTracking((t) => ({ ...t, trackingUrl: e.target.value }))} placeholder="https://…" />
            </label>
            <button type="submit" className="abtn abtn--ghost abtn--sm" disabled={!paid || closed || busy === 'tracking'}>Enregistrer le suivi</button>
            <p className="field__hint">Une commande pas encore expédiée passe à « Expédiée » et le client reçoit l’e-mail avec le lien.</p>
          </form>
        </article>

        {/* ---------------- Frise et simulation */}
        <article className="tform__card cdetail__card">
          <h2 className="cdetail__title">Avancement</h2>
          <ol className="otrack__steps otrack__steps--compact">
            {steps.map((s) => (
              <li key={s.key} className={`otrack__step is-${s.state}`}>
                <span className="otrack__icon">{s.state === 'done' ? '✓' : s.number}</span>
                <span className="otrack__step-body"><span className="otrack__step-label">{s.label}</span></span>
                {s.state === 'current' && <span className="otrack__now">Étape actuelle</span>}
              </li>
            ))}
          </ol>
          <p className="field__hint">Vu par le client : « {o.tracking.message.title} »</p>
          <div className="oadmin__simulate">
            <label className="field">
              <span>Changer le statut</span>
              <select value={simulate} onChange={(e) => setSimulate(e.target.value)} disabled={closed}>
                <option value="">Choisir une étape…</option>
                {o.simulable.filter((s) => s.value !== o.status).map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
            </label>
            <label className="check">
              <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
              <span>Prévenir le client par e-mail (expédition, livraison)</span>
            </label>
            <button type="button" className="abtn abtn--primary abtn--sm" disabled={!simulate || closed || busy === 'advance'}
              onClick={async () => { if (await run('advance', () => advanceOrder(o.id, simulate, notify), 'Statut mis à jour.')) setSimulate(''); }}>
              Appliquer
            </button>
            <p className="field__hint">Toutes les étapes sont possibles, y compris en arrière en cas d’erreur. L’e-mail ne part que si la commande avance et que la case est cochée.</p>
          </div>
          <div className="oadmin__simulate">
            <label className="switch">
              {/* Allumé = automatique (fabricant et transporteur font avancer la commande) ; éteint = gérée à la main. */}
              <input type="checkbox" role="switch" checked={!o.autoUpdateLocked} disabled={busy === 'lock'}
                onChange={(e) => run('lock', () => setOrderAutoUpdate(o.id, !e.target.checked),
                  e.target.checked ? 'Mise à jour automatique réactivée.' : 'Mise à jour automatique bloquée.')} />
              <span className="switch__track" aria-hidden="true" />
              <span className="switch__text">
                <strong>Mise à jour automatique</strong>
                <small>{o.autoUpdateLocked
                  ? 'Désactivée : gérée à la main, ni le fabricant ni le transporteur ne changent plus le statut. Activez pour les laisser faire.'
                  : 'Activée : le fabricant et le transporteur font avancer la commande. Désactivez pour la gérer vous-même.'}</small>
              </span>
            </label>
          </div>
        </article>

        {/* ---------------- Note interne */}
        <article className="tform__card cdetail__card">
          <h2 className="cdetail__title">Note interne</h2>
          <textarea className="oadmin__note" rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Visible uniquement par l’équipe" />
          <button type="button" className="abtn abtn--ghost abtn--sm" disabled={busy === 'note' || note === (o.note ?? '')}
            onClick={() => run('note', () => setOrderNote(o.id, note), 'Note enregistrée.')}>Enregistrer la note</button>
        </article>

        {/* ---------------- Journal */}
        <article className="tform__card cdetail__card cdetail__card--wide">
          <h2 className="cdetail__title">Journal</h2>
          <ul className="oadmin__journal">
            {o.events.map((e) => (
              <li key={e.id}>
                <span className="muted">{formatDateTime(e.createdAt)}</span>
                {e.status && <StatusTag status={e.status} label={e.statusLabel} />}
                <span>{e.message}</span>
                <span className="muted oadmin__author">{e.author}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        title={`Annuler la commande ${o.number} ?`}
        confirmLabel={paid && refund ? 'Annuler et rembourser' : 'Annuler la commande'}
        busy={busy === 'cancel'}
        busyLabel="Annulation…"
        onCancel={() => setCancelOpen(false)}
        onConfirm={async () => {
          if (await run('cancel', () => cancelOrder(o.id, paid && refund, reason, cancelNotify), paid && refund ? 'Commande annulée et remboursée.' : 'Commande annulée.')) setCancelOpen(false);
        }}
      >
        {paid && (
          <label className="oadmin__check">
            <input type="checkbox" checked={refund} onChange={(e) => setRefund(e.target.checked)} />
            <span>Rembourser {formatMoney(o.total)} {o.payment.mode === 'test' ? '(paiement de test : simple marquage)' : 'via Stripe'}</span>
          </label>
        )}
        <label className="field"><span>Motif</span>
          <input value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
        {paid && refund
          ? <p className="field__hint">Le client reçoit l’e-mail de remboursement.</p>
          : (
            <label className="oadmin__check">
              <input type="checkbox" checked={cancelNotify} onChange={(e) => setCancelNotify(e.target.checked)} />
              <span>Prévenir le client par e-mail (le motif y est repris tel quel)</span>
            </label>
          )}
        {o.fulfillment.providerOrderId && o.fulfillment.provider !== 'manual' && (
          <p className="field__hint">La commande n’est pas annulée automatiquement chez le fabricant : faites-le aussi de votre côté.</p>
        )}
      </ConfirmDialog>

      <OrderEditDialog
        open={editOpen}
        order={o}
        busy={busy === 'edit'}
        onCancel={() => setEditOpen(false)}
        onSave={async (data) => {
          if (await run('edit', () => updateOrderDetails(o.id, data), data.notifyCustomer ? 'Informations enregistrées, client prévenu par e-mail.' : 'Informations enregistrées.')) setEditOpen(false);
        }}
      />

      <ConfirmDialog
        open={deleteOpen}
        title={`Supprimer définitivement la commande ${o.number} ?`}
        confirmLabel="Supprimer"
        busy={busy === 'delete'}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={async () => {
          setBusy('delete');
          try {
            await deleteOrder(o.id);
            navigate(back, { replace: true, state: { notice: `Commande ${o.number} supprimée.` } });
          } catch (e) {
            setNotice({ type: 'error', text: getErrorMessage(e) });
            setDeleteOpen(false);
          } finally {
            setBusy(null);
          }
        }}
      >
        <p>La commande, ses lignes et son journal sont effacés. C’est irréversible.</p>
        <p className="field__hint">{paid
          ? 'Possible car le paiement était un paiement de test (aucun argent réel).'
          : 'Possible car elle n’a jamais été payée. Aucun e-mail n’est envoyé au client.'}</p>
      </ConfirmDialog>
    </section>
  );
};

export default OrderAdminDetailPage;
