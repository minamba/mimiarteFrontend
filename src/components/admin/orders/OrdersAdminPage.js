import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { searchOrders } from '../../../lib/api/orderAdminApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { mediaUrl } from '../../../lib/images/media';
import { ADMIN_STATUS_LABELS } from '../../../lib/content/orderTracking';
import { ORDER_FILTERS, StatusTag, formatDateTime, formatMoney } from './format';

const PAGE_SIZE = 50;
const SORTS = [
  { key: 'recent', label: 'Plus récentes' },
  { key: 'oldest', label: 'Plus anciennes' },
  { key: 'total', label: 'Montant' },
  { key: 'status', label: 'Statut' },
];
const OTHER_STATUSES = ['confirmee', 'preparation', 'impression', 'expediee', 'annulee', 'remboursee', 'en_attente_paiement'];

// Commandes (admin) : chiffres du mois, recherche, filtres (statut, client), tri, pagination.
// L'état est gardé dans l'adresse (?q=…&statut=…&client=…) : un retour depuis une fiche retrouve la même liste.
const OrdersAdminPage = () => {
  const [params, setParams] = useSearchParams();
  // Message laissé par la fiche (« Commande MA-… supprimée. »).
  const deletedNotice = useLocation().state?.notice;
  const q = params.get('q') ?? '';
  const status = params.get('statut') ?? '';
  const client = params.get('client') ?? '';
  const sort = params.get('tri') ?? 'recent';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const [typed, setTyped] = useState(q);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  // Recherche lancée 300 ms après la dernière frappe.
  useEffect(() => {
    if (typed === q) return undefined;
    const t = setTimeout(() => update({ q: typed.trim() }), 300);
    return () => clearTimeout(t);
  });   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    searchOrders({ q: q || undefined, status: status || undefined, client: client || undefined, sort, page, pageSize: PAGE_SIZE })
      .then(({ data: d }) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, status, client, sort, page]);

  const stats = data?.stats;
  const pages = data ? Math.max(1, Math.ceil(data.found / PAGE_SIZE)) : 1;
  const filtered = Boolean(q || status || client);
  const quick = ORDER_FILTERS.some((f) => f.key === status);

  return (
    <section className="apage apage--wide">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Commandes</h1>
          <p className="apage__sub">
            Paiements, fabrication et livraison de chaque commande.
            {data?.paymentMode === 'test' && <> <span className="tag tag--gold">Paiement de test (développement)</span></>}
            {data?.paymentMode === 'indisponible' && <> <span className="tag tag--draft">Paiement indisponible : clé Stripe absente</span></>}
            {data?.provider && <> · Fabricant actif : <strong>{data.provider.displayName}</strong></>}
          </p>
        </div>
      </header>

      {stats && (
        <ul className="kpis" aria-label="Chiffres d’ensemble">
          <li className="kpi"><span className="kpi__value">{formatMoney(stats.revenueMonth)}</span><span className="kpi__label">chiffre d’affaires du mois</span></li>
          <li className="kpi"><span className="kpi__value">{stats.ordersMonth}</span><span className="kpi__label">commandes ce mois</span></li>
          <li className="kpi"><span className="kpi__value">{formatMoney(stats.averageBasket)}</span><span className="kpi__label">panier moyen</span></li>
          <li className={`kpi ${stats.toProcess ? 'kpi--alert' : ''}`}><span className="kpi__value">{stats.toProcess}</span><span className="kpi__label">à traiter</span></li>
          <li className={`kpi ${stats.incidents ? 'kpi--alert' : ''}`}><span className="kpi__value">{stats.incidents}</span><span className="kpi__label">incidents</span></li>
        </ul>
      )}

      {client && (
        <p className="ofilter-chip">
          Commandes du client n° {client}
          {' '}<Link to={`/admin/customers/${client}`}>voir sa fiche</Link>
          <button type="button" className="ofilter-chip__x" onClick={() => update({ client: '' })} aria-label="Retirer le filtre client">×</button>
        </p>
      )}

      <div className="toolbar">
        <label className="field field--inline">
          <span className="sr-only">Rechercher une commande</span>
          <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="N° de commande, nom, e-mail ou ville" />
        </label>
        <div className="segmented" role="group" aria-label="Statut">
          {ORDER_FILTERS.map((f) => (
            <button key={f.key || 'all'} type="button" className={`segmented__btn ${status === f.key ? 'is-active' : ''}`}
              aria-pressed={status === f.key} onClick={() => update({ statut: f.key })}>{f.label}</button>
          ))}
        </div>
        <label className="field field--inline">
          <span className="sr-only">Autre statut</span>
          <select value={quick ? '' : status} onChange={(e) => update({ statut: e.target.value })}>
            <option value="">Autre statut…</option>
            {OTHER_STATUSES.map((s) => <option key={s} value={s}>{ADMIN_STATUS_LABELS[s]}</option>)}
            <option value="tous">Toutes, y compris non payées</option>
          </select>
        </label>
        <label className="field field--inline">
          <span className="sr-only">Trier</span>
          <select value={sort} onChange={(e) => update({ tri: e.target.value === 'recent' ? '' : e.target.value })}>
            {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        {data && <span className="toolbar__count">{data.found} commande{data.found > 1 ? 's' : ''}</span>}
      </div>

      {deletedNotice && <div className="alert alert--success" role="status">{deletedNotice}</div>}
      {error && <div className="alert alert--error" role="alert">{error}</div>}
      {loading && !data && <p className="state">Chargement des commandes…</p>}

      {data && data.items.length === 0 && (
        <div className="empty">
          <p className="empty__title">{filtered ? 'Aucune commande ne correspond' : 'Aucune commande pour l’instant'}</p>
          <p>{filtered ? 'Essayez un autre mot ou retirez le filtre.' : 'Les commandes payées apparaîtront ici, avec leur suivi de fabrication.'}</p>
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className={`ptable__wrap ${loading ? 'is-loading' : ''}`}>
          <table className="ptable ptable--cards otable">
            <thead>
              <tr>
                <th scope="col">Commande</th>
                <th scope="col">Client</th>
                <th scope="col">Œuvres</th>
                <th scope="col">Statut</th>
                <th scope="col" className="otable__num">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((o) => (
                <tr key={o.id} className={o.attention ? 'is-attention' : ''}>
                  <td>
                    <Link className="ctable__name" to={`/admin/orders/${o.id}`} state={{ back: `?${params}` }}>{o.number}</Link>
                    <span className="ctable__email">{formatDateTime(o.createdAt)}{o.paymentMode === 'test' && <span className="tag tag--draft">test</span>}</span>
                  </td>
                  <td>
                    {o.customerId
                      ? <Link to={`/admin/customers/${o.customerId}`}>{o.name}</Link>
                      : <>{o.name} <span className="tag tag--draft" title="Commande passée sans compte">sans compte</span></>}
                    <span className="ctable__email">{o.email}</span>
                  </td>
                  <td>
                    <span className="otable__art">
                      {o.thumb ? <img src={mediaUrl(o.thumb)} alt="" className="otable__thumb" loading="lazy" /> : <span className="otable__thumb" />}
                      <span>{o.title}{o.itemCount > 1 ? ` + ${o.itemCount - 1}` : ''}</span>
                    </span>
                  </td>
                  <td>
                    <StatusTag status={o.status} label={o.statusLabel} />
                    {o.attention && <span className="otable__warn" title={o.attention}>⚠ à traiter</span>}
                  </td>
                  <td className="otable__num">{formatMoney(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && pages > 1 && (
        <nav className="pager" aria-label="Pages">
          <button type="button" className="abtn abtn--ghost abtn--sm" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>Précédente</button>
          <span>Page {page} sur {pages}</span>
          <button type="button" className="abtn abtn--ghost abtn--sm" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })}>Suivante</button>
        </nav>
      )}
    </section>
  );
};

export default OrdersAdminPage;
