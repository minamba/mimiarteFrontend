import { useEffect, useState } from 'react';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { getShippingZones } from '../../lib/api/orderApi';
import { countryName } from '../account/countries';
import { DUTIES_TEXT, delayText } from './shipping';

// Page « Livraison internationale » : pays livrés, frais et délais par zone (lus sur le serveur, jamais en dur).
const ShippingInfoPage = () => {
  const t = useT();
  const { money } = useFormat();
  const [zones, setZones] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => { document.title = `${t('Livraison internationale')} · Mimiarte`; }, [t]);
  useEffect(() => {
    let alive = true;
    getShippingZones()
      .then(({ data }) => { if (alive) setZones(data?.zones ?? []); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  const fee = (z) => {
    if (z.free) return t('Offerte');
    const first = money(z.firstItem);
    return z.additionalItem > 0
      ? `${first} ${t('+ {amount} par exemplaire supplémentaire', { amount: money(z.additionalItem) })}`
      : first;
  };

  return (
    <main className="container shipping-info">
      <h1>{t('Livraison internationale')}</h1>
      <p>{t('Livraison offerte en France')}. {t('Frais et délais de livraison')} :</p>
      {failed && <p role="alert">{t('Une erreur est survenue. Réessayez dans un instant.')}</p>}
      {zones && (
        <table className="shipping-info__table">
          <thead>
            <tr><th scope="col">{t('Pays')}</th><th scope="col">{t('Frais')}</th><th scope="col">{t('Délai')}</th></tr>
          </thead>
          <tbody>
            {zones.map((z) => (
              <tr key={z.code}>
                <td>
                  {z.countries.map((c) => countryName(c, t)).join(', ')}
                  {z.dutiesNotice && <><br /><small>{t(DUTIES_TEXT)}</small></>}
                </td>
                <td>{fee(z)}</td>
                <td>{delayText(z, t)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p><small>{t('Délais indicatifs après expédition, fabrication en plus.')}</small></p>
    </main>
  );
};

export default ShippingInfoPage;
