import { useEffect, useState } from 'react';
import ConfirmDialog from '../ConfirmDialog';
import AddressAutocomplete from '../../addresses/AddressAutocomplete';
import { RESIDENCE_COUNTRIES, countryName } from '../../../lib/content/residenceCountries';

const FIELDS = [
  'firstName', 'lastName', 'email', 'phone',
  'shippingFirstName', 'shippingLastName', 'shippingCompany', 'addressLine1', 'addressLine2', 'postalCode', 'city', 'country',
  'billingFirstName', 'billingLastName', 'billingCompany', 'billingAddressLine1', 'billingAddressLine2', 'billingPostalCode', 'billingCity', 'billingCountry',
];
const fromOrder = (o) => Object.fromEntries(FIELDS.map((f) => [f, o.edit?.[f] ?? '']));

// « Modifier les informations » (admin) : coordonnées du client, adresse de livraison et de facturation.
// Choix de l'utilisateur (2026-12-16) : pas les œuvres ni les prix. E-mail au client si la case est cochée.
const OrderEditDialog = ({ open, order, busy, onCancel, onSave }) => {
  const [form, setForm] = useState(() => fromOrder(order));
  const [billing, setBilling] = useState(Boolean(order.edit?.billingAddressLine1));
  const [notify, setNotify] = useState(true);

  useEffect(() => {
    if (!open) return;
    setForm(fromOrder(order));
    setBilling(Boolean(order.edit?.billingAddressLine1));
    setNotify(true);
  }, [open, order]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const shipped = Boolean(order.dates?.shippedAt);
  const atProvider = Boolean(order.fulfillment?.providerOrderId) && order.fulfillment?.provider !== 'manual';
  const input = (k, label, props = {}) => (
    <label className="field"><span>{label}</span><input value={form[k]} onChange={set(k)} {...props} /></label>
  );

  return (
    <ConfirmDialog
      open={open}
      title={`Modifier la commande ${order.number}`}
      confirmLabel="Enregistrer"
      busy={busy}
      busyLabel="Enregistrement…"
      tone="primary"
      onCancel={onCancel}
      onConfirm={() => {
        const data = { ...form, notifyCustomer: notify };
        if (billing && !data.billingCountry) data.billingCountry = form.country;
        if (!billing) ['billingFirstName', 'billingLastName', 'billingCompany', 'billingAddressLine1', 'billingAddressLine2', 'billingPostalCode', 'billingCity', 'billingCountry'].forEach((k) => { data[k] = ''; });
        onSave(data);
      }}
    >
      <div className="oedit">
        <fieldset className="oedit__group">
          <legend>Client</legend>
          <div className="oedit__row">{input('firstName', 'Prénom', { required: true })}{input('lastName', 'Nom', { required: true })}</div>
          <div className="oedit__row">{input('email', 'E-mail', { type: 'email', required: true })}{input('phone', 'Téléphone', { type: 'tel', required: true })}</div>
        </fieldset>

        <fieldset className="oedit__group" disabled={shipped}>
          <legend>Adresse de livraison</legend>
          {shipped && <p className="field__hint">Le colis est déjà parti : l’adresse de livraison ne peut plus être modifiée.</p>}
          <div className="oedit__row">
            {input('shippingFirstName', 'Prénom du destinataire', { placeholder: form.firstName })}
            {input('shippingLastName', 'Nom du destinataire', { placeholder: form.lastName })}
          </div>
          {input('shippingCompany', 'Société (facultatif)')}
          <AddressAutocomplete className="field" label="Adresse" value={form.addressLine1} country={form.country}
            inputProps={{ required: true }} onChange={(v) => setForm((f) => ({ ...f, addressLine1: v }))}
            onPick={(s) => setForm((f) => ({ ...f, addressLine1: s.line1, postalCode: s.postalCode, city: s.city }))} />
          {input('addressLine2', 'Complément (facultatif)')}
          <div className="oedit__row">
            {input('postalCode', 'Code postal', { required: true })}
            {input('city', 'Ville', { required: true })}
          </div>
          <label className="field"><span>Pays</span>
            <select value={form.country} onChange={set('country')}>
              {(order.shippingCountries?.length ? order.shippingCountries : [form.country]).map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
            </select>
          </label>
          {atProvider && !shipped && (
            <p className="field__hint">Commande déjà envoyée à {order.fulfillment.providerName} : leur API ne permet pas la modification. Un rappel « À traiter » vous dira de corriger l’adresse chez eux aussi.</p>
          )}
        </fieldset>

        <fieldset className="oedit__group">
          <legend>Adresse de facturation</legend>
          <label className="check">
            <input type="checkbox" checked={billing} onChange={(e) => setBilling(e.target.checked)} />
            <span>Adresse de facturation différente de la livraison</span>
          </label>
          {billing && (
            <>
              <div className="oedit__row">{input('billingFirstName', 'Prénom')}{input('billingLastName', 'Nom')}</div>
              {input('billingCompany', 'Société (facultatif)')}
              <AddressAutocomplete className="field" label="Adresse" value={form.billingAddressLine1} country={form.billingCountry || form.country}
                inputProps={{ required: true }} onChange={(v) => setForm((f) => ({ ...f, billingAddressLine1: v }))}
                onPick={(s) => setForm((f) => ({ ...f, billingAddressLine1: s.line1, billingPostalCode: s.postalCode, billingCity: s.city, billingCountry: f.billingCountry || f.country }))} />
              {input('billingAddressLine2', 'Complément (facultatif)')}
              <div className="oedit__row">{input('billingPostalCode', 'Code postal', { required: true })}{input('billingCity', 'Ville', { required: true })}</div>
              <label className="field"><span>Pays</span>
                <select value={form.billingCountry || form.country} onChange={set('billingCountry')}>
                  {RESIDENCE_COUNTRIES.map(([c, name]) => <option key={c} value={c}>{name}</option>)}
                </select>
              </label>
            </>
          )}
        </fieldset>

        <label className="check">
          <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
          <span>Prévenir le client par e-mail (dans la langue de sa commande)</span>
        </label>
      </div>
    </ConfirmDialog>
  );
};

export default OrderEditDialog;
