import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { searchAdminReviews } from '../../../lib/api/reviewApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { mediaUrl } from '../../../lib/images/media';
import { StarRating, formatRating } from '../../reviews/Stars';
import { NEGATIVE_REMINDER, STATUS_FILTERS, STATUS_TAGS, adminDateTime } from './reviewLabels';

const PAGE_SIZE = 30;

// Admin · Avis : chiffres, filtres (statut, note, recherche), liste avec aperçu. Par défaut : les avis à modérer.
// L'état est gardé dans l'adresse (?statut=…&note=…&q=…) : un retour depuis une fiche retrouve la même liste.
const ReviewsAdminPage = () => {
  const [params, setParams] = useSearchParams();
  const status = params.get('statut') ?? 'en_attente';
  const rating = params.get('note') ?? '';
  const q = params.get('q') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const [typed, setTyped] = useState(q);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v !== undefined && v !== null ? next.set(k, v) : next.delete(k)));
    if (changes.note === '') next.delete('note');
    if (changes.q === '') next.delete('q');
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
    searchAdminReviews({ status: status || undefined, rating: rating || undefined, q: q || undefined, page, pageSize: PAGE_SIZE })
      .then(({ data: d }) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [status, rating, q, page]);

  const stats = data?.stats;
  const pages = data ? Math.max(1, Math.ceil(data.found / PAGE_SIZE)) : 1;

  return (
    <section className="apage apage--wide">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Avis</h1>
          <p className="apage__sub">Les avis des clients livrés, relus avant publication. Publiez, refusez avec un motif, répondez publiquement.</p>
        </div>
        <Link className="abtn abtn--ghost" to="/avis" target="_blank" rel="noopener">Voir la page publique</Link>
      </header>

      <p className="alert alert--info radmin__legal" role="note"><strong>Rappel légal.</strong> {NEGATIVE_REMINDER}</p>

      {stats && (
        <ul className="kpis" aria-label="Chiffres des avis">
          <li className="kpi"><span className="kpi__value">{stats.published ? formatRating(stats.average) : '—'}</span><span className="kpi__label">note moyenne / 5</span></li>
          <li className="kpi"><span className="kpi__value">{stats.published}</span><span className="kpi__label">avis publiés</span></li>
          <li className={`kpi ${stats.pending ? 'kpi--alert' : ''}`}><span className="kpi__value">{stats.pending}</span><span className="kpi__label">en attente</span></li>
          <li className={`kpi ${stats.reported ? 'kpi--alert' : ''}`}><span className="kpi__value">{stats.reported}</span><span className="kpi__label">signalés</span></li>
          <li className="kpi"><span className="kpi__value">{stats.rejected}</span><span className="kpi__label">refusés</span></li>
        </ul>
      )}

      <div className="toolbar">
        <label className="field field--inline">
          <span className="sr-only">Rechercher un avis</span>
          <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="N° de commande, e-mail, prénom, œuvre, texte" />
        </label>
        <div className="segmented" role="group" aria-label="Statut">
          {STATUS_FILTERS.map((f) => (
            <button key={f.key || 'tous'} type="button" className={`segmented__btn ${status === f.key ? 'is-active' : ''}`}
              aria-pressed={status === f.key} onClick={() => update({ statut: f.key })}>{f.label}</button>
          ))}
        </div>
        <label className="field field--inline">
          <span className="sr-only">Note</span>
          <select value={rating} onChange={(e) => update({ note: e.target.value })} aria-label="Note">
            <option value="">Toutes les notes</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} étoile{n > 1 ? 's' : ''}</option>)}
          </select>
        </label>
        {data && <span className="toolbar__count">{data.found} avis</span>}
      </div>

      {error && <div className="alert alert--error" role="alert">{error}</div>}
      {loading && !data && <p className="state">Chargement des avis…</p>}

      {data && data.items.length === 0 && (
        <div className="empty">
          <p className="empty__title">{status === 'en_attente' && !q && !rating ? 'Aucun avis à modérer' : 'Aucun avis ne correspond'}</p>
          <p>{status === 'en_attente' && !q && !rating ? 'Les nouveaux avis apparaîtront ici dès leur dépôt.' : 'Essayez un autre filtre ou un autre mot.'}</p>
        </div>
      )}

      {data && data.items.length > 0 && (
        <ul className={`radmin__list ${loading ? 'is-loading' : ''}`}>
          {data.items.map((r) => {
            const tag = STATUS_TAGS[r.status];
            return (
              <li key={r.id} className="radmin__row">
                {r.artworkImage ? <img className="radmin__thumb" src={mediaUrl(r.artworkImage)} alt="" loading="lazy" /> : <span className="radmin__thumb" aria-hidden="true" />}
                <div className="radmin__main">
                  <p className="radmin__top">
                    <StarRating value={r.rating} size={14} />
                    {tag && <span className={`tag ${tag.className}`}>{tag.label}</span>}
                    {r.openReports > 0 && <span className="tag tag--danger">{r.openReports} signalement{r.openReports > 1 ? 's' : ''}</span>}
                    {r.photoCount > 0 && <span className="tag tag--draft">{r.photoCount} photo{r.photoCount > 1 ? 's' : ''}</span>}
                    {r.hasReply && <span className="tag tag--gold">Réponse publiée</span>}
                  </p>
                  <Link className="radmin__title" to={`/admin/avis/${r.id}`} state={{ back: `?${params}` }}>
                    {r.title || r.excerpt.slice(0, 60)}
                  </Link>
                  <p className="radmin__excerpt">{r.excerpt}</p>
                  <p className="radmin__meta">
                    {r.author} · {r.email} · « {r.artworkTitle} » · {r.orderNumber} · {adminDateTime(r.updatedAt ?? r.createdAt)}{r.updatedAt ? ' (modifié)' : ''}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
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

export default ReviewsAdminPage;
