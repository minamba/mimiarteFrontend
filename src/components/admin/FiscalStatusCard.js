import { useEffect, useState } from 'react';
import { updateFiscalProfile } from '../../lib/api/pricingApi';
import { getErrorMessage } from '../../lib/api/errors';

const STATUSES = [
  {
    id: 'micro', label: 'Micro-entreprise', tag: 'Franchise de TVA',
    text: 'Pas de TVA sur vos ventes (« TVA non applicable, art. 293 B du CGI ») ni récupérée sur vos achats. Cotisations sociales sur le chiffre d’affaires.',
  },
  {
    id: 'micro-tva', label: 'Micro-entreprise', tag: 'Assujettie à la TVA',
    text: 'Plafond de franchise dépassé ou option pour la TVA : TVA collectée sur les ventes et récupérée sur les achats. Cotisations sociales sur le chiffre d’affaires hors taxes.',
  },
  {
    id: 'societe', label: 'Société', tag: 'SASU, SARL, EURL…',
    text: 'TVA collectée et récupérée. Marge brute de la société, avant impôt sur les sociétés et votre rémunération.',
  },
];

const pctText = (rate) => String(Math.round(rate * 1000) / 10).replace('.', ',');
const dateText = (v) => (v ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(new Date(v)) : null);

// Statut fiscal de l'entreprise : ne change aucun prix client, seulement le calcul des marges affichées dans l'admin.
const FiscalStatusCard = ({ fiscal, onSaved }) => {
  const [status, setStatus] = useState(fiscal.status);
  const [rate, setRate] = useState(pctText(fiscal.socialRate || 0.123));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    setStatus(fiscal.status);
    if (fiscal.socialRate > 0) setRate(pctText(fiscal.socialRate));
  }, [fiscal.status, fiscal.socialRate]);

  const company = status === 'societe';
  const rateValue = Number(String(rate).replace(',', '.'));
  const dirty = status !== fiscal.status || (!company && Math.abs(rateValue / 100 - fiscal.socialRate) > 0.00001);

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const { data } = await updateFiscalProfile(status, company ? 0 : rateValue);
      onSaved(data);
      setMessage({ ok: true, text: 'Statut enregistré : les marges de l’admin sont recalculées. Les prix de vente ne changent pas.' });
    } catch (e) {
      setMessage({ ok: false, text: getErrorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="fiscal" aria-labelledby="fiscal-title">
      <div className="fiscal__head">
        <h2 id="fiscal-title" className="asection">Statut fiscal</h2>
        <p className="fiscal__since">
          {fiscal.source === 'admin' && fiscal.changedAt ? `En vigueur depuis le ${dateText(fiscal.changedAt)}` : 'Valeur par défaut de la configuration'}
        </p>
      </div>
      <p className="fiscal__intro">
        Sert au calcul de vos marges (prix conseillés, marge par format). <strong>Les prix payés par vos clients ne changent pas.</strong>
      </p>
      <div className="fiscal__options" role="radiogroup" aria-label="Statut fiscal">
        {STATUSES.map((s) => (
          <label key={s.id} className={`fiscal__option ${status === s.id ? 'is-active' : ''}`}>
            <input type="radio" name="fiscal-status" value={s.id} checked={status === s.id} onChange={() => { setStatus(s.id); setMessage(null); }} />
            <span className="fiscal__label">{s.label} <em>{s.tag}</em></span>
            <small>{s.text}</small>
          </label>
        ))}
      </div>
      <div className="fiscal__foot">
        {!company && (
          <label className="field fiscal__rate">
            <span>Cotisations sociales (% du chiffre d’affaires)</span>
            <input type="text" inputMode="decimal" value={rate} onChange={(e) => { setRate(e.target.value); setMessage(null); }} />
            <small>Vente de marchandises : 12,3 % (+ 1 % avec le versement libératoire de l’impôt). À confirmer avec votre comptable.</small>
          </label>
        )}
        <button type="button" className="abtn abtn--primary" onClick={save} disabled={!dirty || saving || (!company && !(rateValue > 0 && rateValue <= 50))}>
          {saving ? 'Enregistrement…' : 'Enregistrer le statut'}
        </button>
      </div>
      {message && <p className={`alert ${message.ok ? 'alert--success' : 'alert--error'}`} role="status">{message.text}</p>}
    </section>
  );
};

export default FiscalStatusCard;
