import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  customerAddressApi, getCustomer, setCustomerOffersEmail, updateCustomerContact,
} from '../../../lib/api/customerAdminApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { SOURCE_LABELS, formatDate, formatDateTime, fullName, timeAgo } from './format';
import CustomerOrdersCard from '../orders/CustomerOrdersCard';
import AccountPanel from '../users/AccountPanel';
import AdminModal from '../users/AdminModal';
import ConfirmDialog from '../ConfirmDialog';
import Icon from '../../Icons';
import BillingAddress from '../../addresses/BillingAddress';
import ShippingAddresses from '../../addresses/ShippingAddresses';

// Fiche client (admin) : contact, adresse de facturation, adresses de livraison, consentements (journal RGPD),
// commandes, accès et sécurité. Chaque carte se modifie (crayon), à la demande du client : la fiche se recharge
// ensuite et un message confirme l'enregistrement. Chaque modification est inscrite au journal d'audit.
const CustomerDetailPage = () => {
  const { id } = useParams();
  const location = useLocation();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);   // rechargée après chaque enregistrement (fiche, adresses, compte)
  const [notice, setNotice] = useState(null);
  const [contact, setContact] = useState(null);     // fenêtre « Contact » : { firstName, lastName, phone }
  const [offers, setOffers] = useState(null);       // confirmation « E-mails d'offres » : true (inscrire) / false
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState(null);
  const [auditVersion, setAuditVersion] = useState(0);

  // Après un enregistrement : message de succès et fiche relue.
  const saved = (message) => {
    setNotice(message);
    setVersion((v) => v + 1);
    setAuditVersion((v) => v + 1);
  };

  const saveContact = async () => {
    if (!contact.firstName.trim() || !contact.lastName.trim()) { setModalError('Le prénom et le nom sont obligatoires.'); return; }
    setBusy(true);
    setModalError(null);
    try {
      await updateCustomerContact(id, { firstName: contact.firstName.trim(), lastName: contact.lastName.trim(), phone: contact.phone.trim() || null });
      setContact(null);
      saved('Contact enregistré.');
    } catch (e) {
      setModalError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const saveOffers = async () => {
    setBusy(true);
    setModalError(null);
    try {
      await setCustomerOffersEmail(id, offers);
      const done = offers ? 'Client inscrit aux e-mails d’offres (inscrit au journal des consentements).' : 'Client désinscrit des e-mails d’offres (inscrit au journal des consentements).';
      setOffers(null);
      saved(done);
    } catch (e) {
      setModalError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    let alive = true;
    setError(null);
    getCustomer(id)
      .then(({ data: d }) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); });
    return () => { alive = false; };
  }, [id, version]);

  const back = `/admin/customers${location.state?.back ?? ''}`;
  if (error) {
    return (
      <section className="apage">
        <Link className="apage__back" to={back}>← Clients</Link>
        <div className="alert alert--error" role="alert">{error}</div>
      </section>
    );
  }
  if (!data) return <p className="state apage">Chargement de la fiche…</p>;

  const c = data.customer;
  const book = data.addresses;
  const addressApi = customerAddressApi(c.id);
  const defaults = { firstName: c.firstName ?? '', lastName: c.lastName ?? '', phone: data.phone ?? '' };
  return (
    <section className="apage">
      <Link className="apage__back" to={back}>← Clients</Link>
      <header className="apage__head">
        <div>
          <h1 className="apage__title">{fullName(c) ?? c.email}</h1>
          <p className="apage__sub">Client depuis le {formatDate(c.createdAt)} · dernière visite {timeAgo(c.lastSeenAt)}</p>
        </div>
      </header>

      {notice && <div className="alert alert--success cdetail__notice" role="status">{notice}</div>}

      <div className="cdetail">
        <article className="tform__card cdetail__card">
          <div className="addr__top">
            <h2 className="cdetail__title">Contact</h2>
            <button type="button" className="iconbtn" title="Modifier" aria-label="Modifier le contact"
              onClick={() => { setModalError(null); setContact({ firstName: c.firstName ?? '', lastName: c.lastName ?? '', phone: data.phone ?? '' }); }}>
              <Icon name="pencil" size={17} />
            </button>
          </div>
          <dl className="cdetail__list">
            <dt>E-mail</dt>
            <dd>
              <a href={`mailto:${c.email}`}>{c.email}</a>{' '}
              {c.emailConfirmed ? <span className="tag tag--online">confirmé</span> : <span className="tag tag--draft">non confirmé</span>}
            </dd>
            <dt>Téléphone</dt>
            <dd>{data.phone ? <a href={`tel:${data.phone.replace(/\s/g, '')}`}>{data.phone}</a> : <span className="muted">non renseigné</span>}</dd>
            <dt>Fiche mise à jour</dt>
            <dd>{formatDateTime(data.updatedAt ?? c.createdAt)}</dd>
          </dl>
        </article>

        <article className="tform__card cdetail__card">
          <BillingAddress book={book} api={addressApi} defaults={defaults} onSaved={(_, message) => saved(message)} />
        </article>

        <article className="tform__card cdetail__card cdetail__card--wide">
          <ShippingAddresses book={book} api={addressApi} defaults={defaults} onSaved={(_, message) => saved(message)} />
        </article>

        <article className="tform__card cdetail__card">
          <div className="addr__top">
            <h2 className="cdetail__title">E-mails d’offres</h2>
            <button type="button" className="abtn abtn--ghost abtn--sm"
              onClick={() => { setModalError(null); setOffers(!c.offersEmail); }}>
              {c.offersEmail ? 'Désinscrire' : 'Inscrire'}
            </button>
          </div>
          <p>
            {c.offersEmail
              ? <><span className="tag tag--online">Inscrit</span> depuis le {formatDate(data.offersEmailUpdatedAt ?? c.createdAt)}</>
              : <><span className="tag tag--draft">Non inscrit</span> : ne lui envoyer aucune offre ni newsletter.</>}
          </p>
          <h3 className="cdetail__sub">Journal des consentements</h3>
          {data.consents.length ? (
            <ul className="cdetail__journal">
              {data.consents.map((x) => (
                <li key={`${x.createdAt}-${x.type}`}>
                  <strong>{x.granted ? 'Accord' : 'Retrait'}</strong> {SOURCE_LABELS[x.source] ?? x.source}
                  <span className="muted"> · {formatDateTime(x.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="muted">Aucun changement enregistré.</p>}
          <p className="field__hint">Preuve exigée par le RGPD : chaque accord ou retrait est daté, jamais effacé.</p>
        </article>

        <article className="tform__card cdetail__card cdetail__card--wide">
          <h2 className="cdetail__title">Commandes</h2>
          <CustomerOrdersCard customerId={c.id} />
        </article>

        {/* Admin · Utilisateurs et rôles : rôle, bannissement, verrouillage, gestes et journal d'audit
            (relu après une modification de la fiche, qui y est inscrite) */}
        {c.userId && <AccountPanel key={auditVersion} userId={c.userId} backTo={back} onChanged={() => setVersion((v) => v + 1)} />}
      </div>

      <AdminModal
        open={Boolean(contact)}
        title="Modifier le contact"
        subtitle={c.email}
        error={modalError}
        busy={busy}
        onSubmit={saveContact}
        onCancel={() => { setContact(null); setModalError(null); }}
      >
        {contact && (
          <>
            <div className="field-row addr__row">
              <label className="field">
                <span>Prénom</span>
                <input value={contact.firstName} maxLength={100} autoComplete="off"
                  onChange={(e) => setContact((x) => ({ ...x, firstName: e.target.value }))} />
              </label>
              <label className="field">
                <span>Nom</span>
                <input value={contact.lastName} maxLength={100} autoComplete="off"
                  onChange={(e) => setContact((x) => ({ ...x, lastName: e.target.value }))} />
              </label>
            </div>
            <label className="field">
              <span>Téléphone <small>(facultatif)</small></span>
              <input type="tel" value={contact.phone} maxLength={30} autoComplete="off"
                onChange={(e) => setContact((x) => ({ ...x, phone: e.target.value }))} />
            </label>
            <p className="amodal__note">
              L’adresse e-mail est celle du compte : elle se change dans la carte « Accès et sécurité » ci-dessous
              (bouton crayon « Modifier »), qui prévient le client.
            </p>
          </>
        )}
      </AdminModal>

      <ConfirmDialog
        open={offers !== null}
        title={offers ? 'Inscrire aux e-mails d’offres ?' : 'Désinscrire des e-mails d’offres ?'}
        tone="primary"
        confirmLabel={offers ? 'Inscrire' : 'Désinscrire'}
        busy={busy}
        busyLabel="Enregistrement…"
        onConfirm={saveOffers}
        onCancel={() => { setOffers(null); setModalError(null); }}
      >
        <p>
          À faire <strong>uniquement à la demande du client</strong>. Le changement est inscrit au journal des consentements
          avec la mention « par l’équipe, à sa demande ».
        </p>
        {modalError && <p className="alert alert--error" role="alert">{modalError}</p>}
      </ConfirmDialog>
    </section>
  );
};

export default CustomerDetailPage;
