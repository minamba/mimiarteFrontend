import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import ImageEditor from './ImageEditor';
import ConfirmDialog from './ConfirmDialog';
import ArtImage from '../ArtImage';
import { resetMedia, clearMediaStatus, slotId } from '../../lib/actions/mediaActions';
import { DEFAULT_FRAMINGS } from '../../lib/images/framing';

// Un emplacement d'image de l'accueil : miniature + accès à l'éditeur (image, cadrage, aperçu réel).
const ImageSlot = ({
  slot, title, hint, variant,
  currentSrc, currentAlt, currentFraming, isCustom,
  defaultSrc, defaultSrcSet, placeholder,
  maxWidth = 1600, minWidth = 0, measureSelector,
  openFile, onFileOpened,   // fichier à ouvrir tout de suite dans l'éditeur (ex. une œuvre choisie pour la vitrine)
}) => {
  const dispatch = useDispatch();
  const id = slotId(slot);
  const status = useSelector((s) => s.media.status[id]) ?? {};
  const inputRef = useRef(null);

  const [editor, setEditor] = useState(null);   // { file } quand l'éditeur est ouvert
  const [dragOver, setDragOver] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  // Message de réussite effacé après 5 s.
  useEffect(() => {
    if (!status.success) return undefined;
    setConfirmReset(false);
    const t = setTimeout(() => dispatch(clearMediaStatus(id)), 5000);
    return () => clearTimeout(t);
  }, [status.success, dispatch, id]);

  const src = isCustom ? currentSrc : defaultSrc;
  const srcSet = isCustom ? undefined : defaultSrcSet;
  const canReframe = Boolean(src);   // un visuel de remplacement CSS ne se recadre pas

  const open = (file = null) => setEditor({ file, key: Date.now() });
  const close = useCallback(() => setEditor(null), []);

  useEffect(() => {
    if (!openFile) return;
    setEditor({ file: openFile, key: Date.now() });
    onFileOpened?.();
  }, [openFile]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <article className={`slot ${dragOver ? 'is-dragover' : ''}`}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) open(f); }}
    >
      <header className="slot__head">
        <div>
          <h3 className="slot__title">{title}</h3>
          {hint && <p className="slot__hint">{hint}</p>}
        </div>
        <span className={`slot__badge ${isCustom ? 'is-custom' : ''}`}>
          {isCustom ? 'Image personnalisée' : 'Image par défaut'}
        </span>
      </header>

      <button type="button" className={`slot__thumb slot__thumb--${variant}`} onClick={() => (canReframe ? open() : inputRef.current?.click())}
        aria-label={canReframe ? `Recadrer l’image « ${title} »` : `Choisir une image pour « ${title} »`}>
        {src ? (
          <ArtImage image={src} alt="" framing={currentFraming} defaultFraming={DEFAULT_FRAMINGS[variant]} className="slot__thumb-img" />
        ) : (
          <ArtImage placeholder={placeholder} className="slot__thumb-img" />
        )}
        <span className="slot__thumb-hover">{canReframe ? 'Recadrer et prévisualiser' : 'Choisir une image'}</span>
      </button>

      {status.error && <div className="alert alert--error" role="alert">❌ {status.error}</div>}
      {status.success && <div className="alert alert--success" role="status">✅ {status.success}</div>}

      <div className="slot__actions">
        <input ref={inputRef} id={`file-${id}`} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) open(f); }} />
        {isCustom && (
          <button type="button" className="abtn abtn--ghost abtn--danger-text" onClick={() => setConfirmReset(true)} disabled={status.saving}>
            Image par défaut
          </button>
        )}
        {canReframe && (
          <button type="button" className="abtn abtn--ghost" onClick={() => open()}>Recadrer</button>
        )}
        <label htmlFor={`file-${id}`} className="abtn abtn--primary">Changer l’image</label>
      </div>
      <p className="slot__drop">ou glissez-déposez une image ici · JPEG, PNG ou WebP</p>

      {editor && (
        <ImageEditor
          key={editor.key}
          slot={slot}
          variant={variant}
          title={title}
          current={{ src, srcSet, alt: currentAlt, framing: currentFraming }}
          initialFile={editor.file}
          maxWidth={maxWidth}
          minWidth={minWidth}
          measureSelector={measureSelector}
          onClose={close}
        />
      )}

      <ConfirmDialog
        open={confirmReset}
        title="Revenir à l’image par défaut ?"
        confirmLabel="Remettre par défaut"
        busy={Boolean(status.saving)}
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => dispatch(resetMedia(slot))}
      >
        <p>L’image actuelle de « {title} » et son cadrage seront supprimés et remplacés par l’image par défaut du site.</p>
      </ConfirmDialog>
    </article>
  );
};

export default ImageSlot;
