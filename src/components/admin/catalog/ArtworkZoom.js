import { useState } from 'react';
import ZoomViewer from '../../ZoomViewer';
import { getArtworkPrintFileLink } from '../../../lib/api/artworkApi';
import { getErrorMessage } from '../../../lib/api/errors';

// Loupe de la fiche œuvre (admin) : contrôler la qualité de l'image du site et, s'il existe,
// du fichier d'impression HD (celui qui part chez l'imprimeur), jusqu'au pixel réel.
// artwork : œuvre enregistrée (null quand une nouvelle image non enregistrée est affichée : son fichier HD ne correspond pas).
const ArtworkZoom = ({ src, title, artwork, onClose }) => {
  const [mode, setMode] = useState('site');   // site | hd
  const [hdUrl, setHdUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const hasHd = Boolean(artwork?.hasPrintFile);

  const showHd = async () => {
    setError(null);
    if (hdUrl) { setMode('hd'); return; }
    setLoading(true);
    try {
      const { data } = await getArtworkPrintFileLink(artwork.id);   // lien temporaire signé
      setHdUrl(data.url);
      setMode('hd');
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const hd = mode === 'hd' && hdUrl;
  return (
    <ZoomViewer src={hd ? hdUrl : src} alt={title} title={title} onClose={onClose} maxZoom={hd ? 24 : 6} showPixels
      actions={hasHd && (
        <div className="zoomv__switch" role="group" aria-label="Fichier affiché">
          <button type="button" aria-pressed={!hd} onClick={() => setMode('site')}>Image du site</button>
          <button type="button" aria-pressed={Boolean(hd)} onClick={showHd} disabled={loading}>
            {loading ? 'Ouverture…' : 'Fichier d’impression HD'}
          </button>
          {error && <span className="zoomv__error" role="alert">{error}</span>}
        </div>
      )} />
  );
};

export default ArtworkZoom;
