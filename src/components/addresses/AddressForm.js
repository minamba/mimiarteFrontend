import { useState } from 'react';
import { COUNTRIES } from '../account/countries';
import { useT } from '../../lib/i18n/I18nProvider';
import AddressAutocomplete from './AddressAutocomplete';
import './addressMore.css';

// Champs d'une adresse, partagés par l'espace client, la fiche client de l'admin et le paiement.
// Formulaire contrôlé : value (voir EMPTY_ADDRESS) et onChange(nouvelle valeur).
// variant « field » (espace client, admin) ou « checkout » (grille du paiement).
// Le pays est limité à `countries` (paires [code, nom]) : au paiement, les pays de livraison seulement.
// collapseOptional (paiement, audit conversion du 23/12/2026) : « Société » et « Complément » repliés derrière un lien
// tant qu'ils sont vides ; un champ déjà rempli reste toujours visible.
const AddressForm = ({
  value, onChange, countries = COUNTRIES, variant = 'field',
  withLabel = false, withName = true, withCompany = true, withPhone = true, disabled = false, collapseOptional = false,
}) => {
  const t = useT();
  const [moreOpen, setMoreOpen] = useState(false);
  const showMore = !collapseOptional || moreOpen || Boolean(value.company || value.line2);
  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });
  const checkout = variant === 'checkout';
  const cls = (full) => (checkout ? `checkout__field ${full ? 'checkout__field--full' : ''}` : 'field');
  // Hors paiement, les champs côte à côte partagent une ligne (field-row) ; au paiement, la grille s'en charge.
  // (simple fonction, pas un composant : un composant défini ici serait recréé à chaque frappe et perdrait le focus)
  const row = (children, className = '') => (checkout ? children : <div className={`field-row addr__row ${className}`}>{children}</div>);

  const input = (key, label, props = {}, full = false) => (
    <label className={cls(full)}>
      <span>{label}</span>
      <input value={value[key] ?? ''} onChange={set(key)} disabled={disabled} {...props} />
    </label>
  );
  const optional = (text) => <>{text} <small>{t('(facultatif)')}</small></>;

  return (
    <>
      {withLabel && input('label', optional(t('Libellé')), { maxLength: 40, placeholder: t('Maison, Bureau, Atelier…') }, true)}
      {withName && row(<>
        {input('firstName', t('Prénom'), { autoComplete: 'given-name', maxLength: 100 })}
        {input('lastName', t('Nom'), { autoComplete: 'family-name', maxLength: 100, required: true })}
      </>)}
      {withCompany && showMore && input('company', optional(t('Société')), { autoComplete: 'organization', maxLength: 100 }, true)}
      {/* LE PAYS D'ABORD (choix de l'utilisateur, 2026-12-17) : les suggestions d'adresse se limitent à ce pays. */}
      <label className={cls(true)}>
        <span>{t('Pays')}</span>
        <select value={value.country} onChange={set('country')} autoComplete="country" disabled={disabled}>
          {countries.map(([code, name]) => <option key={code} value={code}>{t(name)}</option>)}
        </select>
      </label>
      <AddressAutocomplete
        className={cls(true)}
        label={t('Adresse')}
        value={value.line1}
        country={value.country}
        disabled={disabled}
        inputProps={{ autoComplete: 'address-line1', maxLength: 200, placeholder: t('Commencez à taper : n° et rue'), required: true }}
        onChange={(line1) => onChange({ ...value, line1 })}
        onPick={(s) => onChange({ ...value, line1: s.line1, postalCode: s.postalCode, city: s.city })}
      />
      {showMore ? input('line2', optional(t('Complément')), { autoComplete: 'address-line2', maxLength: 200, placeholder: t('Bâtiment, étage, digicode…') }, true) : (
        <button type="button" className={`addr__more ${cls(true)}`} onClick={() => setMoreOpen(true)} disabled={disabled}>
          {withCompany ? t('+ Ajouter une société ou un complément d’adresse') : t('+ Ajouter un complément d’adresse')}
        </button>
      )}
      {row(<>
        {input('postalCode', t('Code postal'), { autoComplete: 'postal-code', maxLength: 20, required: true })}
        {input('city', t('Ville'), { autoComplete: 'address-level2', maxLength: 100, required: true })}
      </>, 'addr__row--city')}
      {withPhone && input('phone', optional(t('Téléphone')), { type: 'tel', autoComplete: 'tel', maxLength: 30 }, true)}
    </>
  );
};

export default AddressForm;
