import { useCurrency } from '../../lib/i18n/currency';
import { useT } from '../../lib/i18n/I18nProvider';

// « env. 320 $US » à côté d'un prix en euros (rien en euros, ou si les taux ne sont pas disponibles).
export const ApproxPrice = ({ value, className = '' }) => {
  const t = useT();
  const { convert } = useCurrency();
  const text = Number(value) > 0 ? convert(value) : null;
  if (!text) return null;
  return <span className={`approx ${className}`.trim()}>{t('env. {amount}', { amount: text })}</span>;
};

// Choix de la monnaie d'affichage + rappel que le paiement se fait en euros.
export const CurrencyNote = ({ className = '' }) => {
  const t = useT();
  const { currency, currencies, setCurrency } = useCurrency();
  if (currencies.length < 2) return null;
  return (
    <div className={`currnote ${className}`.trim()}>
      <label>
        <span>{t('Afficher aussi les prix en')}</span>
        <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
          {currencies.map((c) => <option key={c} value={c}>{c === 'EUR' ? t('euros seulement') : c}</option>)}
        </select>
      </label>
      {currency !== 'EUR' && (
        <p>{t('Montant indicatif : le prix de référence est en euros. La page de paiement peut vous proposer de payer dans votre monnaie ; sinon votre banque convertit à son propre taux.')}</p>
      )}
    </div>
  );
};
