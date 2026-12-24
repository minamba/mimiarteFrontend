// Admin Tarifs > onglet « Échelle » (super-admin seul) : lecture, modification ligne à ligne, import CSV (aperçu puis
// application), export, historique. Plancher, marge et refus viennent du serveur ; aucun prix n'est calculé ici.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { exportPriceLadder, getPriceLadder, getPriceLadderHistory, importPriceLadder, updateLadderPrice } from '../../../lib/api/pricingApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { FINITIONS, PROPORTIONS, grouper, verifier, pourcent } from './echelle';

const MOTIFS = {
  'echelle-initiale': 'Échelle initiale', admin: 'Admin', 'import-csv': 'Import CSV',
  'cout-plancher': 'Coût en hausse (plancher)', 'cout-ordre': 'Coût en hausse (ordre)',
};
const euros = (v) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(v);
const cm = (v) => String(v).replace('.', ',');
const quand = (v) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v));

// Refus de la grille : { errors: [{ code, message }] } ; sinon le message d'erreur commun.
const refus = (e) => {
  const errors = e?.response?.data?.errors;
  return Array.isArray(errors) && errors.length ? errors.map((x) => x.message).join(' ') : getErrorMessage(e);
};

const EchelleTab = () => {
  const [data, setData] = useState(null);
  const [history, setHistory] = useState([]);
  const [ratio, setRatio] = useState('1:1');
  const [saisie, setSaisie] = useState({});
  const [message, setMessage] = useState(null);
  const [csv, setCsv] = useState('');
  const [busy, setBusy] = useState(false);

  const charger = useCallback(async () => {
    try {
      const [ladder, changes] = await Promise.all([getPriceLadder(), getPriceLadderHistory()]);
      setData(ladder.data);
      setHistory(changes.data);
    } catch (e) {
      setMessage({ ok: false, text: getErrorMessage(e) });
    }
  }, []);
  useEffect(() => { charger(); }, [charger]);

  const groupes = useMemo(() => grouper(data?.rows ?? []), [data]);

  const agir = async (action) => {
    setBusy(true);
    setMessage(null);
    try {
      const text = await action();
      if (text) setMessage({ ok: true, text });
    } catch (e) {
      setMessage({ ok: false, text: refus(e) });
    } finally {
      setBusy(false);
    }
  };

  const enregistrer = (row) => agir(async () => {
    const prix = Number(saisie[row.id]);
    await updateLadderPrice(row.id, prix);
    setSaisie((s) => ({ ...s, [row.id]: undefined }));
    await charger();
    return `${row.finishLabel} ${row.size} (${row.ratio}) : ${prix} € enregistré.`;
  });

  const importer = (dryRun) => agir(async () => {
    const { data: r } = await importPriceLadder(csv, dryRun);
    if (!dryRun) await charger();
    return `${dryRun ? 'Aperçu (rien n’est enregistré)' : 'Import appliqué'} : ${r.changed} prix modifiés, ${r.added} lignes nouvelles.`;
  });

  // Téléchargement par l'API (jeton d'accès) : un simple lien serait refusé (401).
  const exporter = () => agir(async () => {
    const { data: blob } = await exportPriceLadder();
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = 'echelle-prix.csv';
    a.click();
    URL.revokeObjectURL(href);
  });

  const retour = message && <p className={`alert ${message.ok ? 'alert--success' : 'alert--error'}`} role="status">{message.text}</p>;
  if (!data) return retour || <p className="state">Chargement de la grille…</p>;

  return (
    <>
      <p className="apage__sub">
        Prix TTC commun à toutes les œuvres d’une même proportion. Marge minimale : {pourcent(data.minMarginRate)} ; toiles d’au
        moins {data.largeCanvasMinAreaCm2} cm² : {pourcent(data.largeCanvasMinMarginRate)}. Prix finissant par 9, croissants avec la
        taille, toile encadrée plus chère que la toile nue.
      </p>
      {retour}

      <div className="segmented" role="tablist" aria-label="Proportion">
        {PROPORTIONS.map((r) => (
          <button key={r} type="button" role="tab" aria-selected={r === ratio} className={`segmented__btn ${r === ratio ? 'is-active' : ''}`}
            onClick={() => setRatio(r)}>{r}</button>
        ))}
      </div>

      {FINITIONS.filter((f) => groupes[ratio]?.[f.code]).map((f) => (
        <section key={f.code} className="psection">
          <h2 className="asection">{f.label}</h2>
          <div className="ptable__wrap">
            <table className="ptable">
              <thead><tr><th>Format</th><th>Prix</th><th>Coût payé</th><th>Plancher</th><th>Marge</th><th>Nouveau prix</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {groupes[ratio][f.code].map((row) => {
                  const v = saisie[row.id];
                  const alertes = v ? verifier(row, Number(v), data.rows) : [];
                  return (
                    <tr key={row.id}>
                      <td>{cm(row.widthCm)} × {cm(row.heightCm)} cm</td>
                      <td className="ptable__total">{row.price} €</td>
                      <td>{row.paidCost == null ? '–' : euros(row.paidCost)}</td>
                      <td>{row.floor == null ? '–' : `${row.floor} €`} ({pourcent(row.minRate)})</td>
                      <td>{pourcent(row.margin)}</td>
                      <td>
                        <input type="number" step="10" className="ptable__input" value={v ?? ''} aria-label={`Nouveau prix ${f.label} ${row.size}`}
                          onChange={(e) => setSaisie((s) => ({ ...s, [row.id]: e.target.value }))} />
                        {alertes.map((a) => <span key={a} className="ptable__note">{a}</span>)}
                      </td>
                      <td className="ptable__actions">
                        <button type="button" className="abtn abtn--primary abtn--sm" disabled={busy || !v || alertes.length > 0}
                          onClick={() => enregistrer(row)}>Enregistrer</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <section className="psection">
        <h2 className="asection">Import et export CSV</h2>
        <textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={6} style={{ width: '100%' }} aria-label="Grille au format CSV"
          placeholder="ratio,support,finition,code,largeur_cm,hauteur_cm,prix" />
        <div className="ptable__actions">
          <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => importer(true)} disabled={busy || !csv.trim()}>Aperçu</button>
          <button type="button" className="abtn abtn--primary abtn--sm" onClick={() => importer(false)} disabled={busy || !csv.trim()}>Appliquer</button>
          <button type="button" className="abtn abtn--ghost abtn--sm" onClick={exporter} disabled={busy}>Exporter la grille</button>
        </div>
      </section>

      {history.length > 0 && (
        <details className="phistory">
          <summary>Historique des prix</summary>
          <ul>
            {history.map((h) => (
              <li key={h.id}>
                <span>{quand(h.at)}</span>
                <span>{MOTIFS[h.reason] ?? h.reason}</span>
                <span>{h.ratio} · {FINITIONS.find((f) => f.code === h.finish)?.label ?? h.finish} {h.size} : {h.oldPrice == null ? 'nouveau' : `${h.oldPrice} €`} → {h.newPrice} €{h.detail && ` (${h.detail})`} · {h.actor}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
};

export default EchelleTab;
