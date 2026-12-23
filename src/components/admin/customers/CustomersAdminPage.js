import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { searchCustomers } from '../../../lib/api/customerAdminApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { countryName, formatDate, fullName, timeAgo } from './format';
import Icon from '../../Icons';
import { useAdminAccess } from '../AdminAccess';
import AccountActions from '../users/AccountActions';
import { useAccountManager } from '../users/AccountDialogs';

const PAGE_SIZE = 50;
// Admin · Utilisateurs et rôles : filtre par type de compte (paramètre « compte » de l'adresse).
const SEGMENTS = [
  { key: '', label: 'Tous' },
  { key: 'clients', label: 'Clients' },
  { key: 'equipe', label: 'Équipe' },
  { key: 'bannis', label: 'Bannis' },
];
const FILTERS = [
  { key: '', label: 'Tous' },
  { key: 'true', label: 'Inscrits aux offres' },
  { key: 'false', label: 'Non inscrits' },
];
const SORTS = [
  { key: 'recent', label: 'Inscription récente' },
  { key: 'oldest', label: 'Inscription ancienne' },
  { key: 'seen', label: 'Dernière visite' },
  { key: 'name', label: 'Nom (A → Z)' },
  { key: 'locked_first', label: 'Verrouillés en premier' },
  { key: 'locked', label: 'Comptes verrouillés seulement' },
];

// Clients (admin) : chiffres d'ensemble, recherche, filtre newsletter, tri, pagination.
// L'état est gardé dans l'adresse (?q=…&offres=…) : un retour depuis une fiche retrouve la même liste.
const CustomersAdminPage = () => {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const offers = params.get('offres') ?? '';
  const sort = params.get('tri') ?? 'recent';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const segment = params.get('compte') ?? '';

  const [typed, setTyped] = useState(q);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [version, setVersion] = useState(0);   // rechargement après un geste sur un compte
  const access = useAdminAccess();
  const manager = useAccountManager(() => setVersion((v) => v + 1));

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
    searchCustomers({ q: q || undefined, segment: segment || undefined, offers: offers || undefined, sort, page, pageSize: PAGE_SIZE })
      .then(({ data: d }) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [q, segment, offers, sort, page, version]);

  const stats = data?.stats;
  const pages = data ? Math.max(1, Math.ceil(data.found / PAGE_SIZE)) : 1;
  const filtered = Boolean(q || offers || segment);

  return (
    <section className="apage apage--wide">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Clients</h1>
          <p className="apage__sub">Les comptes créés sur le site, leur adresse et leur consentement aux e-mails d’offres.</p>
        </div>
        {access.can('utilisateurs') && (
          <button type="button" className="abtn abtn--primary" onClick={() => manager.open('create')}>
            <Icon name="plus" size={18} /> {access.isSuperAdmin ? 'Ajouter un compte' : 'Ajouter un client'}
          </button>
        )}
      </header>

      {manager.notice && <div className="alert alert--success" role="status">{manager.notice}</div>}

      {stats && (
        <ul className="kpis" aria-label="Chiffres d’ensemble">
          <li className="kpi"><span className="kpi__value">{stats.total}</span><span className="kpi__label">clients</span></li>
          <li className="kpi"><span className="kpi__value">{stats.newLast30Days}</span><span className="kpi__label">nouveaux sur 30 jours</span></li>
          <li className="kpi"><span className="kpi__value">{stats.activeLast30Days}</span><span className="kpi__label">venus sur 30 jours</span></li>
          <li className="kpi">
            <span className="kpi__value">{stats.offersEmail}</span>
            <span className="kpi__label">inscrits aux offres{stats.total ? ` · ${Math.round((stats.offersEmail / stats.total) * 100)} %` : ''}</span>
          </li>
          <li className="kpi"><span className="kpi__value">{stats.emailConfirmed}</span><span className="kpi__label">e-mails confirmés</span></li>
          {stats.team !== undefined && <li className="kpi"><span className="kpi__value">{stats.team}</span><span className="kpi__label">dans l’équipe</span></li>}
          {stats.banned > 0 && <li className="kpi kpi--alert"><span className="kpi__value">{stats.banned}</span><span className="kpi__label">bannis</span></li>}
        </ul>
      )}

      <div className="toolbar">
        <label className="field field--inline">
          <span className="sr-only">Rechercher un client</span>
          <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)}
            placeholder="Nom, e-mail, ville, code postal ou téléphone" />
        </label>
        <div className="segmented" role="group" aria-label="Type de compte">
          {SEGMENTS.map((f) => (
            <button key={f.key || 'all'} type="button" className={`segmented__btn ${segment === f.key ? 'is-active' : ''}`}
              aria-pressed={segment === f.key} onClick={() => update({ compte: f.key })}>{f.label}</button>
          ))}
        </div>
        <div className="segmented" role="group" aria-label="E-mails d’offres">
          {FILTERS.map((f) => (
            <button key={f.key || 'all'} type="button" className={`segmented__btn ${offers === f.key ? 'is-active' : ''}`}
              aria-pressed={offers === f.key} onClick={() => update({ offres: f.key })}>{f.label}</button>
          ))}
        </div>
        <label className="field field--inline">
          <span className="sr-only">Trier</span>
          <select value={sort} onChange={(e) => update({ tri: e.target.value === 'recent' ? '' : e.target.value })}>
            {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        {data && <span className="toolbar__count">{data.found} client{data.found > 1 ? 's' : ''}{filtered ? ' trouvé' + (data.found > 1 ? 's' : '') : ''}</span>}
      </div>

      {error && <div className="alert alert--error" role="alert">{error}</div>}
      {loading && !data && <p className="state">Chargement des clients…</p>}

      {data && data.items.length === 0 && (
        <div className="empty">
          <p className="empty__title">{filtered ? 'Aucun client ne correspond' : 'Aucun client pour l’instant'}</p>
          <p>{filtered ? 'Essayez un autre mot ou retirez le filtre.' : 'Les comptes apparaîtront ici dès leur création sur le site.'}</p>
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className={`ptable__wrap ${loading ? 'is-loading' : ''}`}>
          <table className="ptable ptable--cards ctable">
            <thead>
              <tr>
                <th scope="col">Client</th>
                <th scope="col">Ville</th>
                <th scope="col">Offres</th>
                <th scope="col">Inscription</th>
                <th scope="col">Dernière visite</th>
                <th scope="col" className="ctable__actions"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link className="ctable__name" to={`/admin/customers/${c.id}`} state={{ back: `?${params}` }}>
                      {fullName(c) ?? <em>Nom non renseigné</em>}
                    </Link>
                    <span className="ctable__email">
                      {c.email}
                      {!c.emailConfirmed && <span className="tag tag--draft" title="Adresse e-mail pas encore confirmée">non confirmé</span>}
                    </span>
                    <span className="ctable__badges">
                      {c.role && c.role.systemKey !== 'client' && (
                        <span className={`tag ${c.role.opensAdmin ? 'tag--gold' : 'tag--draft'}`} title="Rôle du compte">{c.role.name}</span>
                      )}
                      {c.banned && (
                        <span className="tag tag--danger" title={`Motif : ${c.banned.reason}${c.banned.until ? ` · jusqu’au ${formatDate(c.banned.until)}` : ' · définitif'}`}>
                          Banni{c.banned.until ? ` jusqu’au ${formatDate(c.banned.until)}` : ''}
                        </span>
                      )}
                      {c.lockedUntil && <span className="tag tag--draft" title="Trop d’essais de mot de passe">Verrouillé</span>}
                    </span>
                  </td>
                  <td>{c.city ? `${c.city}${c.country && c.country !== 'FR' ? ` · ${countryName(c.country)}` : ''}` : <span className="muted">—</span>}</td>
                  <td>{c.offersEmail ? <span className="tag tag--online">Inscrit</span> : <span className="muted">Non</span>}</td>
                  <td>{formatDate(c.createdAt)}</td>
                  <td>{timeAgo(c.lastSeenAt)}</td>
                  <td className="ctable__actions">
                    {/* Colonne d'actions : « Commandes du client » (liste des commandes filtrée sur ce client). */}
                    <Link className="ctable__action" to={`/admin/orders?client=${c.id}`}
                      title="Commandes du client" aria-label={`Commandes de ${fullName(c) ?? c.email}`}>
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 7h14l-1.2 12.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8Z" /><path d="M9 10V6a3 3 0 0 1 6 0v4" />
                      </svg>
                    </Link>
                    {/* Gestes sur le compte (Admin · Utilisateurs et rôles) : modifier, mot de passe, rôle, bannir, supprimer. */}
                    <AccountActions account={c} onAction={manager.open} />
                  </td>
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
      {manager.dialog}
    </section>
  );
};

export default CustomersAdminPage;
