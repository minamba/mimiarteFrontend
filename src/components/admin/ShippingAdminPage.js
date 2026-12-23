import { useCallback, useEffect, useState } from 'react';
import {
  applyNonEuRule, applyPrintumoRates, getShippingAdmin, getShippingHistory, loadPrintumoRates, resolveShippingRate, updateShippingRate,
} from '../../lib/api/shippingAdminApi';
import { getErrorMessage } from '../../lib/api/errors';

// Admin « Livraison » : Min's règle lui-même, pays par pays et TAILLE par taille (un coût Printumo par taille vendue,
// correction Omar du 23/12/2026), le prix client (coût Printumo + règle), le délai, la mention douane et l'activation.
// Bouton « Charger les tarifs Printumo » : aperçu des changements, rien n'est appliqué avant « Appliquer ». Baisse de plus
// de 50 % ou coût à 0 € : « à valider » (bouton et automatique). La mise à jour automatique du lundi 06:00 met aussi
// « à valider » les hausses de plus de 20 %, les pays ou tailles nouveaux ou retirés. Règle hors UE : modifiable pour
// toutes les lignes hors UE d'un coup. Changement pris en compte aussitôt au panier, à la commande et sur /livraison.
const eur = (v) => (v == null ? '—' : `${Number(v).toFixed(2).replace('.', ',')} €`);
const KIND_LABELS = { offerte: 'Offerte', 'marge-euros': 'Coût + marge en €', 'marge-pourcent': 'Coût + marge en %' };
const CHANGE_LABELS = { nouveau: 'Nouveau', retire: 'Retiré', modifie: 'Modifié' };
const FAMILY_OF = (tier) => (tier ?? '').replace(/-[\d.]+x[\d.]+$/, '');

// Règle appliquée d'un coup à toutes les lignes hors UE (les lignes UE et Monaco restent offertes).
export const NonEuRuleForm = ({ defaults, onSaved }) => {
  const [kind, setKind] = useState(defaults?.ruleKind ?? 'marge-pourcent');
  const [value, setValue] = useState(String(defaults?.ruleValue ?? 20));
  const [round, setRound] = useState(String((defaults?.roundCents ?? 100) / 100));
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    setError(null); setResult(null);
    const body = { ruleKind: kind, ruleValue: Number(String(value).replace(',', '.')), roundCents: Math.round(Number(String(round).replace(',', '.')) * 100) };
    if (!Number.isFinite(body.ruleValue) || !Number.isFinite(body.roundCents)) { setError('Saisie invalide.'); return; }
    try {
      const { data } = await applyNonEuRule(body);
      setResult(`${data.updated} ligne(s) hors UE modifiée(s).`);
      onSaved();
    } catch (err) { setError(getErrorMessage(err)); }
  };
  return (
    <form className="shipping-admin__non-eu" onSubmit={submit} aria-label="Règle hors UE">
      <strong>Règle hors UE (toutes les lignes) :</strong>{' '}
      <select aria-label="Règle hors UE" value={kind} onChange={(e) => setKind(e.target.value)}>
        <option value="marge-pourcent">{KIND_LABELS['marge-pourcent']}</option>
        <option value="marge-euros">{KIND_LABELS['marge-euros']}</option>
      </select>
      <input aria-label="Marge hors UE" inputMode="decimal" size={5} value={value} onChange={(e) => setValue(e.target.value)} />
      <input aria-label="Arrondi hors UE (€)" inputMode="decimal" size={4} value={round} onChange={(e) => setRound(e.target.value)} />
      <button type="submit">Appliquer à toutes les lignes hors UE</button>
      <small> Par défaut : coût HT + 20 %, puis TVA sur le port (taux des réglages de prix), arrondi à l’euro supérieur.</small>
      {result && <p role="status">{result}</p>}
      {error && <p className="alert alert--error" role="alert">{error}</p>}
    </form>
  );
};

export const RateRow = ({ rate, onSaved }) => {
  const [kind, setKind] = useState(rate.ruleKind);
  const [value, setValue] = useState(String(rate.ruleValue ?? 0));
  const [round, setRound] = useState(String((rate.roundCents ?? 0) / 100));
  const [price, setPrice] = useState('');
  const [minDays, setMinDays] = useState(String(rate.minDays));
  const [maxDays, setMaxDays] = useState(String(rate.maxDays));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const save = async (extra = {}) => {
    setError(null);
    const body = {
      ruleKind: kind, ruleValue: Number(String(value).replace(',', '.')), roundCents: Math.round(Number(String(round).replace(',', '.')) * 100),
      minDays: Number(minDays), maxDays: Number(maxDays), ...extra,
    };
    if (price.trim() !== '') {
      const cents = Math.round(Number(price.replace(',', '.')) * 100);
      if (!Number.isFinite(cents) || cents < 0) { setError('Le prix doit être un montant positif ou nul (en €).'); return; }
      body.priceCents = cents;
    }
    if (Object.values(body).some((v) => typeof v === 'number' && !Number.isFinite(v))) { setError('Saisie invalide.'); return; }
    setBusy(true);
    try {
      await updateShippingRate(rate.country, rate.tier, body);
      setPrice('');
      onSaved();
    } catch (e) { setError(getErrorMessage(e)); } finally { setBusy(false); }
  };

  return (
    <tr data-rate={`${rate.country}-${rate.tier}`} className={rate.enabled ? '' : 'is-disabled'}>
      <td>{rate.countryName} ({rate.country})</td>
      <td>{rate.tierLabel}</td>
      <td title="Coût Printumo HT, pour information">{eur(rate.cost)}</td>
      <td>
        <select aria-label="Règle" value={kind} onChange={(e) => setKind(e.target.value)}>
          {Object.entries(KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        {kind !== 'offerte' && (
          <>
            <input aria-label="Marge" inputMode="decimal" size={5} value={value} onChange={(e) => setValue(e.target.value)} />
            <input aria-label="Arrondi (€)" inputMode="decimal" size={4} value={round} onChange={(e) => setRound(e.target.value)} />
          </>
        )}
      </td>
      <td>
        <strong>{rate.price > 0 ? eur(rate.price) : 'Offerte'}</strong>
        <input aria-label={`Prix client ${rate.country} ${rate.tier}`} placeholder="prix à la main" inputMode="decimal" size={7} value={price} onChange={(e) => setPrice(e.target.value)} />
      </td>
      <td>
        <input aria-label="Délai min" size={2} value={minDays} onChange={(e) => setMinDays(e.target.value)} />–
        <input aria-label="Délai max" size={2} value={maxDays} onChange={(e) => setMaxDays(e.target.value)} /> j
      </td>
      <td><input type="checkbox" aria-label="Mention douane" checked={rate.dutiesNotice} onChange={(e) => save({ dutiesNotice: e.target.checked })} /></td>
      <td><input type="checkbox" aria-label="Actif" checked={rate.enabled} onChange={(e) => save({ enabled: e.target.checked })} /></td>
      <td>
        <button type="button" onClick={() => save()} disabled={busy}>Enregistrer</button>
        {rate.pendingReason && (
          <div className="alert" role="note">
            À valider : {rate.pendingReason}{rate.pendingCost ? ` (nouveau coût ${eur(rate.pendingCost)})` : ''}{' '}
            <button type="button" onClick={async () => { await resolveShippingRate(rate.country, rate.tier, true); onSaved(); }}>Valider</button>
            <button type="button" onClick={async () => { await resolveShippingRate(rate.country, rate.tier, false); onSaved(); }}>Refuser</button>
          </div>
        )}
        {error && <p className="alert alert--error" role="alert">{error}</p>}
      </td>
    </tr>
  );
};

const ShippingAdminPage = () => {
  const [data, setData] = useState(null);
  const [history, setHistory] = useState([]);
  const [preview, setPreview] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState('FR');
  const [family, setFamily] = useState('');

  const reload = useCallback(async () => {
    try {
      const [{ data: d }, { data: h }] = await Promise.all([getShippingAdmin(), getShippingHistory()]);
      setData(d); setHistory(h ?? []);
    } catch (e) { setError(getErrorMessage(e)); }
  }, []);
  useEffect(() => { reload(); }, [reload]);

  const load = async () => {
    setBusy(true); setError(null); setMessage(null);
    try {
      const { data: p } = await loadPrintumoRates();
      setPreview(p);
    } catch (e) {
      setPreview(null);
      setError(e?.response?.data?.error ?? getErrorMessage(e));
    } finally { setBusy(false); }
  };

  const apply = async () => {
    setBusy(true); setError(null);
    try {
      const { data: r } = await applyPrintumoRates(preview.runId);
      setMessage(`${r.lines?.length ?? 0} ligne(s) appliquée(s).`);
      setPreview(null);
      await reload();
    } catch (e) { setError(e?.response?.data?.error ?? getErrorMessage(e)); } finally { setBusy(false); }
  };

  // Un tarif par pays ET par taille (des milliers de lignes) : on affiche un pays à la fois, filtrable par famille.
  const countries = [...new Map((data?.rates ?? []).map((r) => [r.country, r.countryName])).entries()];
  const rates = (data?.rates ?? []).filter((r) => (!filter || r.country === filter) && (!family || FAMILY_OF(r.tier) === family));
  const pending = (data?.rates ?? []).filter((r) => r.pendingReason);
  const last = data?.imports?.[0];

  return (
    <section className="admin-page shipping-admin">
      <h1>Livraison</h1>
      <p>
        Prix client TTC = (coût Printumo HT + règle) + TVA sur le port (taux des réglages de prix). Dans l’Union européenne et
        à Monaco, la règle par défaut est « Offerte » (0 €, le coût reste affiché). Un prix saisi à la main est TTC et devient la
        règle de la ligne (la marge HT est gardée quand le coût change). Taille vendue absente des grilles Printumo (A6 et
        40 × 40 papier, toile 60 × 45 au 23/12) : aucun tarif, offerte dans l’UE et à Monaco, non livrable ailleurs.
        Un tarif par taille vendue (toile, toile encadrée, papier roulé, papier encadré), lu dans les grilles Printumo.
        Baisse de plus de {data?.maxDecreasePercent ?? 50} % ou coût à 0 € = « à valider ». Mise à jour automatique chaque
        lundi à 06:00 : en plus, hausse de plus de {data?.maxAutoIncreasePercent ?? 20} %, pays ou taille nouveau ou retiré = « à valider ».
      </p>
      <p>
        <button type="button" onClick={load} disabled={busy}>Charger les tarifs Printumo</button>
        {last && <small> Dernier chargement : {new Date(last.createdAt).toLocaleString('fr-FR')} ({last.trigger}, {last.status}{last.message ? ` : ${last.message}` : ''})</small>}
      </p>
      {error && <p className="alert alert--error" role="alert">{error}</p>}
      {message && <p className="alert" role="status">{message}</p>}

      {preview && (
        <div className="shipping-admin__preview" aria-label="Aperçu des changements">
          <h2>Aperçu des changements ({preview.lines.length}, {preview.unchanged} inchangée(s))</h2>
          {preview.message && <p><small>{preview.message}</small></p>}
          {preview.lines.length === 0 ? <p>Aucun changement.</p> : (
            <table>
              <thead><tr><th>Pays</th><th>Taille</th><th>Changement</th><th>Coût</th><th>Prix client</th><th>À valider</th></tr></thead>
              <tbody>
                {preview.lines.map((l) => (
                  <tr key={`${l.country}-${l.tier}`}>
                    <td>{l.countryName} ({l.country})</td><td>{l.tierLabel}</td>
                    <td>{CHANGE_LABELS[l.kind] ?? l.kind}{l.increasePercent != null ? ` (${l.increasePercent > 0 ? '+' : ''}${l.increasePercent} %)` : ''}</td>
                    <td>{eur(l.oldCost)} → {eur(l.newCost)}</td>
                    <td>{eur(l.oldPrice)} → {eur(l.newPrice)}</td>
                    <td>{l.held ? l.holdReason : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <button type="button" onClick={apply} disabled={busy || preview.lines.length === 0}>Appliquer</button>
          <button type="button" onClick={() => setPreview(null)} disabled={busy}>Annuler</button>
        </div>
      )}

      {pending.length > 0 && <p className="alert" role="note">{pending.length} ligne(s) à valider (voir le tableau).</p>}
      {data && data.rates.length === 0 && (
        <p>Aucun tarif enregistré : seuls la France, l’Union européenne et Monaco sont livrés (offerte). Les pays hors UE s’ouvrent après « Charger les tarifs Printumo » puis « Appliquer ».</p>
      )}
      {data && data.rates.length > 0 && (
        <>
          <NonEuRuleForm defaults={data.nonEuDefault} onSaved={reload} />
          <select aria-label="Pays" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tous les pays</option>
            {countries.map(([cc, name]) => <option key={cc} value={cc}>{name} ({cc})</option>)}
          </select>
          <select aria-label="Famille" value={family} onChange={(e) => setFamily(e.target.value)}>
            <option value="">Toutes les familles</option>
            {(data.families ?? []).map((f) => <option key={f.family} value={f.family}>{f.label}</option>)}
          </select>
          <small> {rates.length} ligne(s)</small>
          <table className="shipping-admin__rates">
            <thead>
              <tr><th>Pays</th><th>Taille</th><th>Coût Printumo</th><th>Règle</th><th>Prix client</th><th>Délai</th><th>Douane</th><th>Actif</th><th /></tr>
            </thead>
            <tbody>
              {rates.map((r) => <RateRow key={`${r.country}-${r.tier}-${r.updatedAt}`} rate={r} onSaved={reload} />)}
            </tbody>
          </table>
        </>
      )}

      <h2>Historique</h2>
      {history.length === 0 ? <p>Aucune modification.</p> : (
        <table className="shipping-admin__history">
          <thead><tr><th>Quand</th><th>Qui</th><th>Pays</th><th>Taille</th><th>Quoi</th><th>Ancien → nouveau</th></tr></thead>
          <tbody>
            {history.map((h) => (
              <tr key={h.id || `${h.at}-${h.country}-${h.tier}-${h.field}`}>
                <td>{new Date(h.at).toLocaleString('fr-FR')}</td><td>{h.actor} ({h.source})</td>
                <td>{h.country}</td><td>{h.tier}</td><td>{h.field}</td><td>{h.oldValue ?? '—'} → {h.newValue ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
};

export default ShippingAdminPage;
