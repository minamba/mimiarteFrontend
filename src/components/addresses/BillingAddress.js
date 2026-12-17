import { useState } from 'react';
import Icon from '../Icons';
import AdminModal from '../admin/users/AdminModal';
import { getErrorMessage } from '../../lib/api/errors';
import AddressForm from './AddressForm';
import AddressLines from './AddressLines';
import { EMPTY_ADDRESS, toForm, toPayload, validateAddress } from './addressRules';
import { useT } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';

// Adresse de facturation UNIQUE (espace client et fiche client de l'admin) : « identique à l'adresse de livraison
// favorite », ou une adresse à part (société, autre ville…). Crayon → fenêtre d'édition.
// api : { billing({ sameAsShipping, address }) } → renvoie le carnet à jour ; onSaved(carnet, message).
const BillingAddress = ({
  book, api, onSaved, defaults, title = tk('Adresse de facturation'), titleClassName = 'cdetail__title', titleLevel = 2,
}) => {
  const t = useT();
  const [editing, setEditing] = useState(null);   // { same, form }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const Title = `h${titleLevel}`;

  const same = book?.billingSameAsShipping || !book?.billing;
  const favorite = book?.shipping?.find((a) => a.isDefault) ?? book?.shipping?.[0] ?? null;

  const open = () => {
    setError(null);
    const start = book?.billing ?? favorite ?? { ...EMPTY_ADDRESS, ...defaults };
    setEditing({ same, form: toForm({ ...start, label: '' }) });
  };

  const save = async () => {
    let body;
    if (editing.same) body = { sameAsShipping: true, address: null };
    else {
      const problem = validateAddress(editing.form);
      if (problem) { setError(t(problem)); return; }
      body = { sameAsShipping: false, address: toPayload(editing.form) };
    }
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.billing(body);
      setEditing(null);
      onSaved?.(data, t('Adresse de facturation enregistrée.'));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="addr">
      <div className="addr__top">
        <Title className={titleClassName}>{t(title)}</Title>
        <button type="button" className="iconbtn" title={t('Modifier')} aria-label={t('Modifier l’adresse de facturation')} onClick={open}>
          <Icon name="pencil" size={17} />
        </button>
      </div>

      {same ? (
        <>
          <p className="addr__same"><span className="tag tag--draft">{t('Identique à l’adresse de livraison favorite')}</span></p>
          {favorite ? <AddressLines address={favorite} withPhone={false} />
            : <p className="muted">{t('Pas encore d’adresse : elle sera demandée à la première commande.')}</p>}
        </>
      ) : <AddressLines address={book.billing} withPhone={false} />}

      <AdminModal
        open={Boolean(editing)}
        wide
        title={t('Adresse de facturation')}
        subtitle={t('Une seule adresse de facturation ; elle figure sur les factures.')}
        error={error}
        busy={busy}
        onSubmit={save}
        onCancel={() => { setEditing(null); setError(null); }}
      >
        {editing && (
          <>
            <label className="check addr__samecheck">
              <input type="checkbox" checked={editing.same}
                onChange={(e) => { setEditing((s) => ({ ...s, same: e.target.checked })); setError(null); }} />
              <span>{t('Identique à l’adresse de livraison favorite')}</span>
            </label>
            {!editing.same && (
              <AddressForm value={editing.form} withPhone={false}
                onChange={(form) => { setEditing((s) => ({ ...s, form })); setError(null); }} />
            )}
          </>
        )}
      </AdminModal>
    </div>
  );
};

export default BillingAddress;
