import { useEffect, useRef, useState } from 'react';
import PriceAdvisor from './PriceAdvisor';
import PrintFileCard from './PrintFileCard';
import SignedFilesCard from './SignedFilesCard';
import RegenerateImage from './RegenerateImage';
import ArtworkZoom from './ArtworkZoom';
import { getArtworkGeneration } from '../../../lib/api/aiApi';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import TranslationsPanel from './TranslationsPanel';
import { fetchCollections } from '../../../lib/actions/collectionActions';
import { fetchAdminArtworks, saveArtwork, resetAdminArtwork } from '../../../lib/actions/adminArtworkActions';
import { prepareImage, formatBytes } from '../../../lib/images/prepareImage';
import { mediaUrl } from '../../../lib/images/media';

import { DEFAULT_TECHNIQUE } from '../../../lib/content/printOptions';
import { renamed } from '../../../lib/i18n/renamed';
const emptyForm = { title: '', collectionId: '', description: '', technique: '', price: '', imageAlt: '', isPublished: false, isFeatured: false };

// Création / modification d'une œuvre : informations, image (proportions réelles du tableau) et mise en ligne.
const ArtworkFormPage = () => {
  const { id } = useParams();
  // Œuvre créée par l'IA : lien vers sa génération (consigne d'origine, régénération).
  const [aiOrigin, setAiOrigin] = useState(null);
  useEffect(() => {
    if (!id) { setAiOrigin(null); return undefined; }
    let alive = true;
    getArtworkGeneration(id).then(({ data }) => alive && setAiOrigin(data)).catch(() => alive && setAiOrigin(null));
    return () => { alive = false; };
  }, [id]);
  const isEdit = Boolean(id);
  const [params] = useSearchParams();
  const location = useLocation();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { items, loaded, loading, saving, saveError, success, lastSavedId } = useSelector((s) => s.adminArtwork);
  const collections = useSelector((s) => s.collection);
  const artwork = isEdit ? items.find((a) => String(a.id) === id) : null;

  const [form, setForm] = useState(() => ({ ...emptyForm, collectionId: params.get('collection') ?? '' }));
  const [image, setImage] = useState(null);         // nouvelle image préparée (non enregistrée)
  const [preparing, setPreparing] = useState(false);
  const [imageError, setImageError] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [zoom, setZoom] = useState(false);          // loupe sur l'image (contrôle de la qualité)
  const [submitted, setSubmitted] = useState(false);
  const filledFor = useRef(null);
  const fileRef = useRef(null);
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  useEffect(() => {
    if (!location.state?.keepMessage) dispatch(resetAdminArtwork());
    if (!collections.loaded) dispatch(fetchCollections());
    if (isEdit && !loaded) dispatch(fetchAdminArtworks());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, isEdit]);

  useEffect(() => {
    if (artwork && filledFor.current !== artwork.id) {
      filledFor.current = artwork.id;
      setForm({
        title: artwork.title ?? '',
        collectionId: String(artwork.collectionId ?? ''),
        description: artwork.description ?? '',
        technique: renamed(artwork.technique) === DEFAULT_TECHNIQUE || artwork.technique === 'Impression Fine Art sur papier coton' ? '' : artwork.technique ?? '',
        price: artwork.price ?? '',
        imageAlt: artwork.imageAlt ?? '',
        isPublished: Boolean(artwork.isPublished),
        isFeatured: Boolean(artwork.isFeatured),
      });
    }
  }, [artwork]);

  useEffect(() => () => image && URL.revokeObjectURL(image.previewUrl), [image]);

  // Fin de l'enregistrement.
  useEffect(() => {
    if (!submitted || saving) return;
    setSubmitted(false);
    if (success) {
      setImage(null);
      navigate(`/admin/artworks?collection=${form.collectionId}`);
    } else if (saveError && !isEdit && lastSavedId) {
      // Créée mais pas entièrement enregistrée (ex. image refusée) : on bascule sur sa fiche pour finir.
      navigate(`/admin/artworks/${lastSavedId}`, { replace: true, state: { keepMessage: true } });
    }
  }, [submitted, saving, success, saveError, isEdit, lastSavedId, form.collectionId, navigate]);

  const choose = async (file) => {
    if (!file) return;
    setImageError(null);
    setPreparing(true);
    try {
      const prepared = await prepareImage(file, { maxWidth: 2000, maxSide: 2400, minWidth: 1200, quality: 0.86 });
      setImage((old) => { if (old) URL.revokeObjectURL(old.previewUrl); return prepared; });
      if (!form.title.trim()) {
        const name = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
        if (name) setForm((f) => ({ ...f, title: name.charAt(0).toUpperCase() + name.slice(1) }));
      }
    } catch (e) {
      setImageError(e.message);
    } finally {
      setPreparing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const hasImage = Boolean(image || artwork?.imagePath);

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    const price = form.price === '' ? null : Number(String(form.price).replace(',', '.'));
    dispatch(saveArtwork({
      id: isEdit ? Number(id) : 0,
      collectionId: Number(form.collectionId),
      title: form.title.trim(),
      description: form.description.trim() || null,
      technique: form.technique.trim() || null,
      price: Number.isFinite(price) ? price : null,
      sortOrder: artwork?.sortOrder ?? null,
      isPublished: form.isPublished && hasImage,
      isFeatured: form.isFeatured,
      imageAlt: form.imageAlt.trim() || null,
    }, image && { blob: image.blob, width: image.width, height: image.height }, Boolean(artwork?.imagePath)));
  };

  if (isEdit && loaded && !artwork) {
    return (
      <section className="apage">
        <p className="state">Cette œuvre n’existe pas ou a été supprimée.</p>
        <Link to="/admin/artworks" className="abtn abtn--ghost">← Retour aux œuvres</Link>
      </section>
    );
  }
  if (isEdit && !artwork && loading) return <p className="state apage">Chargement…</p>;

  const backTo = `/admin/artworks${form.collectionId ? `?collection=${form.collectionId}` : ''}`;
  const src = image?.previewUrl ?? mediaUrl(artwork?.imagePath);
  const ratio = image ? image.width / image.height
    : artwork?.imageWidth && artwork?.imageHeight ? artwork.imageWidth / artwork.imageHeight : null;
  const collection = collections.items.find((c) => String(c.id) === form.collectionId);
  // Fichier qui sera imprimé : le fichier HD s'il existe, sinon l'image du site (nouvelle ou actuelle).
  const printPixels = artwork?.hasPrintFile && !image
    ? { width: artwork.printWidth, height: artwork.printHeight, hd: true }
    : image ? { width: image.width, height: image.height, hd: false }
      : artwork?.imageWidth ? { width: artwork.imageWidth, height: artwork.imageHeight, hd: false } : null;

  return (
    <section className="apage apage--wide">
      <Link to={backTo} className="apage__back">← Œuvres{collection ? ` · ${collection.name}` : ''}</Link>
      <header className="apage__head">
        <div>
          <h1 className="apage__title">{isEdit ? `Modifier « ${artwork?.title ?? ''} »` : 'Nouvelle œuvre'}</h1>
          {aiOrigin && (
            <p className="apage__sub aiorigin">
              Créée par l’IA · <Link to={`/admin/artworks/ai/${aiOrigin.jobId}`}>voir la génération, votre consigne et la régénérer →</Link>
            </p>
          )}
          {isEdit && artwork?.isPublished && collection && (
            <p className="apage__sub">En ligne sur <a href={`/collections/${collection.slug}`} target="_blank" rel="noreferrer">la page de la collection ↗</a> et dans son <a href={`/expositions/${collection.slug}`} target="_blank" rel="noreferrer">exposition ↗</a></p>
          )}
        </div>
      </header>

      {saveError && <div className="alert alert--error" role="alert">❌ {saveError}</div>}

      <form className="tform artform" onSubmit={onSubmit}>
        {/* --- Image */}
        <fieldset className="tform__card artform__image">
          <legend>Image de l’œuvre</legend>
          <div
            className={`dropzone ${dragOver ? 'is-dragover' : ''} ${src ? 'has-image' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); choose(e.dataTransfer.files?.[0]); }}
          >
            {src ? (
              <button type="button" className="dropzone__art dropzone__zoom" style={ratio ? { aspectRatio: ratio } : undefined}
                onClick={() => setZoom(true)} aria-label="Agrandir l’image pour vérifier sa qualité" title="Cliquer pour agrandir et zoomer">
                <img src={src} alt="" />
                <span className="dropzone__zoomhint" aria-hidden="true">Cliquer pour zoomer</span>
              </button>
            ) : (
              <span className="dropzone__empty">
                <strong>Glissez l’image ici</strong>
                <span>ou choisissez un fichier · JPEG, PNG ou WebP</span>
              </span>
            )}
          </div>
          <input ref={fileRef} id="artwork-file" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
            onChange={(e) => choose(e.target.files?.[0])} />
          <div className="artform__file">
            <label htmlFor="artwork-file" className={`abtn abtn--ghost ${preparing ? 'is-busy' : ''}`}>
              {preparing ? 'Préparation…' : src ? 'Remplacer l’image' : 'Choisir une image'}
            </label>
            {image && <button type="button" className="abtn abtn--ghost" onClick={() => setImage(null)}>Annuler le changement</button>}
            {isEdit && artwork?.imageWidth && !image && (
              <RegenerateImage artwork={artwork}
                dirty={form.title !== (artwork.title ?? '') || form.description !== (artwork.description ?? '') || form.imageAlt !== (artwork.imageAlt ?? '')} />
            )}
          </div>
          {image && (
            <p className="slot__info">
              Nouvelle image : {image.width} × {image.height} px · {formatBytes(image.blob.size)} (au lieu de {formatBytes(image.originalBytes)})
              {image.lowResolution && <strong className="slot__warn"> · Résolution faible : l’œuvre risque d’être floue en grand.</strong>}
            </p>
          )}
          {!image && artwork?.imageWidth && <p className="slot__info">Image actuelle : {artwork.imageWidth} × {artwork.imageHeight} px</p>}
          <p className="field__hint">L’œuvre est toujours montrée en entier, à ses proportions réelles : rien n’est recadré.</p>
          {imageError && <div className="alert alert--error" role="alert">❌ {imageError}</div>}
          <label className="field">
            <span>Description de l’image (accessibilité et référencement)</span>
            <input value={form.imageAlt} onChange={set('imageAlt')} maxLength={300}
              placeholder="ex. Coucher de soleil doré sur une mer calme, peinture à l’huile" />
          </label>
          <PrintFileCard artwork={artwork} />
          <SignedFilesCard artwork={artwork} />
        </fieldset>

        {/* --- Informations */}
        <div className="artform__side">
          <fieldset className="tform__card">
            <legend>Informations</legend>
            <label className="field">
              <span>Titre *</span>
              <input value={form.title} onChange={set('title')} required maxLength={150} placeholder="ex. Lumière du soir" />
            </label>
            <label className="field">
              <span>Collection *</span>
              <select value={form.collectionId} onChange={set('collectionId')} required>
                <option value="" disabled>Choisir une collection</option>
                {collections.items.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Description</span>
              <textarea rows={5} value={form.description} onChange={set('description')} maxLength={2000}
                placeholder="L’histoire de l’œuvre. La première phrase sert de cartel dans l’exposition virtuelle." />
              <small>{form.description.length} / 2000 caractères</small>
            </label>
            <div className="field-row">
              <label className="field">
                <span>Prix de départ (€, payé par le client)</span>
                <input type="number" min="0" max="100000" step="0.01" inputMode="decimal" value={form.price} onChange={set('price')} placeholder="ex. 149" />
              </label>
              <label className="field">
                <span>Technique</span>
                <input value={form.technique} onChange={set('technique')} maxLength={200} placeholder={DEFAULT_TECHNIQUE} />
              </label>
            </div>
            <PriceAdvisor ratio={ratio} price={form.price} pixels={printPixels} onPick={(value) => setForm((f) => ({ ...f, price: value }))} />
          </fieldset>

          <fieldset className="tform__card">
            <legend>Publication</legend>
            <label className={`switch ${hasImage ? '' : 'is-disabled'}`}>
              <input type="checkbox" role="switch" checked={form.isPublished && hasImage} onChange={set('isPublished')} disabled={!hasImage} />
              <span className="switch__track" aria-hidden="true" />
              <span className="switch__text">
                <strong>{form.isPublished && hasImage ? 'En ligne sur le site' : 'Brouillon'}</strong>
                <small>{hasImage
                  ? 'Visible sur la page de la collection et dans l’exposition virtuelle.'
                  : 'Ajoutez l’image de l’œuvre pour pouvoir la mettre en ligne.'}</small>
              </span>
            </label>
            <label className="switch">
              <input type="checkbox" role="switch" checked={form.isFeatured} onChange={set('isFeatured')} />
              <span className="switch__track" aria-hidden="true" />
              <span className="switch__text">
                <strong>Coup de cœur</strong>
                <small>Affichée sur la page « Best-sellers » (sous le titre « Nos coups de cœur ») tant que les ventes ne suffisent pas à établir un classement.</small>
              </span>
            </label>
          </fieldset>

          {isEdit && <TranslationsPanel kind="artwork" id={Number(id)} refreshKey={`${artwork?.isPublished}|${artwork?.title}|${artwork?.description}`} />}

          <div className="tform__actions">
            <Link to={backTo} className="abtn abtn--ghost">Annuler</Link>
            <button type="submit" className="abtn abtn--primary" disabled={saving || preparing}>
              {saving ? 'Enregistrement…' : isEdit ? 'Enregistrer' : 'Créer l’œuvre'}
            </button>
          </div>
        </div>
      </form>
      {zoom && src && (
        <ArtworkZoom src={src} title={form.title || artwork?.title || 'Image de l’œuvre'}
          artwork={image ? null : artwork} onClose={() => setZoom(false)} />
      )}
    </section>
  );
};

export default ArtworkFormPage;
