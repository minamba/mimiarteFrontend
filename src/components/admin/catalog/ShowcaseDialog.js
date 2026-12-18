import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import ImageSlot from '../ImageSlot';
import ArtImage from '../../ArtImage';
import { mediaUrl } from '../../../lib/images/media';
import { placeholderFor } from '../../../lib/content/homeData';

// « VITRINE » (demande de l'utilisateur, 2026-12-18) : la collection mise en avant dans la grande section de l'accueil.
// L'image de gauche est celle de la bannière (Page d'accueil) : on la change, la recadre ou la remet par défaut ici ;
// un clic sur une œuvre de la collection l'ouvre directement dans l'outil de recadrage, puis elle devient la bannière.
// Grande fenêtre : l'outil de recadrage (z-index 300) s'ouvre par-dessus.
const ShowcaseDialog = ({ collection, artworks, busy, error, onClose, onSave, onRemove }) => {
  const featured = useSelector((s) => s.media.homeImages.featured);
  const [file, setFile] = useState(null);
  const [loadingId, setLoadingId] = useState(null);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    if (!collection) return undefined;
    const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.editor')) onClose(); };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow; };
  }, [collection, onClose]);

  if (!collection) return null;
  const works = (artworks ?? []).filter((a) => a.collectionId === collection.id && a.isPublished && a.imagePath);

  // L'image de l'œuvre, chargée puis ouverte dans l'outil de recadrage de la bannière.
  const pickArtwork = async (a) => {
    setLoadingId(a.id);
    setLoadError(null);
    try {
      const response = await fetch(mediaUrl(a.imagePath), { mode: 'cors' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      setFile(new File([blob], `${a.slug || 'oeuvre'}.${ext}`, { type: blob.type || 'image/jpeg' }));
    } catch (e) {
      setLoadError(`Image de « ${a.title} » impossible à charger (${e.message}).`);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="vitrine" role="dialog" aria-modal="true" aria-labelledby="showcase-title">
      <div className="vitrine__box">
        <header className="vitrine__head">
          <div>
            <p className="vitrine__kicker">Vitrine de l’accueil</p>
            <h2 id="showcase-title" className="vitrine__title">{collection.name}</h2>
          </div>
          <button type="button" className="vitrine__close" aria-label="Fermer" onClick={onClose}>×</button>
        </header>

        <div className="vitrine__body">
          {error && <div className="alert alert--error" role="alert">{error}</div>}
          <section>
            <h3 className="vitrine__sub">Image de la bannière</h3>
            <p className="muted">Elle occupe la partie gauche de la section « Collection à la une ». Recadrez-la ou changez-la ici.</p>
            <div className="slots slots--one">
              <ImageSlot
                slot={{ type: 'home', key: 'featured' }}
                title={`Image de la bannière ${collection.name}`}
                hint="Format paysage, 1800 px de large. L’image occupe la partie gauche de la bannière."
                variant="featured"
                isCustom={Boolean(featured?.imagePath)}
                currentSrc={mediaUrl(featured?.imagePath)}
                currentAlt={featured?.altText}
                currentFraming={featured?.framing}
                placeholder={collection.slug}
                maxWidth={1800}
                minWidth={1100}
                openFile={file}
                onFileOpened={() => setFile(null)}
              />
            </div>
          </section>

          <section>
            <h3 className="vitrine__sub">Prendre une œuvre de la collection</h3>
            <p className="muted">Cliquez sur une œuvre : elle s’ouvre dans l’outil de recadrage, puis devient l’image de la bannière.</p>
            {loadError && <p className="alert alert--error">{loadError}</p>}
            {works.length === 0 ? <p className="muted">Aucune œuvre publiée avec une image dans cette collection.</p> : (
              <ul className="vitrine__works">
                {works.map((a) => (
                  <li key={a.id}>
                    <button type="button" className="vitrine__work" onClick={() => pickArtwork(a)} disabled={loadingId !== null}>
                      {/* Cadre positionné : l'image cadrée (position absolue) reste dans la vignette. */}
                      <span className="vitrine__work-thumb">
                        <ArtImage image={mediaUrl(a.imagePath)} placeholder={placeholderFor(collection.slug)} framing={a.imageFraming} />
                      </span>
                      <span>{loadingId === a.id ? 'Chargement…' : a.title}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <footer className="vitrine__foot">
          {collection.isShowcase ? (
            <>
              <span className="tag tag--online">★ En vitrine sur l’accueil</span>
              <button type="button" className="abtn abtn--ghost abtn--danger-text" onClick={onRemove} disabled={busy}>Retirer de la vitrine</button>
              <button type="button" className="abtn abtn--primary" onClick={onClose}>Terminé</button>
            </>
          ) : (
            <>
              <button type="button" className="abtn abtn--ghost" onClick={onClose}>Annuler</button>
              <button type="button" className="abtn abtn--primary" onClick={onSave} disabled={busy}>{busy ? 'Enregistrement…' : 'Mettre en vitrine'}</button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
};

export default ShowcaseDialog;
