import { useState } from 'react';
import Icon from '../Icons';
import AdminModal from '../admin/users/AdminModal';
import ConfirmDialog from '../admin/ConfirmDialog';
import { getErrorMessage } from '../../lib/api/errors';
import AddressForm from './AddressForm';
import AddressLines from './AddressLines';
import { EMPTY_ADDRESS, isShippable, oneLine, toForm, toPayload, validateAddress } from './addressRules';
import { useT } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';

const shortName = (a) => a.label || a.line1;

// Champs recopiés de l'adresse de facturation (le libellé et le téléphone restent propres à l'adresse de livraison).
const BILLING_FIELDS = ['firstName', 'lastName', 'company', 'line1', 'line2', 'postalCode', 'city', 'country'];
const same = (a, b) => BILLING_FIELDS.every((k) => (a?.[k] ?? '').trim() === (b?.[k] ?? '').trim());

// Carnet de livraison (espace client et fiche client de l'admin) : une carte par adresse, la favorite en premier
// avec son étoile ; modifier, supprimer (confirmation), « Définir comme favorite », « Ajouter une adresse ».
// api : { add(data), update(id, data), remove(id), favorite(id) } → renvoient le carnet à jour.
// onSaved(carnet, message) est appelé après chaque enregistrement réussi.
// defaults : valeurs proposées pour une nouvelle adresse (nom, téléphone du client).
const ShippingAddresses = ({
  book, api, onSaved, defaults, title = tk('Adresses de livraison'), titleClassName = 'cdetail__title', titleLevel = 2,
}) => {
  const t = useT();
  const [editing, setEditing] = useState(null);   // { id (null : nouvelle), form, isDefault, asBilling, before }
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);         // erreur dans la fenêtre ouverte
  const [actionError, setActionError] = useState(null);

  const list = book?.shipping ?? [];
  const max = book?.maxShipping ?? 10;
  const full = list.length >= max;
  const Title = `h${titleLevel}`;
  // L'adresse de facturation est la RÉFÉRENCE (demande de l'utilisateur, 20/12/2026) : une adresse de livraison peut
  // la reprendre d'un clic (« Identique à l'adresse de facturation »), il peut y en avoir plusieurs.
  // Facturation EFFECTIVE : celle enregistrée, ou, ancien réglage « identique à la livraison favorite », la favorite
  // (c'est elle qui figure sur les factures et qui est affichée comme adresse de facturation).
  const billing = (book && !book.billingSameAsShipping ? book.billing : null)
    ?? book?.effectiveBilling ?? list.find((x) => x.isDefault) ?? list[0] ?? null;
  const billingForm = billing ? toForm(billing) : null;
  const withBilling = (form) => ({ ...form, ...Object.fromEntries(BILLING_FIELDS.map((k) => [k, billingForm[k]])) });

  const close = () => { setEditing(null); setRemoving(null); setError(null); };

  const run = async (call, message) => {
    setBusy(true);
    setError(null);
    setActionError(null);
    try {
      const { data } = await call();
      close();
      onSaved?.(data, message);
    } catch (e) {
      if (editing || removing) setError(getErrorMessage(e));
      else setActionError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const openNew = () => {
    setError(null);
    const form = toForm({ ...EMPTY_ADDRESS, ...defaults });
    // Première adresse de livraison : proposée identique à la facturation (case cochée, modifiable).
    const asBilling = Boolean(billingForm) && list.length === 0;
    setEditing({ id: null, form: asBilling ? withBilling(form) : form, before: form, isDefault: list.length === 0, asBilling });
  };

  const openEdit = (a) => {
    setError(null);
    const form = toForm(a);
    setEditing({ id: a.id, form, before: form, isDefault: a.isDefault, asBilling: Boolean(billingForm) && same(form, billingForm) });
  };

  const toggleBilling = (checked) => {
    setError(null);
    setEditing((s) => ({ ...s, asBilling: checked, form: checked ? withBilling(s.form) : { ...s.before, label: s.form.label, phone: s.form.phone } }));
  };

  const save = () => {
    const problem = validateAddress(editing.form);
    if (problem) { setError(t(problem)); return; }
    const data = { ...toPayload(editing.form), isDefault: editing.isDefault };
    if (editing.id == null) run(() => api.add(data), t('Adresse de livraison ajoutée.'));
    else run(() => api.update(editing.id, data), t('Adresse de livraison enregistrée.'));
  };

  return (
    <div className="addr">
      <div className="addr__top">
        <Title className={titleClassName}>{t(title)}</Title>
        <button type="button" className="abtn abtn--ghost abtn--sm" onClick={openNew} disabled={full}
          title={full ? t('{max} adresses au plus : supprimez-en une pour en ajouter une autre.', { max }) : undefined}>
          <Icon name="plus" size={15} /> {t('Ajouter une adresse')}
        </button>
      </div>
      {actionError && <p className="alert alert--error" role="alert">{actionError}</p>}

      {list.length === 0 ? (
        <p className="muted">{t('Aucune adresse de livraison pour le moment.')}</p>
      ) : (
        <ul className="addr__list">
          {list.map((a) => (
            <li key={a.id} className={`addr__card ${a.isDefault ? 'is-default' : ''}`}>
              <div className="addr__head">
                <strong className="addr__label">{a.label || t('Adresse')}</strong>
                {a.isDefault && (
                  <span className="tag tag--gold addr__fav"><Icon name="star" size={13} fill="currentColor" /> {t('Favorite')}</span>
                )}
                <span className="addr__actions">
                  <button type="button" className="iconbtn" title={t('Modifier')} aria-label={t('Modifier l’adresse {name}', { name: shortName(a) })}
                    onClick={() => openEdit(a)}>
                    <Icon name="pencil" size={17} />
                  </button>
                  <button type="button" className="iconbtn iconbtn--danger" title={t('Supprimer')} aria-label={t('Supprimer l’adresse {name}', { name: shortName(a) })}
                    onClick={() => { setError(null); setRemoving(a); }}>
                    <Icon name="trash" size={17} />
                  </button>
                </span>
              </div>
              <AddressLines address={a} />
              {!isShippable(a, book?.shippingCountries) && (
                <p className="addr__warn">{t('Hors de notre zone de livraison : cette adresse ne pourra pas être choisie au paiement.')}</p>
              )}
              {!a.isDefault && (
                <button type="button" className="abtn abtn--ghost abtn--sm addr__favbtn" disabled={busy}
                  onClick={() => run(() => api.favorite(a.id), t('« {name} » est maintenant l’adresse favorite.', { name: shortName(a) }))}>
                  <Icon name="star" size={14} /> {t('Définir comme favorite')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {full && <p className="field__hint">{t('Le carnet compte {max} adresses au plus.', { max })}</p>}

      <AdminModal
        open={Boolean(editing)}
        wide
        title={editing?.id == null ? t('Nouvelle adresse de livraison') : t('Modifier l’adresse de livraison')}
        error={error}
        busy={busy}
        onSubmit={save}
        onCancel={close}
      >
        {editing && (
          <>
            {billingForm && (
              <label className="check addr__samecheck">
                <input type="checkbox" checked={editing.asBilling} onChange={(e) => toggleBilling(e.target.checked)} />
                <span>{t('Identique à l’adresse de facturation')}</span>
              </label>
            )}
            {editing.asBilling ? (
              // Identique à la facturation : pas de formulaire, un simple rappel de l'adresse reprise.
              <div className="addr__copy">
                <AddressLines address={billing} withPhone={false} />
              </div>
            ) : (
              <AddressForm value={editing.form} withLabel
                onChange={(form) => {
                  // Une modification d'un champ recopié décoche la case (l'adresse n'est plus identique).
                  setEditing((s) => ({ ...s, form, asBilling: s.asBilling && same(form, billingForm) }));
                  setError(null);
                }} />
            )}
            <label className="check">
              <input type="checkbox" checked={editing.isDefault} disabled={editing.id != null && list.find((x) => x.id === editing.id)?.isDefault}
                onChange={(e) => setEditing((s) => ({ ...s, isDefault: e.target.checked }))} />
              <span>{t('Adresse de livraison favorite (proposée en premier au paiement)')}</span>
            </label>
          </>
        )}
      </AdminModal>

      <ConfirmDialog
        open={Boolean(removing)}
        title={t('Supprimer cette adresse ?')}
        confirmLabel={t('Supprimer')}
        busy={busy}
        onConfirm={() => run(() => api.remove(removing.id), t('Adresse de livraison supprimée.'))}
        onCancel={close}
      >
        {removing && <p>{oneLine(removing, t)}</p>}
        {removing?.isDefault && list.length > 1 && <p className="muted">{t('C’est l’adresse favorite : la plus récente des autres adresses le deviendra.')}</p>}
        {error && <p className="alert alert--error" role="alert">{error}</p>}
      </ConfirmDialog>
    </div>
  );
};

export default ShippingAddresses;
