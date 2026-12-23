import { useT } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';
import Icon from '../Icons';
import './deliveryTimes.css';

// Délais affichés sous le bouton d'achat de la fiche et dans le panier (audit conversion du 23/12/2026).
// Délais de Printumo relevés par le directeur le 23/12/2026 : rien de plus court n'est promis.
// Les délais par pays viendront de la configuration de livraison (tâche de Minsu-PC) quand elle sera en place.
export const DELIVERY_LINES = [
  tk('Imprimé à la commande, expédié sous 1 à 3 jours ouvrés'),
  tk('Livraison en 3 à 8 jours ouvrés dans l’UE'),
];
export const PEAK_TEXT = tk('Période des fêtes : fabrication jusqu’à 5 jours ouvrés');

// Période chargée de l'atelier : du 15 novembre au 24 décembre inclus (heure locale du visiteur).
export const isPeakSeason = (date = new Date()) => {
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return (m === 11 && d >= 15) || (m === 12 && d <= 24);
};

const DeliveryTimes = ({ className = '', now }) => {
  const t = useT();
  return (
    <div className={`delivery-times ${className}`} aria-label={t('Délais de fabrication et de livraison')} role="group">
      <Icon name="truck" size={18} />
      <p>
        {DELIVERY_LINES.map((line) => <span key={line}>{t(line)}</span>)}
        {isPeakSeason(now) && <span className="delivery-times__peak">{t(PEAK_TEXT)}</span>}
      </p>
    </div>
  );
};

export default DeliveryTimes;
