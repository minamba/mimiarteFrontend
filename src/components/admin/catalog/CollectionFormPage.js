import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import TranslationsPanel from './TranslationsPanel';
import ImageSlot from '../ImageSlot';
import { fetchCollections, saveCollection, resetCollection } from '../../../lib/actions/collectionActions';
import { placeholderFor } from '../../../lib/content/homeData';
import { mediaUrl } from '../../../lib/images/media';

const emptyForm = { name: '', description: '' };

// Création / modification d'une collection, et sa couverture (en modification).
const CollectionFormPage = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { items, loaded, loading, saving, saveError, success } = useSelector((s) => s.collection);
  const collection = isEdit ? items.find((c) => String(c.id) === id) : null;

  const [form, setForm] = useState(emptyForm);
  const [submitted, setSubmitted] = useState(false);
  const filledFor = useRef(null);
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  useEffect(() => {
    dispatch(resetCollection());
    if (!loaded) dispatch(fetchCollections());
  }, [dispatch, loaded]);

  useEffect(() => {
    if (collection && filledFor.current !== collection.id) {
      filledFor.current = collection.id;
      setForm({ name: collection.name ?? '', description: collection.description ?? '' });
    }
  }, [collection]);

  // Après création : on reste sur la collection pour ajouter sa couverture ; après modification : retour à la liste.
  useEffect(() => {
    if (!submitted || !success) return;
    setSubmitted(false);
    if (isEdit) navigate('/admin/collections');
    else {
      const created = items[items.length - 1];
      navigate(created ? `/admin/collections/${created.id}` : '/admin/collections', { replace: true });
    }
  }, [submitted, success, isEdit, items, navigate]);

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    dispatch(saveCollection({
      id: isEdit ? Number(id) : 0,
      name: form.name.trim(),
      description: form.description.trim() || null,
      sortOrder: collection?.sortOrder ?? null,   // création : le serveur la place en tête
    }));
  };

  if (isEdit && loaded && !collection) {
    return (
      <section className="apage">
        <p className="state">Cette collection n’existe pas ou a été supprimée.</p>
        <Link to="/admin/collections" className="abtn abtn--ghost">← Retour aux collections</Link>
      </section>
    );
  }
  if (isEdit && !collection && loading) return <p className="state apage">Chargement…</p>;

  return (
    <section className="apage">
      <Link to="/admin/collections" className="apage__back">← Collections</Link>
      <header className="apage__head">
        <div>
          <h1 className="apage__title">{isEdit ? `Modifier « ${collection?.name ?? ''} »` : 'Nouvelle collection'}</h1>
          {isEdit && collection?.slug && (
            <p className="apage__sub">Adresse de la page : <a href={`/collections/${collection.slug}`} target="_blank" rel="noreferrer">/collections/{collection.slug} ↗</a></p>
          )}
        </div>
        {isEdit && <Link to={`/admin/artworks?collection=${id}`} className="abtn abtn--ghost">Voir ses œuvres</Link>}
      </header>

      {success && !submitted && <div className="alert alert--success" role="status">✅ {success}</div>}
      {saveError && <div className="alert alert--error" role="alert">❌ {saveError}</div>}

      <form className="tform" onSubmit={onSubmit}>
        <fieldset className="tform__card">
          <legend>Présentation</legend>
          <label className="field">
            <span>Nom de la collection *</span>
            <input value={form.name} onChange={set('name')} required maxLength={120} placeholder="ex. Horizons" />
            {isEdit && <small>Changer le nom change aussi l’adresse de la page.</small>}
          </label>
          <label className="field">
            <span>Description</span>
            <textarea rows={5} value={form.description} onChange={set('description')} maxLength={1000}
              placeholder="L’univers de la collection, affiché en tête de sa page." />
            <small>{form.description.length} / 1000 caractères</small>
          </label>
        </fieldset>

        {isEdit && <TranslationsPanel kind="collection" id={Number(id)} refreshKey={`${collection?.name}|${collection?.description}`} />}

        <div className="tform__actions">
          <Link to="/admin/collections" className="abtn abtn--ghost">Annuler</Link>
          <button type="submit" className="abtn abtn--primary" disabled={saving}>
            {saving ? 'Enregistrement…' : isEdit ? 'Enregistrer les modifications' : 'Créer la collection'}
          </button>
        </div>
      </form>

      {isEdit && collection && (
        <>
          <h2 className="asection">Couverture</h2>
          <p className="asection__sub">Affichée sur l’accueil, dans les expositions et en tête de la page de la collection. Format paysage conseillé (4:3), 1200 px de large.</p>
          <div className="slots slots--one">
            <ImageSlot
              slot={{ type: 'collection', id: collection.id }}
              title={collection.name}
              variant="card"
              isCustom={Boolean(collection.coverImagePath)}
              currentSrc={mediaUrl(collection.coverImagePath)}
              currentAlt={collection.coverAlt}
              currentFraming={collection.coverFraming}
              placeholder={placeholderFor(collection.slug)}
              maxWidth={1200}
              minWidth={700}
            />
          </div>
        </>
      )}
      {!isEdit && <p className="asection__sub tform__note">Vous pourrez ajouter la couverture juste après la création.</p>}
    </section>
  );
};

export default CollectionFormPage;
