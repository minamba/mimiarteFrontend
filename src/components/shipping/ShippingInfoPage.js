import { useEffect, useState } from 'react';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { getShippingZones } from '../../lib/api/orderApi';
import { countryName } from '../account/countries';
import { DUTIES_TEXT, delayText } from './shipping';

// Page « Livraison internationale » : grille des frais et délais RANGÉE PAR PAYS (France en tête), lue sur le serveur.
// Même source que le panier et la commande (tarifs de l'admin « Livraison », sinon zones de la configuration).
// Prix affichés = prix CLIENT (après l'ajustement de Min's), jamais le coût du fabricant.
export const sortCountries = (countries, t) => [...(countries ?? [])].sort((a, b) => {
  if (a.country === 'FR') return -1;
  if (b.country === 'FR') return 1;
  return countryName(a.country, t).localeCompare(countryName(b.country, t));
});

const ShippingInfoPage = () => {
  const t = useT();
  const { money } = useFormat();
  const [countries, setCountries] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => { document.title = `${t('Livraison internationale')} · Mimiarte`; }, [t]);
  useEffect(() => {
    let alive = true;
    getShippingZones()
      .then(({ data }) => { if (alive) setCountries(data?.countries ?? []); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  const fee = (c) => {
    if (c.free) return t('Offerte');
    const tiers = (c.tiers ?? []).filter((x) => x.price > 0 || x.additional > 0);
    if (tiers.length === 1 && tiers[0].tier === 'tous') {
      const x = tiers[0];
      return x.additional > 0 ? `${money(x.price)} ${t('+ {amount} par exemplaire supplémentaire', { amount: money(x.additional) })}` : money(x.price);
    }
    // Un tarif par taille vendue (serveur) : une ligne par famille « de … à … », le détail par taille replié.
    const range = (x) => {
      if (!(x.priceMax > x.price)) return x.price > 0 ? money(x.price) : t('Offerte');
      return t('de {min} à {max}', { min: x.price > 0 ? money(x.price) : t('Offerte'), max: money(x.priceMax) });
    };
    return (
      <ul className="shipping-info__tiers">
        {(c.tiers ?? []).map((x) => (
          <li key={x.tier}>
            {t(x.label)} : {range(x)}
            {x.sizes?.length > 1 && (
              <details>
                <summary>{t('Détail par format')}</summary>
                <ul>
                  {x.sizes.map((s) => (
                    <li key={s.tier} data-tier={s.tier}>
                      {(s.tier.split('-').pop() ?? '').replace('x', ' × ')} cm : {s.price > 0 ? money(s.price) : t('Offerte')}
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <main className="container shipping-info">
      <h1>{t('Livraison internationale')}</h1>
      <p>{t('Livraison offerte dans l’Union européenne')}. {t('Frais et délais de livraison')} :</p>
      {failed && <p role="alert">{t('Une erreur est survenue. Réessayez dans un instant.')}</p>}
      {countries && (
        <table className="shipping-info__table">
          <thead>
            <tr><th scope="col">{t('Pays')}</th><th scope="col">{t('Frais')}</th><th scope="col">{t('Délai')}</th></tr>
          </thead>
          <tbody>
            {sortCountries(countries, t).map((c) => (
              <tr key={c.country} data-country={c.country}>
                <td>
                  {countryName(c.country, t)}
                  {c.dutiesNotice && <><br /><small>{t(DUTIES_TEXT)}</small></>}
                  {c.canvas === false && <><br /><small>{t('Toiles non livrées : tirages sur papier seulement.')}</small></>}
                </td>
                <td>{fee(c)}</td>
                <td>{delayText(c, t)}</td>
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
