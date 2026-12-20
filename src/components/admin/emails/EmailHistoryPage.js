import { useCallback, useEffect, useState } from 'react';
import {
  clearEmailHistory, deleteEmailHistoryLine, getEmailHistory, getEmailHistoryPreview,
} from '../../../lib/api/emailAdminApi';
import { getErrorMessage } from '../../../lib/api/errors';
import ConfirmDialog from '../ConfirmDialog';
import EmailPreview from './EmailPreview';
import { KIND_LABELS, STATUS_LABELS, formatDateTime, kindLabel } from './emailRules';

const PAGE = 50;

/**
 * HISTORIQUE DES E-MAILS — repris de School IA : chaque e-mail parti, destinataire par destinataire, avec son statut.
 * Filtres (client ou adresse, dates, nature, statut), aperçu, suppression d'une ligne ou de tout.
 * Les e-mails du compte (confirmation, mot de passe) y figurent sans aperçu : ils portent un lien secret.
 */
const EmailHistoryPage = () => {
  const [typed, setTyped] = useState('');
  const [filters, setFilters] = useState({ q: '', from: '', to: '', kind: '', status: '' });
  const [data, setData] = useState({ total: 0, items: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [shown, setShown] = useState(PAGE);
  const [preview, setPreview] = useState(null);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => ({ ...f, q: typed.trim() })), 400);
    return () => clearTimeout(t);
  }, [typed]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v));
      const { data: d } = await getEmailHistory(params);
      setData({ total: d?.total ?? 0, items: d?.items ?? [] });
      setError(null);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { load(); setShown(PAGE); }, [load]);

  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));

  const show = async (line) => {
    try {
      const { data: html } = await getEmailHistoryPreview(line.id);
      setPreview(html);
    } catch (e) {
      setError(e?.response?.status === 404 ? 'Aperçu indisponible pour cet e-mail.' : getErrorMessage(e));
    }
  };

  const remove = async (line) => {
    try {
      await deleteEmailHistoryLine(line.id);
      setData((d) => ({ total: Math.max(0, d.total - 1), items: d.items.filter((l) => l.id !== line.id) }));
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  const clearAll = async () => {
    setClearing(false);
    try {
      await clearEmailHistory();
      setData({ total: 0, items: [] });
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  return (
    <section className="apage apage--wide">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Historique des e-mails</h1>
          <p className="apage__sub">Chaque e-mail parti, destinataire par destinataire : informations, offres, messages à un client, tests et e-mails du compte.</p>
        </div>
        <button type="button" className="abtn abtn--danger-text" disabled={data.total === 0} onClick={() => setClearing(true)}>Tout supprimer</button>
      </header>

      <div className="toolbar">
        <label className="field field--inline">
          <span className="sr-only">Rechercher</span>
          <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Client, adresse ou objet…" />
        </label>
        <label className="field field--inline"><span>Du</span><input type="date" value={filters.from} onChange={set('from')} /></label>
        <label className="field field--inline"><span>au</span><input type="date" value={filters.to} onChange={set('to')} /></label>
        <label className="field field--inline">
          <span className="sr-only">Nature</span>
          <select value={filters.kind} onChange={set('kind')} aria-label="Nature">
            <option value="">Toutes natures</option>
            {Object.entries(KIND_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className="field field--inline">
          <span className="sr-only">Statut</span>
          <select value={filters.status} onChange={set('status')} aria-label="Statut">
            <option value="">Tous statuts</option>
            {Object.entries(STATUS_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <span className="toolbar__count" role="status">
          {loading ? 'Chargement…' : `${data.items.length} e-mail${data.items.length > 1 ? 's' : ''}${data.total > data.items.length ? ` (les ${data.items.length} plus récents sur ${data.total})` : ''}`}
        </span>
      </div>

      {error && <div className="alert alert--error" role="alert">{error}</div>}

      {!loading && data.items.length === 0 ? (
        <div className="empty"><p className="empty__title">Aucun e-mail pour ces filtres</p></div>
      ) : (
        <div className={`ptable__wrap ${loading ? 'is-loading' : ''}`}>
          <table className="ptable ptable--cards">
            <thead>
              <tr>
                <th scope="col">Envoyé le</th><th scope="col">Destinataire</th><th scope="col">Objet</th>
                <th scope="col">Nature</th><th scope="col">Statut</th><th scope="col">Par</th><th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {data.items.slice(0, shown).map((l) => (
                <tr key={l.id}>
                  <td>{formatDateTime(l.sentAt)}</td>
                  <td>{l.customerName && <strong>{l.customerName}<br /></strong>}<span className="muted">{l.recipient}</span></td>
                  <td>{l.subject}</td>
                  <td>{kindLabel(l.kind)}</td>
                  <td>
                    {l.status === 'envoye'
                      ? <span className="tag tag--online">Envoyé</span>
                      : <span className="tag tag--danger" title={l.error ?? ''}>Échec</span>}
                  </td>
                  <td className="muted">{l.sentBy ?? 'Automatique'}</td>
                  <td className="ptable__actions">
                    <button type="button" className="abtn abtn--ghost abtn--sm" disabled={!l.hasPreview} onClick={() => show(l)}
                      title={l.hasPreview ? '' : 'Pas d’aperçu (lien secret, ou message trop lourd)'}>Aperçu</button>
                    <button type="button" className="abtn abtn--danger-text abtn--sm" onClick={() => remove(l)}
                      aria-label={`Supprimer la ligne du ${formatDateTime(l.sentAt)}`}>Supprimer</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data.items.length > shown && (
        <button type="button" className="abtn abtn--ghost" onClick={() => setShown((n) => n + PAGE)}>
          Afficher {Math.min(PAGE, data.items.length - shown)} de plus
        </button>
      )}

      <ConfirmDialog open={clearing} title="Supprimer tout l’historique ?" confirmLabel="Tout supprimer" onCancel={() => setClearing(false)} onConfirm={clearAll}>
        <p>Toutes les lignes de l’historique des e-mails seront supprimées. Cette action est définitive.</p>
      </ConfirmDialog>

      {preview !== null && <EmailPreview html={preview} onClose={() => setPreview(null)} />}
    </section>
  );
};

export default EmailHistoryPage;
