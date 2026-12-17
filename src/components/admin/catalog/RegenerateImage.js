import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link } from 'react-router-dom';
import { getAiGeneration, regenerateArtworkImage } from '../../../lib/api/aiApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { invalidateOffers } from '../../../lib/hooks/useArtworkOffer';
import { fetchAdminArtworks } from '../../../lib/actions/adminArtworkActions';
import ConfirmDialog from '../ConfirmDialog';

const FINISHED = ['termine', 'partiel', 'echec'];

// « Régénérer l'image » : Claude relit la fiche (titre, description, description de l'image), kie.ai repeint en 4K,
// puis l'image du site et le fichier d'impression HD sont remplacés. Textes, proportions et prix ne changent pas.
const RegenerateImage = ({ artwork, dirty }) => {
  const dispatch = useDispatch();
  const [asking, setAsking] = useState(false);
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const [starting, setStarting] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const follow = (id) => {
    const tick = async () => {
      try {
        const { data } = await getAiGeneration(id);
        setJob(data);
        if (FINISHED.includes(data.status)) {
          if (data.status !== 'echec') { invalidateOffers(); dispatch(fetchAdminArtworks()); }   // nouvelle image et nouveau fichier HD
          return;
        }
      } catch { /* on réessaie au tour suivant */ }
      timer.current = setTimeout(tick, 3000);
    };
    tick();
  };

  const start = async () => {
    setStarting(true);
    setError(null);
    try {
      const { data } = await regenerateArtworkImage(artwork.id);
      setAsking(false);
      setJob(data);
      follow(data.id);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setStarting(false);
    }
  };

  const running = job && !FINISHED.includes(job.status);
  const item = job?.items?.[0];
  return (
    <>
      <button type="button" className="abtn abtn--ghost" onClick={() => { setError(null); setAsking(true); }} disabled={running}>
        {running ? 'Régénération…' : 'Régénérer l’image'}
      </button>

      {job && (
        <p className={`regen__status regen__status--${job.status}`} role="status">
          {running && <span className="aijob__spinner" aria-hidden="true" />}
          {running ? (item?.step ?? job.step) : job.status === 'echec'
            ? `Échec : ${job.error ?? item?.error ?? 'erreur inconnue'}. L’ancienne image est conservée.`
            : item?.warning ? `Nouvelle image en place. ${item.warning}` : 'Nouvelle image en place, avec son fichier HD.'}
          {' '}<Link to={`/admin/artworks/ai/${job.id}`}>Détails</Link>
        </p>
      )}

      <ConfirmDialog
        open={asking}
        title="Régénérer l’image de l’œuvre ?"
        confirmLabel="Régénérer"
        busy={starting}
        busyLabel="Lancement…"
        tone="primary"
        confirmDisabled={dirty}
        onCancel={() => setAsking(false)}
        onConfirm={start}
      >
        <p>Claude relit la fiche enregistrée (titre, description et description de l’image) et kie.ai peint une nouvelle image en 4K, aux mêmes proportions.
          L’image du site et le fichier d’impression HD sont remplacés ; le titre, les textes et le prix ne changent pas.</p>
        <p className="field__hint">Coût : environ 21 crédits kie.ai et quelques centimes de Claude. Comptez 1 à 3 minutes.</p>
        {dirty && <p className="alert alert--warn">Vous avez des modifications non enregistrées : enregistrez d’abord, pour que la nouvelle image suive la description à jour.</p>}
        {error && <p className="alert alert--error" role="alert">{error}</p>}
      </ConfirmDialog>
    </>
  );
};

export default RegenerateImage;
