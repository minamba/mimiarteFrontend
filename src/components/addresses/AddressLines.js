import { countryName } from '../account/countries';
import { addressName } from './addressRules';
import { useT } from '../../lib/i18n/I18nProvider';

// Adresse postale affichée sur plusieurs lignes (destinataire, société, rue, ville, pays, téléphone).
const AddressLines = ({ address: a, withPhone = true, className = 'cdetail__address' }) => {
  const t = useT();
  if (!a) return null;
  const name = addressName(a);
  return (
    <address className={className}>
      {name && <>{name}<br /></>}
      {a.company && <>{a.company}<br /></>}
      {a.line1}<br />
      {a.line2 && <>{a.line2}<br /></>}
      {a.postalCode} {a.city}<br />
      {countryName(a.country, t)}
      {withPhone && a.phone && <><br /><span className="addr__phone">{t('Tél. {phone}', { phone: a.phone })}</span></>}
    </address>
  );
};

export default AddressLines;
