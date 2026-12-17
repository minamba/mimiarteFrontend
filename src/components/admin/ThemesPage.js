import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { fetchThemes, deleteTheme, resetTheme } from '../../lib/actions/themeActions';
import { fetchCollections } from '../../lib/actions/collectionActions';
import ConfirmDialog from './ConfirmDialog';

const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

const ThemesPage = () => {
  const dispatch = useDispatch();
  const { items, loaded, loading, error, success, deletingId } = useSelector((s) => s.theme);
  const collections = useSelector((s) => s.collection.items);

  const [search, setSearch] = useState('');
  const [collectionId, setCollectionId] = useState('');
  const [toDelete, setToDelete] = useState(null);

  useEffect(() => {
    dispatch(fetchThemes());
    dispatch(fetchCollections());
  }, [dispatch]);

  // Message de confirmation affiché 5 s.
  useEffect(() => {
    if (!success) return undefined;
    const t = setTimeout(() => dispatch(resetTheme()), 5000);
    return () => clearTimeout(t);
  }, [success, dispatch]);

  // Ferme la fenêtre dès que la suppression est terminée (succès ou erreur affichée dans la page).
  const wasDeleting = useRef(false);
  useEffect(() => {
    if (wasDeleting.current && deletingId === null) setToDelete(null);
    wasDeleting.current = deletingId !== null;
  }, [deletingId]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (t) =>
        (!collectionId || String(t.collectionId) === collectionId) &&
        (!q || [t.name, t.description, t.technique].some((v) => v?.toLowerCase().includes(q)))
    );
  }, [items, search, collectionId]);

  return (
    <section className="apage">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Thèmes</h1>
          <p className="apage__sub">
            Chaque thème est le brief d’une série de tableaux générés par IA, rattaché à une collection du site.
          </p>
        </div>
        <Link to="/admin/themes/new" className="abtn abtn--primary"><span className="abtn__plus" aria-hidden="true">+</span> Nouveau thème</Link>
      </header>

      {success && <div className="alert alert--success" role="status">✅ {success}</div>}
      {error && <div className="alert alert--error" role="alert">❌ {error}</div>}

      <div className="toolbar">
        <label className="field field--inline">
          <span className="sr-only">Rechercher</span>
          <input
            type="search"
            placeholder="Rechercher un thème…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="field field--inline">
          <span className="sr-only">Filtrer par collection</span>
          <select value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
            <option value="">Toutes les collections</option>
            {collections.map((c) => (
              <option key={c.id} value={String(c.id)}>{c.name}</option>
            ))}
          </select>
        </label>
        <span className="toolbar__count">
          {filtered.length} thème{filtered.length > 1 ? 's' : ''}
        </span>
      </div>

      {loading && !loaded && <p className="state">Chargement des thèmes…</p>}

      {loaded && items.length === 0 && (
        <div className="empty">
          <p className="empty__title">Aucun thème pour l’instant</p>
          <p>Créez votre premier thème pour préparer une série de tableaux.</p>
          <Link to="/admin/themes/new" className="abtn abtn--primary">Créer un thème</Link>
        </div>
      )}

      {loaded && items.length > 0 && filtered.length === 0 && (
        <p className="state">Aucun thème ne correspond à votre recherche.</p>
      )}

      {filtered.length > 0 && (
        <ul className="theme-list">
          {filtered.map((t) => (
            <li key={t.id} className="theme-card">
              <div className="theme-card__main">
                <p className="theme-card__collection">{t.collectionName}</p>
                <h2 className="theme-card__name">
                  <Link to={`/admin/themes/${t.id}`}>{t.name}</Link>
                </h2>
                {t.description && <p className="theme-card__desc">{t.description}</p>}
                <ul className="theme-card__meta">
                  <li>{t.artworkCount ?? 12} tableaux / série</li>
                  {t.technique && <li>{t.technique}</li>}
                  {t.directives && <li className="has-directives">Directives</li>}
                  <li>Modifié le {formatDate(t.updatedAt ?? t.createdAt)}</li>
                </ul>
              </div>
              <div className="theme-card__actions">
                <Link to={`/admin/themes/${t.id}`} className="abtn abtn--ghost">Modifier</Link>
                <button
                  type="button"
                  className="abtn abtn--ghost abtn--danger-text"
                  onClick={() => setToDelete(t)}
                  disabled={deletingId === t.id}
                >
                  Supprimer
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Supprimer ce thème ?"
        confirmLabel="Supprimer définitivement"
        busy={deletingId !== null}
        onCancel={() => setToDelete(null)}
        onConfirm={() => dispatch(deleteTheme(toDelete.id))}
      >
        <p>
          Le thème <strong>« {toDelete?.name} »</strong> sera supprimé. Cette action est irréversible.
        </p>
      </ConfirmDialog>
    </section>
  );
};

export default ThemesPage;
