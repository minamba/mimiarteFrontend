import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../ConfirmDialog';
import NewArtworkChoice from './NewArtworkChoice';
import { fetchCollections } from '../../../lib/actions/collectionActions';
import {
  fetchAdminArtworks, deleteArtwork, featureArtwork, publishArtwork, reorderArtworks, resetAdminArtwork,
} from '../../../lib/actions/adminArtworkActions';
import { sortArtworks } from '../../../lib/reducers/adminArtworkReducer';
import { setArtworkHonor } from '../../../lib/api/artworkApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { mediaUrl } from '../../../lib/images/media';
import { formatPrice, moveItem, plural } from './format';

const STATUS = { all: 'Toutes', online: 'En ligne', draft: 'Brouillons' };

// Œuvres : toutes les collections ou une seule, avec l'ordre d'accrochage (site et exposition virtuelle).
const ArtworksAdminPage = () => {
  const dispatch = useDispatch();
  const [params, setParams] = useSearchParams();
  const { items, loaded, loading, error, success, deletingId, publishingId } = useSelector((s) => s.adminArtwork);
  const collections = useSelector((s) => s.collection);

  const collectionId = params.get('collection') ?? '';
  const status = STATUS[params.get('statut')] ? params.get('statut') : 'all';
  const [search, setSearch] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [choosing, setChoosing] = useState(false);
  // « À l'honneur » : une seule œuvre à la fois (le serveur la retire des autres) → liste rechargée après le changement.
  const [honoringId, setHonoringId] = useState(null);
  const [honorError, setHonorError] = useState(null);
  const toggleHonor = async (a) => {
    setHonoringId(a.id);
    setHonorError(null);
    try {
      await setArtworkHonor(a.id, !a.isHonored);
      dispatch(fetchAdminArtworks());
    } catch (e) {
      setHonorError(getErrorMessage(e));
    } finally {
      setHonoringId(null);
    }
  };

  const setParam = (key, value) => setParams((p) => {
    const next = new URLSearchParams(p);
    if (value && value !== 'all') next.set(key, value); else next.delete(key);
    return next;
  }, { replace: true });

  useEffect(() => {
    dispatch(resetAdminArtwork());
    dispatch(fetchAdminArtworks());
    if (!collections.loaded) dispatch(fetchCollections());
  }, [dispatch, collections.loaded]);

  useEffect(() => {
    if (!success) return undefined;
    const t = setTimeout(() => dispatch(resetAdminArtwork()), 5000);
    return () => clearTimeout(t);
  }, [success, dispatch]);

  const wasDeleting = useRef(false);
  useEffect(() => {
    if (wasDeleting.current && deletingId === null) setToDelete(null);
    wasDeleting.current = deletingId !== null;
  }, [deletingId]);

  const sorted = useMemo(() => sortArtworks(items), [items]);
  const inCollection = useMemo(
    () => (collectionId ? sorted.filter((a) => String(a.collectionId) === collectionId) : sorted),
    [sorted, collectionId],
  );
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inCollection.filter((a) =>
      (status === 'all' || (status === 'online') === a.isPublished)
      && (!q || [a.title, a.description, a.technique, a.collectionName].some((v) => v?.toLowerCase().includes(q))));
  }, [inCollection, search, status]);

  // L'ordre ne se change que sur la liste complète d'une collection (sans filtre), pour rester sans ambiguïté.
  const canReorder = Boolean(collectionId) && status === 'all' && !search.trim();
  const move = (i, dir) => {
    const next = moveItem(inCollection, i, dir);
    if (next) dispatch(reorderArtworks(Number(collectionId), next.map((a) => a.id), items));
  };

  const current = collections.items.find((c) => String(c.id) === collectionId);
  const online = inCollection.filter((a) => a.isPublished).length;

  return (
    <section className="apage apage--wide">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">{current ? <>Œuvres <em className="apage__em">· {current.name}</em></> : 'Œuvres'}</h1>
          <p className="apage__sub">
            {current
              ? 'L’ordre ci-dessous est l’ordre d’accrochage : celui de la page de la collection et de l’exposition virtuelle.'
              : 'Toutes les œuvres du site. Une œuvre en brouillon n’est visible que dans l’administration.'}
          </p>
        </div>
        <button type="button" className="abtn abtn--primary" onClick={() => setChoosing(true)}>
          <span className="abtn__plus" aria-hidden="true">+</span> Nouvelle œuvre
        </button>
      </header>

      {success && <div className="alert alert--success" role="status">✅ {success}</div>}
      {error && <div className="alert alert--error" role="alert">❌ {error}</div>}
      {honorError && <div className="alert alert--error" role="alert">❌ {honorError}</div>}

      <div className="toolbar">
        <label className="field field--inline">
          <span className="sr-only">Rechercher</span>
          <input type="search" placeholder="Rechercher une œuvre…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <label className="field field--inline">
          <span className="sr-only">Filtrer par collection</span>
          <select value={collectionId} onChange={(e) => setParam('collection', e.target.value)}>
            <option value="">Toutes les collections</option>
            {collections.items.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
          </select>
        </label>
        <div className="segmented" role="group" aria-label="Filtrer par statut">
          {Object.entries(STATUS).map(([key, label]) => (
            <button key={key} type="button" className={`segmented__btn ${status === key ? 'is-active' : ''}`}
              aria-pressed={status === key} onClick={() => setParam('statut', key)}>{label}</button>
          ))}
        </div>
        <span className="toolbar__count">
          {plural(filtered.length, 'œuvre')}{status === 'all' && inCollection.length > 0 ? ` · ${online} en ligne` : ''}
        </span>
      </div>

      {current && !canReorder && inCollection.length > 1 && (
        <p className="state state--hint">Retirez la recherche et le filtre de statut pour changer l’ordre d’accrochage.</p>
      )}

      {loading && !loaded && <p className="state">Chargement des œuvres…</p>}

      {loaded && inCollection.length === 0 && (
        <div className="empty">
          <p className="empty__title">Aucune œuvre {current ? `dans « ${current.name} »` : 'pour l’instant'}</p>
          <p>Ajoutez une œuvre : son image, son titre et son prix suffisent pour la mettre en ligne.</p>
          <button type="button" className="abtn abtn--primary" onClick={() => setChoosing(true)}>Ajouter une œuvre</button>
        </div>
      )}
      {loaded && inCollection.length > 0 && filtered.length === 0 && <p className="state">Aucune œuvre ne correspond à votre recherche.</p>}

      {filtered.length > 0 && (
        <ul className="agrid">
          {filtered.map((a, i) => (
            <li key={a.id} className={`acard ${a.isPublished ? '' : 'is-draft'}`}>
              <Link to={`/admin/artworks/${a.id}`} className="acard__media" aria-label={`Modifier « ${a.title} »`}>
                {a.imagePath
                  ? <img src={mediaUrl(a.imagePath)} alt="" loading="lazy" className="acard__img" />
                  : <span className="acard__noimg">Pas encore d’image</span>}
                <span className={`tag acard__status ${a.isPublished ? 'tag--online' : 'tag--draft'}`}>{a.isPublished ? 'En ligne' : 'Brouillon'}</span>
                {a.isHonored
                  ? <span className="tag acard__fav acard__honor">★ À l’honneur</span>
                  : a.isFeatured && <span className="tag acard__fav">♥ Coup de cœur</span>}
                {canReorder && <span className="acard__pos" aria-hidden="true">{i + 1}</span>}
              </Link>
              <div className="acard__body">
                {!current && <p className="theme-card__collection">{a.collectionName}</p>}
                <h2 className="acard__title"><Link to={`/admin/artworks/${a.id}`}>{a.title}</Link></h2>
                <p className="acard__meta">{formatPrice(a.price)}{a.imageWidth && a.imageHeight ? ` · ${a.imageWidth} × ${a.imageHeight} px` : ''}</p>
              </div>
              <div className="acard__actions">
                {canReorder && (
                  <span className="order order--row">
                    <button type="button" className="order__btn" onClick={() => move(i, -1)} disabled={i === 0}
                      aria-label={`Avancer « ${a.title} »`} title="Avancer">◀</button>
                    <button type="button" className="order__btn" onClick={() => move(i, 1)} disabled={i === filtered.length - 1}
                      aria-label={`Reculer « ${a.title} »`} title="Reculer">▶</button>
                  </span>
                )}
                <button type="button" className="abtn abtn--ghost abtn--sm"
                  disabled={publishingId === a.id || (!a.isPublished && !a.imagePath)}
                  title={!a.isPublished && !a.imagePath ? 'Ajoutez d’abord une image' : undefined}
                  onClick={() => dispatch(publishArtwork(a, !a.isPublished))}>
                  {publishingId === a.id ? '…' : a.isPublished ? 'Dépublier' : 'Publier'}
                </button>
                <button type="button" className={`abtn abtn--ghost abtn--sm acard__heart ${a.isFeatured ? 'is-on' : ''}`}
                  disabled={publishingId === a.id} aria-pressed={Boolean(a.isFeatured)}
                  aria-label={a.isFeatured ? `Retirer « ${a.title} » des coups de cœur` : `Ajouter « ${a.title} » aux coups de cœur`}
                  title={a.isFeatured ? 'Retirer des coups de cœur' : 'Coup de cœur'}
                  onClick={() => dispatch(featureArtwork(a, !a.isFeatured))}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 7.9 3.5 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.5 0 5.6 3.4 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" /></svg>
                </button>
                <button type="button" className={`abtn abtn--ghost abtn--sm acard__heart acard__star ${a.isHonored ? 'is-on' : ''}`}
                  disabled={honoringId != null || (!a.isPublished && !a.isHonored)} aria-pressed={Boolean(a.isHonored)}
                  aria-label={a.isHonored ? `Retirer « ${a.title} » de l’honneur` : `Mettre « ${a.title} » à l’honneur`}
                  title={!a.isPublished && !a.isHonored ? 'Publiez d’abord l’œuvre' : a.isHonored ? 'Retirer de l’honneur' : 'À l’honneur (en haut de la page Coups de cœur ; une seule œuvre à la fois)'}
                  onClick={() => toggleHonor(a)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z" /></svg>
                </button>
                <Link to={`/admin/artworks/${a.id}`} className="abtn abtn--ghost abtn--sm">Modifier</Link>
                <button type="button" className="abtn abtn--ghost abtn--sm abtn--danger-text" onClick={() => setToDelete(a)}
                  disabled={deletingId === a.id} aria-label={`Supprimer « ${a.title} »`} title="Supprimer">✕</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Supprimer cette œuvre ?"
        confirmLabel="Supprimer définitivement"
        busy={deletingId !== null}
        onCancel={() => setToDelete(null)}
        onConfirm={() => dispatch(deleteArtwork(toDelete.id))}
      >
        <p>L’œuvre <strong>« {toDelete?.title} »</strong> et son image seront supprimées du site et de l’exposition. Cette action est irréversible.</p>
      </ConfirmDialog>

      <NewArtworkChoice open={choosing} collectionId={collectionId} onClose={() => setChoosing(false)} />
    </section>
  );
};

export default ArtworksAdminPage;
