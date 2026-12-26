import { useState } from 'react';
import Icon from '../Icons';
import AdminModal from '../admin/users/AdminModal';
import { getErrorMessage } from '../../lib/api/errors';
import AddressForm from './AddressForm';
import AddressLines from './AddressLines';
import { EMPTY_ADDRESS, toForm, toPayload, validateAddress } from './addressRules';
import { useT } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';

// Adresse de facturation UNIQUE (espace client et fiche client de l'admin) : c'est l'adresse de RÉFÉRENCE, toujours
// saisie en entier (demande de l'utilisateur, 20/12/2026). Ce sont les adresses de livraison, qui peuvent être plusieurs,
// qui proposent « Identique à l'adresse de facturation ». Ancien réglage « identique à la livraison favorite » : affiché
// tel quel jusqu'à ce qu'une adresse de facturation soit enregistrée. Crayon → fenêtre d'édition.
// api : { billing({ sameAsShipping, address }) } → renvoie le carnet à jour ; onSaved(carnet, message).
const BillingAddress = ({
  book, api, onSaved, defaults, title = tk('Adresse de facturation'), titleClassName = 'cdetail__title', titleLevel = 2,
  compact = false,   // paiement : pas de titre (la légende du bloc le donne), crayon à droite de l'adresse
}) => {
  const t = useT();
  const [editing, setEditing] = useState(null);   // { form }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const Title = `h${titleLevel}`;

  const same = book?.billingSameAsShipping || !book?.billing;
  const favorite = book?.shipping?.find((a) => a.isDefault) ?? book?.shipping?.[0] ?? null;

  const open = () => {
    setError(null);
    const start = book?.billing ?? favorite ?? { ...EMPTY_ADDRESS, ...defaults };
    setEditing({ form: toForm({ ...(same ? favorite ?? { ...EMPTY_ADDRESS, ...defaults } : start), label: '' }) });
  };

  const save = async () => {
    const problem = validateAddress(editing.form);
    if (problem) { setError(t(problem)); return; }
    const body = { sameAsShipping: false, address: toPayload(editing.form) };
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

  const pencil = (
    <button type="button" className="iconbtn" title={t('Modifier')} aria-label={t('Modifier l’adresse de facturation')} onClick={open}>
      <Icon name="pencil" size={17} />
    </button>
  );
  // L'adresse de facturation est LA référence : affichée seule, sans mention de la livraison (ancien réglage « identique
  // à la livraison favorite » : son adresse est montrée comme adresse de facturation, jusqu'au premier enregistrement).
  const lines = same
    ? (favorite ? <AddressLines address={favorite} withPhone={false} />
      : <p className="muted">{t('Pas encore d’adresse : elle sera demandée à la première commande.')}</p>)
    : <AddressLines address={book.billing} withPhone={false} />;

  return (
    <div className="addr">
      {compact ? (
        <div className="addr__top addr__top--compact"><div>{lines}</div>{pencil}</div>
      ) : (
        <>
          <div className="addr__top">
            <Title className={titleClassName}>{t(title)}</Title>
            {pencil}
          </div>
          {lines}
        </>
      )}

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
          <AddressForm value={editing.form} withPhone={false}
            onChange={(form) => { setEditing((s) => ({ ...s, form })); setError(null); }} />
        )}
      </AdminModal>
    </div>
  );
};

export default BillingAddress;
