import { useCallback, useEffect, useMemo, useState } from 'react';
import { getPricingAdmin, importPricing, updatePrintCost } from '../../lib/api/pricingApi';
import { getErrorMessage } from '../../lib/api/errors';
import FiscalStatusCard from './FiscalStatusCard';
import MarketPricesCard from './MarketPricesCard';
import { useAdminAccess } from './AdminAccess';
import EchelleTab from './pricing/EchelleTab';

const DAYS = { Monday: 'lundi', Tuesday: 'mardi', Wednesday: 'mercredi', Thursday: 'jeudi', Friday: 'vendredi', Saturday: 'samedi', Sunday: 'dimanche' };
const TRIGGERS = { planifie: 'Automatique', demarrage: 'Au démarrage', manuel: 'Manuel' };
const SUPPORTS = { papier: 'Tirage d’art', toile: 'Toile' };

const euro = (v) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(v ?? 0);
const dateTime = (v) => (v ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v)) : '—');
const sizeLabel = (code) => code.replace('x', ' × ').replace(/\./g, ',') + ' cm';
const area = (code) => code.split('x').reduce((a, b) => a * parseFloat(b), 1);

// Une ligne de la grille, modifiable (fabrication, livraison, passe-partout).
const CostRow = ({ cost, onSaved }) => {
  const [edit, setEdit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const { data } = await updatePrintCost(cost.id, {
        cost: Number(edit.cost), shipping: Number(edit.shipping), mat: Number(edit.mat),
      });
      onSaved(data);
      setEdit(null);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const field = (key) => (
    <input type="number" min="0" step="0.01" value={edit[key]} aria-label={key}
      onChange={(e) => setEdit((x) => ({ ...x, [key]: e.target.value }))} className="ptable__input" />
  );
  const showMat = cost.support === 'papier' && cost.framed;

  return (
    <tr className={edit ? 'is-editing' : ''}>
      <td>{sizeLabel(cost.size)}</td>
      <td>{edit ? field('cost') : euro(cost.cost)}</td>
      <td>{edit ? field('shipping') : euro(cost.shipping)}</td>
      <td>{showMat ? (edit ? field('mat') : euro(cost.mat)) : <span className="ptable__na">—</span>}</td>
      <td className="ptable__total">{euro(cost.cost + cost.shipping)}</td>
      <td>
        <span className={`tag ${cost.source === 'manuel' ? 'tag--gold' : 'tag--draft'}`}>{cost.source === 'manuel' ? 'Corrigé' : 'Importé'}</span>
      </td>
      <td className="ptable__actions">
        {edit ? (
          <>
            <button type="button" className="abtn abtn--primary abtn--sm" onClick={save} disabled={saving}>{saving ? '…' : 'Enregistrer'}</button>
            <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => { setEdit(null); setError(null); }}>Annuler</button>
            {error && <span className="field__error">{error}</span>}
          </>
        ) : (
          <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setEdit({ cost: cost.cost, shipping: cost.shipping, mat: cost.mat })}>Modifier</button>
        )}
      </td>
    </tr>
  );
};

// Admin › Tarifs : coûts du fournisseur (mis à jour chaque semaine et à la demande) et règle de prix.
const PricingAdminPage = () => {
  const { isSuperAdmin } = useAdminAccess();
  const [tab, setTab] = useState('couts');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data: d } = await getPricingAdmin();
      setData(d);
      setError(null);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }, []);

  useEffect(() => { document.title = 'Tarifs · Admin Mimiarte'; load(); }, [load]);

  const runImport = async () => {
    setImporting(true);
    setResult(null);
    try {
      const { data: r } = await importPricing();
      setResult({ ok: true, text: `Tarifs à jour : ${r.added} ajoutés, ${r.updated} modifiés.` });
    } catch (e) {
      setResult({ ok: false, text: getErrorMessage(e) });
    } finally {
      setImporting(false);
      load();
    }
  };

  const groups = useMemo(() => {
    if (!data) return [];
    const keys = [['papier', true], ['toile', false], ['toile', true]];
    return keys.map(([support, framed]) => ({
      title: `${SUPPORTS[support] ?? support} · ${support === 'papier' ? 'encadré' : framed ? 'avec cadre flottant' : 'tendue, sans cadre'}`,
      rows: data.costs.filter((c) => c.support === support && c.framed === framed).sort((a, b) => area(a.size) - area(b.size)),
    })).filter((g) => g.rows.length);
  }, [data]);

  const onSaved = (updated) => setData((d) => ({ ...d, costs: d.costs.map((c) => (c.id === updated.id ? updated : c)) }));

  if (error && !data) return <div className="apage"><p className="alert alert--error" role="alert">{error}</p></div>;
  if (!data) return <div className="apage"><p className="state">Chargement des tarifs…</p></div>;

  const last = data.imports[0];
  const { schedule, settings } = data;

  return (
    <div className="apage apage--wide">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Tarifs</h1>
          <p className="apage__sub">
            Coûts du fournisseur <strong>{data.provider}</strong> (HT, livraison en France comprise). Les prix de vente sont ceux de la
            grille par format (onglet « Échelle », super-admin). Pour un format hors grille : prix de départ de l’œuvre ajusté à la taille selon le marché (voir « Prix de marché ») + surcoût des options
            × {String(settings.coefficient).replace('.', ',')} TTC, arrondi en 9 €, jamais sous le plancher de marge.
          </p>
        </div>
        {data.canImport && (
          <button type="button" className="abtn abtn--primary" onClick={runImport} disabled={importing}>
            {importing ? 'Mise à jour…' : 'Mettre à jour maintenant'}
          </button>
        )}
      </header>

      {isSuperAdmin && (
        <div className="segmented" role="tablist" aria-label="Tarifs" style={{ marginBottom: '1.25rem' }}>
          {[['couts', 'Coûts et réglages'], ['echelle', 'Échelle']].map(([key, label]) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} className={`segmented__btn ${tab === key ? 'is-active' : ''}`}
              onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
      )}

      {result && <p className={`alert ${result.ok ? 'alert--success' : 'alert--error'}`} role="status">{result.text}</p>}

      {isSuperAdmin && tab === 'echelle' ? <EchelleTab /> : (<>
      <div className="pcards">
        <div className="pcard">
          <p className="pcard__label">Dernière mise à jour</p>
          <p className="pcard__value">{last ? dateTime(last.startedAt) : 'Jamais'}</p>
          {last && (
            <p className={`pcard__hint ${last.success ? '' : 'is-error'}`}>
              {TRIGGERS[last.trigger] ?? last.trigger} · {last.success ? `${last.added} ajoutés, ${last.updated} modifiés` : `échec : ${last.message}`}
            </p>
          )}
        </div>
        <div className="pcard">
          <p className="pcard__label">Mise à jour automatique</p>
          <p className="pcard__value">Chaque {DAYS[schedule.day] ?? schedule.day} à {schedule.hour} h</p>
          <p className="pcard__hint">Prochaine : {schedule.nextRunUtc ? dateTime(schedule.nextRunUtc) : 'en cours de planification'}</p>
        </div>
        <div className="pcard">
          <p className="pcard__label">Grille</p>
          <p className="pcard__value">{data.costs.length} tarifs</p>
          <p className="pcard__hint">Une ligne corrigée à la main est remplacée par la prochaine mise à jour, sauf le passe-partout.</p>
        </div>
      </div>

      {data.market && <MarketPricesCard market={data.market} onSaved={setData} />}
      {data.fiscal && <FiscalStatusCard fiscal={data.fiscal} onSaved={setData} />}

      {data.imports.length > 0 && (
        <details className="phistory">
          <summary>Historique des mises à jour</summary>
          <ul>
            {data.imports.map((i) => (
              <li key={i.id} className={i.success ? '' : 'is-error'}>
                <span>{dateTime(i.startedAt)}</span>
                <span>{TRIGGERS[i.trigger] ?? i.trigger}</span>
                <span>{i.success ? `${i.added} ajoutés, ${i.updated} modifiés` : `Échec : ${i.message}`}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {groups.map((g) => (
        <section key={g.title} className="psection">
          <h2 className="asection">{g.title}</h2>
          <div className="ptable__wrap">
            <table className="ptable">
              <thead>
                <tr><th>Format</th><th>Fabrication</th><th>Livraison</th><th>Passe-partout</th><th>Total</th><th>Origine</th><th aria-label="Actions" /></tr>
              </thead>
              <tbody>
                {g.rows.map((c) => <CostRow key={c.id} cost={c} onSaved={onSaved} />)}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      </>)}
    </div>
  );
};

export default PricingAdminPage;
