import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getAiGeneration, regenerateAiGeneration } from '../../../lib/api/aiApi';
import { fetchCollections } from '../../../lib/actions/collectionActions';
import { fetchThemes } from '../../../lib/actions/themeActions';
import ConfirmDialog from '../ConfirmDialog';
import { getErrorMessage } from '../../../lib/api/errors';
import { fetchAdminArtworks } from '../../../lib/actions/adminArtworkActions';

const LABELS = { en_attente: 'En attente', en_cours: 'En cours', termine: 'Terminé', partiel: 'Avec réserves', echec: 'Échec' };
const TAGS = { en_attente: 'tag--draft', en_cours: 'tag--gold', termine: 'tag--online', partiel: 'tag--gold', echec: 'tag--danger' };
const FINISHED = ['termine', 'partiel', 'echec'];
const num = (v) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(v ?? 0);
const euro = (v) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v);

export const AiJobStatusTag = ({ status }) => <span className={`tag ${TAGS[status] ?? ''}`}>{LABELS[status] ?? status}</span>;

// Suivi d'une génération IA : avancement en direct (relu toutes les 3 s), puis liens vers les brouillons.
const AiJobPage = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const [job, setJob] = useState(null);
  const [error, setError] = useState(null);
  const navigate = useNavigate();
  const collections = useSelector((s) => s.collection);
  const themes = useSelector((s) => s.theme);
  const [asking, setAsking] = useState(false);
  const [deleteDrafts, setDeleteDrafts] = useState(true);
  const [relaunching, setRelaunching] = useState(false);
  const [relaunchError, setRelaunchError] = useState(null);

  useEffect(() => {
    if (!collections.loaded) dispatch(fetchCollections());
    if (!themes.loaded) dispatch(fetchThemes());
  }, [dispatch, collections.loaded, themes.loaded]);

  const relaunch = async () => {
    setRelaunching(true);
    setRelaunchError(null);
    try {
      const { data } = await regenerateAiGeneration(id, deleteDrafts);
      setAsking(false);
      navigate(`/admin/artworks/ai/${data.job.id}`);
    } catch (e) {
      setRelaunchError(getErrorMessage(e));
    } finally {
      setRelaunching(false);
    }
  };

  useEffect(() => {
    let alive = true;
    let timer;
    const load = async () => {
      try {
        const { data } = await getAiGeneration(id);
        if (!alive) return;
        setJob(data);
        setError(null);
        if (FINISHED.includes(data.status)) dispatch(fetchAdminArtworks());   // les nouveaux brouillons apparaissent dans la liste
        else timer = setTimeout(load, 3000);
      } catch (e) {
        if (!alive) return;
        setError(getErrorMessage(e));
        timer = setTimeout(load, 6000);
      }
    };
    load();
    return () => { alive = false; clearTimeout(timer); };
  }, [id, dispatch]);

  useEffect(() => { document.title = 'Génération IA · Admin Mimiarte'; }, []);

  if (!job) return <section className="apage">{error ? <p className="alert alert--error">{error}</p> : <p className="state">Chargement…</p>}</section>;

  const running = !FINISHED.includes(job.status);
  const drafts = job.items.filter((i) => i.artworkId).length;
  const collectionName = collections.items.find((c) => c.id === job.collectionId)?.name ?? '—';
  const themeName = job.themeId == null ? 'Sans thème (d’après la collection)' : themes.items.find((t) => t.id === job.themeId)?.name ?? '—';
  return (
    <section className="apage apage--wide">
      <Link to={`/admin/artworks?collection=${job.collectionId}`} className="apage__back">← Œuvres</Link>
      <header className="apage__head">
        <div>
          <h1 className="apage__title">{job.targetArtworkId != null ? 'Nouvelle image' : 'Génération IA'} <AiJobStatusTag status={job.status} /></h1>
          <p className="apage__sub" aria-live="polite">
            {running && <span className="aijob__spinner" aria-hidden="true" />} {job.step}
          </p>
        </div>
        <div className="aijob__actions">
          {!running && job.targetArtworkId == null && (
            <button type="button" className="abtn abtn--primary" onClick={() => { setRelaunchError(null); setAsking(true); }}>
              Régénérer avec la même consigne
            </button>
          )}
          <Link to={`/admin/artworks/ai?collection=${job.collectionId}`} className="abtn abtn--ghost">Nouvelle génération</Link>
        </div>
      </header>

      {job.error && <p className="alert alert--error" role="alert">{job.error}</p>}

      <section className="aijob__brief" aria-label="Votre demande">
        <p className="padv__title">Votre demande</p>
        <p className="aijob__meta">
          <span>{collectionName}</span><span>{themeName}</span>
          <span>{job.count} œuvre{job.count > 1 ? 's' : ''}</span>
          <span>{job.aspectRatio ? `Proportions ${job.aspectRatio}` : 'Proportions choisies par Claude'}</span>
          <span>{job.imageModel}</span>
          <span>{job.upscale ? 'Fichier HD agrandi' : 'Sans agrandissement'}</span>
        </p>
        <blockquote className="aijob__instructions">{job.instructions || 'Aucune consigne : Claude s’est appuyé sur le thème et la collection.'}</blockquote>
      </section>

      <div className="pcards">
        <div className="pcard"><p className="pcard__label">Œuvres</p><p className="pcard__value">{job.items.filter((i) => i.status === 'termine').length} / {job.count}</p></div>
        <div className="pcard"><p className="pcard__label">Crédits kie.ai</p><p className="pcard__value">{num(job.credits)}</p></div>
        <div className="pcard"><p className="pcard__label">Texte (Claude)</p><p className="pcard__value">≈ {num(job.claudeCostUsd)} $</p></div>
      </div>

      {job.items.length === 0 && running && <p className="state">Claude imagine les œuvres…</p>}
      <ul className="aiitems">
        {job.items.map((item) => (
          <li key={item.index} className={`aiitem aiitem--${item.status}`}>
            <div className="aiitem__head">
              <strong>{item.index}. {item.title ?? 'Œuvre'}</strong>
              <AiJobStatusTag status={item.status} />
            </div>
            <p className="aiitem__step">{item.status === 'en_cours' && <span className="aijob__spinner" aria-hidden="true" />} {item.step}</p>
            {item.error && <p className={`alert ${item.artworkId ? 'alert--warn' : 'alert--error'}`}>{item.error}</p>}
            {item.warning && <p className="alert alert--warn">{item.warning}</p>}
            <p className="aiitem__meta">
              {item.aspectRatio && <span>Proportions {item.aspectRatio}</span>}
              {item.width && <span>Image {item.width} × {item.height} px</span>}
              {item.printWidth && <span>Fichier HD {item.printWidth} × {item.printHeight} px</span>}
              {item.price != null && <span>Prix conseillé {euro(item.price)}</span>}
              {item.credits > 0 && <span>{num(item.credits)} crédits</span>}
            </p>
            {item.prompt && (
              <details className="aiitem__prompt">
                <summary>Prompt envoyé au modèle</summary>
                <p>{item.prompt}</p>
              </details>
            )}
            {item.artworkId && (
              <Link to={`/admin/artworks/${item.artworkId}`} className="abtn abtn--primary abtn--sm">Relire et publier le brouillon</Link>
            )}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={asking}
        title="Régénérer avec la même consigne ?"
        confirmLabel="Régénérer"
        busy={relaunching}
        busyLabel="Lancement…"
        tone="primary"
        onCancel={() => setAsking(false)}
        onConfirm={relaunch}
      >
        <p>Une nouvelle génération est lancée avec exactement la même demande et la même consigne. Claude imaginera de nouvelles œuvres : le résultat sera différent.</p>
        {drafts > 0 && (
          <label className="situ__check aijob__delete">
            <input type="checkbox" checked={deleteDrafts} onChange={(e) => setDeleteDrafts(e.target.checked)} />
            <span>Supprimer {drafts > 1 ? `les ${drafts} brouillons` : 'le brouillon'} de cette génération (une œuvre déjà publiée est toujours gardée)</span>
          </label>
        )}
        {relaunchError && <p className="alert alert--error" role="alert">{relaunchError}</p>}
      </ConfirmDialog>
    </section>
  );
};

export default AiJobPage;
