import { useEffect, useState } from 'react';
import { useT } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';
import Icon from '../Icons';
import { delayForCountry, loadShippingGrid } from './deliveryDelay';
import './deliveryTimes.css';

// Délais affichés sous le bouton d'achat de la fiche, dans « Livraison et retours » et dans le panier (audit conversion du 23/12/2026).
// Délai de livraison : celui du pays dans la configuration de livraison (Minsu-PC, admin « Livraison ») ; texte fixe
// seulement en secours (route absente ou en erreur) : décision de Min's du 23/12/2026 12:38, « 3 à 8 jours » dans l'UE.
// Fabrication : 2 à 5 jours ouvrés, comme les CGV (legalInfo.productionDelay) : décision de Min's du 23/12/2026 16:54.
// Rien de plus court que les délais de Printumo relevés par le directeur le 23/12/2026 n'est promis.
export const MAKING_LINE = tk('Imprimé à la commande, expédié sous 2 à 5 jours ouvrés');
export const FALLBACK_DELIVERY_LINE = tk('Livraison en 3 à 8 jours ouvrés dans l’UE');
export const COUNTRY_DELIVERY_LINE = tk('Livraison en {min} à {max} jours ouvrés');
export const DELIVERY_LINES = [MAKING_LINE, FALLBACK_DELIVERY_LINE];
export const PEAK_TEXT = tk('Période des fêtes : fabrication jusqu’à 5 jours ouvrés');

// Pays par défaut (fiche, panier sans adresse) : la France.
export const DEFAULT_COUNTRY = 'FR';

// Période chargée de l'atelier : du 15 novembre au 24 décembre inclus (heure locale du visiteur).
export const isPeakSeason = (date = new Date()) => {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return (m === 11 && d >= 15) || (m === 12 && d <= 24);
};

// Lignes traduites : fabrication, puis livraison (pays configuré, sinon texte de secours).
export const useDeliveryLines = (country = DEFAULT_COUNTRY, loadGrid = loadShippingGrid) => {
  const t = useT();
  const [delay, setDelay] = useState(null);
  useEffect(() => {
    let alive = true;
    setDelay(null);
    // Mise à jour seulement si un délai est trouvé : sinon le texte de secours reste, sans nouveau rendu.
    Promise.resolve(loadGrid())
      .then((grid) => { const d = delayForCountry(grid, country); if (alive && d) setDelay(d); })
      .catch(() => {});
    return () => { alive = false; };
  }, [country, loadGrid]);
  return [t(MAKING_LINE), delay ? t(COUNTRY_DELIVERY_LINE, delay) : t(FALLBACK_DELIVERY_LINE)];
};

const DeliveryTimes = ({ className = '', now, country, loadGrid }) => {
  const t = useT();
  const lines = useDeliveryLines(country, loadGrid);
  return (
    <div className={`delivery-times ${className}`} aria-label={t('Délais de fabrication et de livraison')} role="group">
      <Icon name="truck" size={18} />
      <p>
        {lines.map((line) => <span key={line}>{line}</span>)}
        {isPeakSeason(now) && <span className="delivery-times__peak">{t(PEAK_TEXT)}</span>}
      </p>
    </div>
  );
};

export default DeliveryTimes;
