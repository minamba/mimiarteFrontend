import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import ArtImage from '../../ArtImage';
import ConfirmDialog from '../ConfirmDialog';
import { fetchCollections, deleteCollection, reorderCollections, resetCollection } from '../../../lib/actions/collectionActions';
import { fetchAdminArtworks } from '../../../lib/actions/adminArtworkActions';
import { placeholderFor, HOME_COLLECTION_COUNT } from '../../../lib/content/homeData';
import { mediaUrl } from '../../../lib/images/media';
import { moveItem, plural } from './format';
import { setCollectionShowcase, setCollectionPublished } from '../../../lib/api/collectionApi';
import ShowcaseDialog from './ShowcaseDialog';
import { getErrorMessage } from '../../../lib/api/errors';

// Collections : ordre d'affichage sur le site, couverture, œuvres en ligne et brouillons.
const CollectionsAdminPage = () => {
  const dispatch = useDispatch();
  const { items, loaded, loading, error, success, deletingId } = useSelector((s) => s.collection);
  const artworks = useSelector((s) => s.adminArtwork.items);
  const [toDelete, setToDelete] = useState(null);
  const [showcaseBusy, setShowcaseBusy] = useState(null);
  const [showcaseError, setShowcaseError] = useState(null);
  const [showcaseFor, setShowcaseFor] = useState(null);   // collection dont on choisit la peinture de vitrine
  // « Vitrine » : une seule collection mise en avant dans la grande section de l'accueil, avec la peinture choisie.
  const saveShowcase = async (c, on) => {
    setShowcaseBusy(c.id);
    setShowcaseError(null);
    try {
      await setCollectionShowcase(c.id, on);
      dispatch(fetchCollections());
      if (on) setShowcaseFor({ ...c, isShowcase: true }); else setShowcaseFor(null);
    } catch (e) {
      setShowcaseError(getErrorMessage(e));
    } finally {
      setShowcaseBusy(null);
    }
  };

  // Publier / dépublier (comme une œuvre) : dépubliée, la collection et ses œuvres disparaissent du site public.
  const [publishBusy, setPublishBusy] = useState(null);
  const togglePublished = async (c) => {
    setPublishBusy(c.id);
    setShowcaseError(null);
    try {
      await setCollectionPublished(c.id, c.isPublished === false);
      dispatch(fetchCollections());
    } catch (e) {
      setShowcaseError(getErrorMessage(e));
    } finally {
      setPublishBusy(null);
    }
  };

  useEffect(() => {
    dispatch(resetCollection());
    dispatch(fetchCollections());
    dispatch(fetchAdminArtworks());
  }, [dispatch]);

  useEffect(() => {
    if (!success) return undefined;
    const t = setTimeout(() => dispatch(resetCollection()), 5000);
    return () => clearTimeout(t);
  }, [success, dispatch]);

  const wasDeleting = useRef(false);
  useEffect(() => {
    if (wasDeleting.current && deletingId === null) setToDelete(null);
    wasDeleting.current = deletingId !== null;
  }, [deletingId]);

  // Œuvres en ligne / brouillons par collection.
  const counts = useMemo(() => {
    const map = {};
    artworks.forEach((a) => {
      const c = (map[a.collectionId] ??= { online: 0, drafts: 0 });
      if (a.isPublished) c.online += 1; else c.drafts += 1;
    });
    return map;
  }, [artworks]);

  const move = (i, dir) => {
    const next = moveItem(items, i, dir);
    if (next) dispatch(reorderCollections(next.map((c) => c.id), items));
  };

  const toDeleteCount = toDelete ? (counts[toDelete.id]?.online ?? 0) + (counts[toDelete.id]?.drafts ?? 0) : 0;

  return (
    <section className="apage">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Collections</h1>
          <p className="apage__sub">
            L’ordre ci-dessous est celui du site : les {HOME_COLLECTION_COUNT} premières apparaissent sur l’accueil.
            Chaque collection a sa page et son exposition virtuelle.
          </p>
        </div>
        <Link to="/admin/collections/new" className="abtn abtn--primary"><span className="abtn__plus" aria-hidden="true">+</span> Nouvelle collection</Link>
      </header>

      {success && <div className="alert alert--success" role="status">✅ {success}</div>}
      {error && <div className="alert alert--error" role="alert">❌ {error}</div>}

      {loading && !loaded && <p className="state">Chargement des collections…</p>}

      {showcaseError && <div className="alert alert--error" role="alert">{showcaseError}</div>}
      {loaded && items.length === 0 && (
        <div className="empty">
          <p className="empty__title">Aucune collection pour l’instant</p>
          <p>Créez une première collection pour y ranger vos œuvres.</p>
          <Link to="/admin/collections/new" className="abtn abtn--primary">Créer une collection</Link>
        </div>
      )}

      {items.length > 0 && (
        <ol className="clist">
          {items.map((c, i) => {
            const n = counts[c.id] ?? { online: 0, drafts: 0 };
            return (
              <li key={c.id} className="clist__item">
                <div className="order" aria-label={`Position ${i + 1}`}>
                  <button type="button" className="order__btn" onClick={() => move(i, -1)} disabled={i === 0}
                    aria-label={`Monter « ${c.name} »`} title="Monter">▲</button>
                  <span className="order__pos">{i + 1}</span>
                  <button type="button" className="order__btn" onClick={() => move(i, 1)} disabled={i === items.length - 1}
                    aria-label={`Descendre « ${c.name} »`} title="Descendre">▼</button>
                </div>

                <Link to={`/admin/collections/${c.id}`} className="clist__cover" tabIndex={-1} aria-hidden="true">
                  <ArtImage image={mediaUrl(c.coverImagePath)} placeholder={placeholderFor(c.slug)} framing={c.coverFraming} className="clist__cover-img" />
                </Link>

                <div className="clist__main">
                  <h2 className="clist__name">
                    <Link to={`/admin/collections/${c.id}`}>{c.name}</Link>
                    {i < HOME_COLLECTION_COUNT && <span className="tag tag--gold">Accueil</span>}
                    {c.isPublished === false && <span className="tag tag--draft" title="Invisible sur le site, ainsi que ses œuvres">Hors ligne</span>}
                    {c.isShowcase && <span className="tag tag--online" title="Mise en avant dans la grande section de l’accueil">★ Vitrine</span>}
                  </h2>
                  {c.description && <p className="clist__desc">{c.description}</p>}
                  <ul className="theme-card__meta">
                    <li>{plural(n.online, 'œuvre en ligne', 'œuvres en ligne')}</li>
                    {n.drafts > 0 && <li className="is-draft">{plural(n.drafts, 'brouillon')}</li>}
                    {c.themeCount > 0 && <li>{plural(c.themeCount, 'thème')}</li>}
                    {!c.coverImagePath && <li className="is-warn">Sans couverture</li>}
                  </ul>
                </div>

                <div className="clist__actions">
                  <button type="button" className={`abtn abtn--sm ${c.isPublished === false ? 'abtn--primary' : 'abtn--ghost'}`}
                    disabled={publishBusy === c.id} onClick={() => togglePublished(c)}
                    title={c.isPublished === false ? 'Remettre la collection et ses œuvres en ligne' : 'Retirer la collection et ses œuvres du site (rien n’est supprimé)'}>
                    {publishBusy === c.id ? '…' : c.isPublished === false ? 'Publier' : 'Dépublier'}
                  </button>
                  <button type="button" className={`abtn abtn--sm ${c.isShowcase ? 'abtn--primary' : 'abtn--ghost'}`} aria-pressed={Boolean(c.isShowcase)}
                    disabled={showcaseBusy === c.id} onClick={() => (c.isShowcase ? setShowcaseFor(c) : saveShowcase(c, true))}
                    title={c.isShowcase ? 'Changer l’image de la vitrine, ou la retirer' : 'Mettre cette collection en vitrine sur l’accueil (une seule à la fois), puis choisir son image'}>
                    {c.isShowcase ? '★ En vitrine' : 'Vitrine'}
                  </button>
                  <Link to={`/admin/artworks?collection=${c.id}`} className="abtn abtn--ghost abtn--sm">Œuvres</Link>
                  <Link to={`/admin/collections/${c.id}`} className="abtn abtn--ghost abtn--sm">Modifier</Link>
                  <a href={`/collections/${c.slug}`} target="_blank" rel="noreferrer" className="abtn abtn--ghost abtn--sm" title="Voir la page sur le site">Voir ↗</a>
                  <button type="button" className="abtn abtn--ghost abtn--sm abtn--danger-text" onClick={() => setToDelete(c)} disabled={deletingId === c.id}>
                    Supprimer
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <ShowcaseDialog
        collection={showcaseFor}
        artworks={artworks}
        busy={showcaseBusy !== null}
        error={showcaseError}
        onClose={() => setShowcaseFor(null)}
        onSave={() => saveShowcase(showcaseFor, true)}
        onRemove={() => saveShowcase(showcaseFor, false)}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Supprimer cette collection ?"
        confirmLabel="Supprimer définitivement"
        busy={deletingId !== null}
        onCancel={() => setToDelete(null)}
        onConfirm={() => dispatch(deleteCollection(toDelete.id))}
      >
        {toDeleteCount > 0 ? (
          <p>
            La collection <strong>« {toDelete?.name} »</strong> contient encore {plural(toDeleteCount, 'œuvre')} :
            déplacez-les ou supprimez-les d’abord, la suppression sera sinon refusée.
          </p>
        ) : (
          <p>La collection <strong>« {toDelete?.name} »</strong>, sa page et son exposition virtuelle seront supprimées. Cette action est irréversible.</p>
        )}
      </ConfirmDialog>
    </section>
  );
};

export default CollectionsAdminPage;
