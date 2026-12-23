import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { getReviews } from '../../lib/api/reviewApi';
import { useT } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';
import { getErrorMessage } from '../../lib/api/errors';
import ReviewCard from './ReviewCard';
import ReviewsInfo from './ReviewsInfo';
import { StarRating, useFormatRating, useStarsText } from './Stars';

const PAGE_SIZE = 10;
const SORTS = [
  { key: 'recent', label: tk('Les plus récents') },
  { key: 'best', label: tk('Les mieux notés') },
  { key: 'worst', label: tk('Les moins bien notés') },
];

// Note moyenne, nombre d'avis et répartition 5 → 1 (chaque barre filtre la liste sur sa note).
export const ReviewSummary = ({ summary, active, onPick }) => {
  const t = useT();
  const formatRating = useFormatRating();
  const starsText = useStarsText();
  const total = summary?.count ?? 0;
  // Aucun avis publié : pas de « 0,0/5 · 0 avis vérifié » en grand (audit conversion du 23/12/2026). La page dit déjà,
  // sobrement, que les premiers avis apparaîtront après relecture. Jamais de note ni d'avis inventés.
  if (!total) return null;
  return (
    <div className="rv-summary">
      <div className="rv-summary__score">
        <p className="rv-summary__avg"><span>{formatRating(summary?.average)}</span><small>/5</small></p>
        <StarRating value={summary?.average ?? 0} size={20} />
        <p className="rv-summary__count">{total > 1 ? t('{count} avis vérifiés', { count: total }) : t('{count} avis vérifié', { count: total })}</p>
      </div>
      <ul className="rv-summary__bars" aria-label={t('Répartition des notes')}>
        {(summary?.distribution ?? []).map((d) => {
          const pct = total ? Math.round((d.count / total) * 100) : 0;
          const label = t('{stars} : {count} avis ({pct} %)', { stars: starsText(d.stars), count: d.count, pct });
          const bar = (
            <>
              <span className="rv-summary__label">{d.stars} ★</span>
              <span className="rv-summary__track" aria-hidden="true"><span style={{ width: `${pct}%` }} /></span>
              <span className="rv-summary__n">{d.count}</span>
            </>
          );
          return (
            <li key={d.stars}>
              {onPick ? (
                <button type="button" className={`rv-summary__bar ${active === d.stars ? 'is-active' : ''}`} aria-pressed={active === d.stars}
                  aria-label={t('Filtrer : {label}', { label })} disabled={!d.count && active !== d.stars} onClick={() => onPick(active === d.stars ? null : d.stars)}>
                  {bar}
                </button>
              ) : <span className="rv-summary__bar" aria-label={label}>{bar}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

// Page publique « Avis clients » (/avis) : résumé, filtres (note, avec photos), tri, liste paginée, encart de modération.
// Filtres gardés dans l'adresse (?note=5&photos=1&tri=best&page=2).
const ReviewsPage = () => {
  const t = useT();
  const starsText = useStarsText();
  const [params, setParams] = useSearchParams();
  const rating = Number(params.get('note')) || null;
  const photos = params.get('photos') === '1';
  const sort = params.get('tri') ?? 'recent';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = t('Avis clients · Mimiarte');
    const meta = document.querySelector('meta[name="description"]');
    const before = meta?.getAttribute('content');
    meta?.setAttribute('content', t('Les avis vérifiés des clients Mimiarte sur leurs tableaux imprimés et encadrés, relus avant publication.'));
    return () => { if (meta && before != null) meta.setAttribute('content', before); };
  }, [t]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    getReviews({ rating: rating ?? undefined, photos: photos || undefined, sort, page, pageSize: PAGE_SIZE })
      .then(({ data: d }) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [rating, photos, sort, page]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next, { replace: true });
  };

  const pages = data ? Math.max(1, Math.ceil(data.found / PAGE_SIZE)) : 1;
  const filtered = Boolean(rating || photos);
  const total = data?.summary?.count ?? 0;

  return (
    <div className="rv-page container">
      <header className="rv-page__head">
        <p className="eyebrow eyebrow--line">{t('Avis clients')}</p>
        <h1 className="rv-page__title">{t('Ce que nos clients')} <em>{t('en disent')}</em></h1>
        <p className="rv-page__lead">
          {t('Chaque avis est écrit par un client qui a reçu son œuvre, et relu par notre équipe avant publication — qu’il soit élogieux ou critique.')}
        </p>
      </header>

      {error && <p className="alert alert--error" role="alert">{error}</p>}
      {!data && loading && <p className="acct__state">{t('Chargement des avis…')}</p>}

      {data && (
        <div className="rv-page__grid">
          <div className="rv-page__side">
            <ReviewSummary summary={data.summary} active={rating} onPick={(n) => update({ note: n ? String(n) : '' })} />
            <ReviewsInfo policy={data.policy} />
          </div>

          <section className="rv-page__main" aria-labelledby="rv-list-title">
            <h2 id="rv-list-title" className="sr-only">{t('Liste des avis')}</h2>
            {total > 0 && (
              <div className="rv-filters">
                <div className="rv-filters__ratings" role="group" aria-label={t('Filtrer par note')}>
                  <button type="button" className={`rv-chip ${!rating ? 'is-active' : ''}`} aria-pressed={!rating} onClick={() => update({ note: '' })}>{t('Toutes')}</button>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <button key={n} type="button" className={`rv-chip ${rating === n ? 'is-active' : ''}`} aria-pressed={rating === n}
                      aria-label={starsText(n)} onClick={() => update({ note: String(n) })}>{n} ★</button>
                  ))}
                </div>
                <label className="rv-filters__check">
                  <input type="checkbox" checked={photos} onChange={(e) => update({ photos: e.target.checked ? '1' : '' })} />
                  <span>{t('Avec photos')}</span>
                </label>
                <label className="rv-filters__sort">
                  <span className="sr-only">{t('Trier les avis')}</span>
                  <select value={sort} onChange={(e) => update({ tri: e.target.value === 'recent' ? '' : e.target.value })}>
                    {SORTS.map((s) => <option key={s.key} value={s.key}>{t(s.label)}</option>)}
                  </select>
                </label>
              </div>
            )}

            {total > 0 && (
              <p className="rv-filters__count" aria-live="polite">
                {!filtered ? t('{count} avis', { count: data.found })
                  : data.found > 1 ? t('{count} avis correspondants à votre sélection', { count: data.found })
                    : t('{count} avis correspondant à votre sélection', { count: data.found })}
              </p>
            )}

            {data.items.length === 0 && (
              <div className="rv-empty">
                <p className="rv-empty__title">{filtered ? t('Aucun avis ne correspond à cette sélection.') : t('Aucun avis publié pour le moment.')}</p>
                <p>{filtered ? t('Essayez une autre note ou retirez le filtre « Avec photos ».') : t('Les premiers avis de nos clients apparaîtront ici après relecture.')}</p>
              </div>
            )}

            <div className={`rv-list ${loading ? 'is-loading' : ''}`}>
              {data.items.map((r) => <ReviewCard key={r.id} review={r} reportReasons={data.reportReasons} />)}
            </div>

            {pages > 1 && (
              <nav className="rv-pager" aria-label={t('Pages d’avis')}>
                <button type="button" className="abtn abtn--ghost abtn--sm" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>{t('Précédents')}</button>
                <span>{t('Page {page} sur {pages}', { page, pages })}</span>
                <button type="button" className="abtn abtn--ghost abtn--sm" disabled={page >= pages} onClick={() => update({ page: String(page + 1) })}>{t('Suivants')}</button>
              </nav>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default ReviewsPage;
