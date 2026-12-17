import { useEffect, useState } from 'react';
import { updateMarketProfile } from '../../lib/api/pricingApi';
import { getErrorMessage } from '../../lib/api/errors';

const euro = (v) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v ?? 0);
const toNumber = (v) => Number(String(v).replace(',', '.'));

// Repères de prix de marché : prix d'un 30 × 20 cm (tirage encadré, toile). Chaque format suit la courbe du marché
// (prix ∝ surface^0,6) ; le prix de départ d'une œuvre fixe son niveau par rapport à ce marché.
const MarketPricesCard = ({ market, onSaved }) => {
  const [paper, setPaper] = useState(String(market.paperAnchor));
  const [canvas, setCanvas] = useState(String(market.canvasAnchor));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => { setPaper(String(market.paperAnchor)); setCanvas(String(market.canvasAnchor)); }, [market.paperAnchor, market.canvasAnchor]);

  const p = toNumber(paper);
  const c = toNumber(canvas);
  const valid = p >= 19 && p <= 2000 && c >= 19 && c <= 2000;
  const dirty = p !== Number(market.paperAnchor) || c !== Number(market.canvasAnchor);

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const { data } = await updateMarketProfile(p, c);
      onSaved(data);
      setMessage({ ok: true, text: 'Repères enregistrés : prix publics et prix conseillés recalculés.' });
    } catch (e) {
      setMessage({ ok: false, text: getErrorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  const bySupport = (code) => market.samples.filter((s) => s.support === code);
  return (
    <section className="fiscal market" aria-labelledby="market-title">
      <div className="fiscal__head">
        <h2 id="market-title" className="asection">Prix de marché</h2>
        <p className="fiscal__since">{market.source === 'admin' ? 'Repères choisis dans l’admin' : 'Repères par défaut'}</p>
      </div>
      <p className="fiscal__intro">
        Le prix de chaque format suit le marché : une œuvre 4 fois plus grande se vend environ 2,3 fois plus cher.
        Le <strong>prix de départ</strong> d’une œuvre fixe son niveau (au-dessus ou au-dessous du marché) et tous ses formats suivent ;
        les options (cadre flottant, passe-partout) ajoutent leur surcoût. Les prix conseillés valent
        {' '}{market.levels.map((l) => `${l.label.toLowerCase()} × ${String(l.factor).replace('.', ',')}`).join(', ')} du marché.
      </p>
      <div className="market__inputs">
        <label className="field">
          <span>Tirage d’art encadré 30 × 20 cm (€)</span>
          <input type="text" inputMode="decimal" value={paper} onChange={(e) => { setPaper(e.target.value); setMessage(null); }} />
        </label>
        <label className="field">
          <span>Toile 30 × 20 cm (€)</span>
          <input type="text" inputMode="decimal" value={canvas} onChange={(e) => { setCanvas(e.target.value); setMessage(null); }} />
        </label>
        <button type="button" className="abtn abtn--primary" onClick={save} disabled={!dirty || !valid || saving}>
          {saving ? 'Enregistrement…' : 'Enregistrer les repères'}
        </button>
      </div>
      <div className="market__curve">
        {[['papier', 'Tirage d’art encadré'], ['toile', 'Toile (sans cadre)']].map(([code, label]) => (
          <div key={code}>
            <p className="market__label">{label} · prix de marché « Conseillé »</p>
            <ul>
              {bySupport(code).map((s) => <li key={s.size}><span>{s.size} cm</span><strong>{euro(s.price)}</strong></li>)}
            </ul>
          </div>
        ))}
      </div>
      {message && <p className={`alert ${message.ok ? 'alert--success' : 'alert--error'}`} role="status">{message.text}</p>}
    </section>
  );
};

export default MarketPricesCard;
