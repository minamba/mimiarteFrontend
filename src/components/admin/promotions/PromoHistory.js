import { useCallback, useEffect, useState } from 'react';
import { clearPromoEvents, getPromoEvents } from '../../../lib/api/promotionApi';
import { getErrorMessage } from '../../../lib/api/errors';
import ConfirmDialog from '../ConfirmDialog';
import { fmtDate } from './promoFormat';

// Historique des promotions et des codes promo (Admin · Promotions) : 100 lignes par page, bouton pour tout supprimer.
const ENTITY = { offer: 'Promotion', code: 'Code promo', historique: 'Historique', visual: 'Visuel (ancien)' };
export const eventLabel = (ev) => `${ENTITY[ev.entity] ?? ev.entity} · ${ev.action}`;

const PromoHistory = ({ refreshKey }) => {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback((p) => getPromoEvents(p)
    .then(({ data: d }) => { setData(d); setError(null); })
    .catch((e) => setError(getErrorMessage(e))), []);

  useEffect(() => { load(page); }, [load, page, refreshKey]);

  const clear = async () => {
    setBusy(true);
    try {
      await clearPromoEvents();
      setConfirming(false);
      if (page === 1) await load(1); else setPage(1);
    } catch (e) { setError(getErrorMessage(e)); } finally { setBusy(false); }
  };

  const items = data?.items ?? [];
  const pages = data?.pages ?? 1;
  if (!items.length && !error) return null;
  return (
    <>
      <div className="promo-history__head">
        <h2 className="cdetail__title">Historique <small className="muted">· {data?.total ?? 0} ligne{(data?.total ?? 0) > 1 ? 's' : ''}</small></h2>
        <button type="button" className="abtn abtn--ghost abtn--sm promo-history__clear" onClick={() => setConfirming(true)}>
          Supprimer l’historique
        </button>
      </div>
      {error && <div className="alert alert--error" role="alert">{error}</div>}
      <div className="ptable__wrap">
        <table className="ptable ptable--cards">
          <thead><tr><th scope="col">Quand</th><th scope="col">Qui</th><th scope="col">Quoi</th><th scope="col">Détail</th></tr></thead>
          <tbody>
            {items.map((ev, i) => (
              <tr key={`${ev.atUtc}-${i}`}>
                <td>{fmtDate(ev.atUtc) ?? '—'}</td><td>{ev.by}</td>
                <td>{eventLabel(ev)}</td>
                <td style={{ whiteSpace: 'normal' }}>{ev.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="pager" aria-label="Pages de l’historique">
          <button type="button" className="abtn abtn--ghost abtn--sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Précédente</button>
          <span>Page {page} sur {pages}</span>
          <button type="button" className="abtn abtn--ghost abtn--sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Suivante</button>
        </nav>
      )}
      <ConfirmDialog open={confirming} title="Supprimer tout l’historique ?" confirmLabel="Supprimer" busyLabel="Suppression…" busy={busy}
        onCancel={() => setConfirming(false)} onConfirm={clear}>
        <p>Les {data?.total ?? 0} lignes seront effacées définitivement. Les promotions et les codes ne changent pas.
          Une ligne « historique vidé » gardera la trace de qui l’a fait et quand.</p>
      </ConfirmDialog>
    </>
  );
};

export default PromoHistory;
