import { useCallback, useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { getArtworkSignedFiles, uploadArtworkSignedFile } from '../../../lib/api/artworkApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { replaceArtwork } from '../../../lib/actions/adminArtworkActions';
import { useAdminAccess } from '../AdminAccess';

export const SIGNED_FILES_PERMISSION = 'fichiers-signes';
const MAX_BYTES = 100 * 1024 * 1024;
const TRANCHES = [
  { code: 'P', label: 'P (moins de 28 cm de large)' },
  { code: 'M', label: 'M (28 à 66 cm de large)' },
  { code: 'G', label: 'G (66 cm et plus)' },
];

const dateFr = (iso) => (iso ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso)) : '');

// Fichiers d'impression SIGNÉS (P, M, G) : le fichier de la tranche de chaque format part au fabricant à la commande.
// Visible seulement avec le droit « fichiers-signes » (super-admin d'office) ; le serveur refuse sans lui (403).
const SignedFilesCard = ({ artwork }) => {
  const access = useAdminAccess();
  const allowed = access.can(SIGNED_FILES_PERMISSION);
  const dispatch = useDispatch();
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [replaceImage, setReplaceImage] = useState(false);
  const id = artwork?.id;

  const load = useCallback(() => {
    if (!id) return;
    getArtworkSignedFiles(id).then(({ data }) => setState(data)).catch((e) => setError(getErrorMessage(e)));
  }, [id]);

  useEffect(() => { if (allowed) load(); }, [allowed, load]);

  if (!allowed || !id) return null;

  const upload = async (tranche, file) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX_BYTES) { setError('Le fichier dépasse 100 Mo (limite du fournisseur d’impression).'); return; }
    setBusy(tranche);
    try {
      const { data } = await uploadArtworkSignedFile(id, tranche, file, tranche === 'G' && replaceImage);
      setState(data);
      if (data.imageReplaced) dispatch(replaceArtwork({ ...artwork, imagePath: data.imagePath }));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const byCode = Object.fromEntries((state?.tranches ?? []).map((t) => [t.tranche, t]));
  const missing = (state?.required ?? []).filter((t) => !byCode[t]?.present);
  return (
    <div className={`printfile ${state && missing.length === 0 ? 'is-ready' : 'is-missing'}`} data-testid="signed-files-card">
      <p className="printfile__title">Fichiers signés (P, M, G)</p>
      {state && !state.hasHd && <p className="printfile__status">Déposez d’abord le fichier HD non signé.</p>}
      {state && (
        <p className="printfile__status">
          Requises pour les formats vendus : <strong>{state.required.length ? state.required.join(', ') : 'aucune'}</strong>
          {missing.length > 0 && <> · manquantes : <strong>{missing.join(', ')}</strong> (les commandes de ces formats attendent le fichier)</>}
        </p>
      )}
      <ul className="printfile__status">
        {TRANCHES.map(({ code, label }) => {
          const t = byCode[code];
          return (
            <li key={code}>
              <strong>{label}</strong>{t?.required ? ' · requise' : ''} :{' '}
              {t?.present
                ? <>déposée · {t.width} × {t.height} px · sha256 <code>{t.shortSha}</code> · {dateFr(t.date)}</>
                : 'absente'}
              {' '}
              <label className="btn btn--ghost btn--sm">
                {busy === code ? 'Envoi…' : t?.present ? 'Remplacer' : 'Déposer'}
                <input type="file" accept="image/jpeg" hidden disabled={busy !== null || !state?.hasHd}
                  aria-label={`Fichier signé ${code}`} onChange={(e) => upload(code, e.target.files?.[0])} />
              </label>
            </li>
          );
        })}
      </ul>
      <label className="field field--check">
        <input type="checkbox" checked={replaceImage} onChange={(e) => setReplaceImage(e.target.checked)} />
        <span>Remplacer l’image du site par la version signée (au dépôt de G)</span>
      </label>
      {error && <div className="alert alert--error" role="alert">❌ {error}</div>}
    </div>
  );
};

export default SignedFilesCard;
