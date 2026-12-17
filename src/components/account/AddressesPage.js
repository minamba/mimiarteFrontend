import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { accountAddressApi, getAddresses } from '../../lib/api/accountApi';
import { getErrorMessage } from '../../lib/api/errors';
import { useT } from '../../lib/i18n/I18nProvider';
import BillingAddress from '../addresses/BillingAddress';
import ShippingAddresses from '../addresses/ShippingAddresses';

// « Mes adresses » : une adresse de facturation et le carnet de livraison (plusieurs adresses, une favorite).
const AddressesPage = () => {
  const t = useT();
  const profile = useSelector((s) => s.account.profile);
  const [book, setBook] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(() => {
    setError(null);
    return getAddresses().then(({ data }) => setBook(data)).catch((e) => setError(getErrorMessage(e)));
  }, []);

  useEffect(() => { load(); }, [load]);

  const saved = (data, message) => { setBook(data); setNotice(message); };
  const defaults = { firstName: profile?.firstName ?? '', lastName: profile?.lastName ?? '', phone: profile?.phone ?? '' };

  if (error && !book) {
    return (
      <div className="alert alert--error" role="alert">
        {error}{' '}<button type="button" className="acct__retry" onClick={load}>{t('Réessayer')}</button>
      </div>
    );
  }
  if (!book) return <p className="acct__state">{t('Chargement de vos adresses…')}</p>;

  return (
    <div className="acct__addresses">
      <h2 className="acct__h2">{t('Mes adresses')}</h2>
      {notice && <p className="alert alert--success" role="status">{notice}</p>}

      <section className="acct__group addr__section" aria-label={t('Adresse de facturation')}>
        <BillingAddress book={book} api={accountAddressApi} onSaved={saved} defaults={defaults}
          title={t('Adresse de facturation')} titleClassName="acct__h3" titleLevel={3} />
      </section>

      <section className="acct__group addr__section" aria-label={t('Adresses de livraison')}>
        <ShippingAddresses book={book} api={accountAddressApi} onSaved={saved} defaults={defaults}
          title={t('Adresses de livraison')} titleClassName="acct__h3" titleLevel={3} />
        <p className="acct__hint addr__hint">{t('L’adresse favorite est proposée en premier lors de vos commandes.')}</p>
      </section>
    </div>
  );
};

export default AddressesPage;
