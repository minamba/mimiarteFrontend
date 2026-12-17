import { useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { deleteArtworkPrintFile, getArtworkPrintFileLink, uploadArtworkPrintFile } from '../../../lib/api/artworkApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { invalidateOffers } from '../../../lib/hooks/useArtworkOffer';
import { replaceArtwork } from '../../../lib/actions/adminArtworkActions';
import { createAiPrintFile } from '../../../lib/api/aiApi';

// Résolution minimale d'impression (même valeur que Pricing:MinPpi côté serveur).
export const MIN_PPI = 100;
const MAX_BYTES = 100 * 1024 * 1024;

const mb = (bytes) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(bytes / 1024 / 1024)} Mo`;
// Plus grand format imprimable net avec un fichier de w × h pixels.
export const maxPrintCm = (w, h) => {
  const f = (px) => Math.floor((px / MIN_PPI) * 2.54);
  return `${f(w)} × ${f(h)} cm`;
};

// Fichier d'impression HD d'une œuvre : jamais affiché sur le site, il fixe les formats vendables
// et sera envoyé au fournisseur (lien temporaire) au moment de la commande.
const PrintFileCard = ({ artwork }) => {
  const dispatch = useDispatch();
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [upscaling, setUpscaling] = useState(false);

  if (!artwork?.id) {
    return (
      <div className="printfile">
        <p className="printfile__title">Fichier d’impression HD</p>
        <p className="field__hint">Enregistrez d’abord l’œuvre, puis ajoutez ici son fichier original en haute définition.</p>
      </div>
    );
  }

  const upload = async (file) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX_BYTES) { setError('Le fichier dépasse 100 Mo (limite du fournisseur d’impression).'); return; }
    setProgress(0);
    try {
      const { data } = await uploadArtworkPrintFile(artwork.id, file, setProgress);
      invalidateOffers();   // le fichier HD change les formats proposés
      dispatch(replaceArtwork(data));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const remove = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Retirer le fichier HD ? Les grands formats ne seront plus proposés à la vente.')) return;
    setBusy(true);
    setError(null);
    try {
      const { data } = await deleteArtworkPrintFile(artwork.id);
      invalidateOffers();   // le fichier HD change les formats proposés
      dispatch(replaceArtwork(data));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    setBusy(true);
    setError(null);
    try {
      const { data } = await getArtworkPrintFileLink(artwork.id);
      window.open(data.url, '_blank', 'noopener');
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  // Agrandissement par l'IA de la meilleure image disponible (fichier HD actuel, sinon image du site).
  const upscale = async () => {
    setUpscaling(true);
    setError(null);
    try {
      const { data } = await createAiPrintFile(artwork.id);
      invalidateOffers();   // le fichier HD change les formats proposés
      dispatch(replaceArtwork(data));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setUpscaling(false);
    }
  };

  const has = artwork.hasPrintFile;
  const longSide = has ? Math.max(artwork.printWidth, artwork.printHeight) : 0;
  const canUpscale = Boolean(artwork.imageWidth || has) && longSide < 9000;
  return (
    <div className={`printfile ${has ? 'is-ready' : 'is-missing'}`}>
      <p className="printfile__title">Fichier d’impression HD</p>
      {has ? (
        <p className="printfile__status">
          <strong>{artwork.printWidth} × {artwork.printHeight} px</strong> · {mb(artwork.printBytes)}
          <br />Imprimable net jusqu’à <strong>{maxPrintCm(artwork.printWidth, artwork.printHeight)}</strong> ({MIN_PPI} pixels par pouce).
        </p>
      ) : (
        <p className="printfile__status">
          Aucun fichier HD : seule l’image du site
          {artwork.imageWidth ? <> ({artwork.imageWidth} × {artwork.imageHeight} px) peut être imprimée, jusqu’à {maxPrintCm(artwork.imageWidth, artwork.imageHeight)}</> : ' peut être imprimée'}.
          Ajoutez le fichier original pour proposer les grands formats.
        </p>
      )}

      {progress != null && (
        <div className="printfile__progress" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
          <span style={{ width: `${progress}%` }} />
          <small>Envoi… {progress} %</small>
        </div>
      )}
      {upscaling && (
        <p className="printfile__ai" role="status"><span className="aijob__spinner" aria-hidden="true" /> Agrandissement par l’IA en cours (1 à 3 min, plus si kie.ai est saturé)…</p>
      )}
      {error && <p className="alert alert--error" role="alert">{error}</p>}

      <input ref={inputRef} id="print-file" type="file" className="sr-only"
        accept=".jpg,.jpeg,.png,.tif,.tiff,image/jpeg,image/png,image/tiff" onChange={(e) => upload(e.target.files?.[0])} />
      <div className="printfile__actions">
        <label htmlFor="print-file" className={`abtn ${has ? 'abtn--ghost' : 'abtn--primary'} abtn--sm ${progress != null ? 'is-busy' : ''}`}>
          {has ? 'Remplacer' : 'Ajouter le fichier HD'}
        </label>
        {canUpscale && (
          <button type="button" className="abtn abtn--ghost abtn--sm" onClick={upscale} disabled={busy || upscaling || progress != null}
            title="Agrandit l’image par l’IA (kie.ai, environ 12 crédits) et l’enregistre comme fichier d’impression.">
            {upscaling ? 'Agrandissement…' : 'Créer le fichier HD avec l’IA'}
          </button>
        )}
        {has && <button type="button" className="abtn abtn--ghost abtn--sm" onClick={download} disabled={busy}>Télécharger</button>}
        {has && <button type="button" className="abtn abtn--ghost abtn--sm abtn--danger-text" onClick={remove} disabled={busy}>Retirer</button>}
      </div>
      <p className="field__hint">
        JPEG, PNG ou TIFF, jusqu’à 100 Mo, mêmes proportions que l’image du site. Pour un tableau de 150 cm, prévoyez environ 6 000 px sur le grand côté.
        Ce fichier n’est jamais affiché sur le site.
      </p>
    </div>
  );
};

export default PrintFileCard;
