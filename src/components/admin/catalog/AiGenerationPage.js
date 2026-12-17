import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { fetchCollections } from '../../../lib/actions/collectionActions';
import { fetchThemes } from '../../../lib/actions/themeActions';
import { getAiStatus, listAiGenerations, startAiGeneration } from '../../../lib/api/aiApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { AiJobStatusTag } from './AiJobPage';

const RATIOS = [
  { value: '', label: 'Automatique (Claude choisit)' },
  { value: '4:3', label: '4:3 · paysage' },
  { value: '3:4', label: '3:4 · portrait' },
  { value: '3:2', label: '3:2 · paysage' },
  { value: '2:3', label: '2:3 · portrait' },
  { value: '1:1', label: '1:1 · carré' },
  { value: '5:4', label: '5:4 · paysage' },
  { value: '4:5', label: '4:5 · portrait' },
];
const num = (v) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(v);
const dateTime = (v) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(v));

// Admin › Œuvres › Créer avec l'IA : collection + thème, et le serveur produit les brouillons.
const AiGenerationPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const collections = useSelector((s) => s.collection);
  const themes = useSelector((s) => s.theme);
  const [status, setStatus] = useState(null);
  const [recent, setRecent] = useState([]);
  const [form, setForm] = useState({
    // themeId : null = pas encore choisi · '' = sans thème (d'après la collection)
    collectionId: params.get('collection') ?? '', themeId: null, count: 1, aspectRatio: '', imageModel: '', upscale: true, instructions: '',
  });
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    document.title = 'Créer avec l’IA · Admin Mimiarte';
    if (!collections.loaded) dispatch(fetchCollections());
    if (!themes.loaded) dispatch(fetchThemes());
    getAiStatus().then(({ data }) => {
      setStatus(data);
      setForm((f) => ({ ...f, imageModel: f.imageModel || data.models[0]?.id || '' }));
    }).catch((e) => setError(getErrorMessage(e)));
    listAiGenerations(8).then(({ data }) => setRecent(data)).catch(() => {});
  }, [dispatch, collections.loaded, themes.loaded]);

  const collectionThemes = useMemo(
    () => themes.items.filter((t) => String(t.collectionId) === String(form.collectionId)),
    [themes.items, form.collectionId],
  );
  // Par défaut, le premier thème de la collection ; sans thème si elle n'en a pas.
  useEffect(() => {
    const unknown = form.themeId !== '' && !collectionThemes.some((t) => String(t.id) === String(form.themeId));
    if (form.themeId === null || unknown) {
      setForm((f) => ({ ...f, themeId: collectionThemes.length ? String(collectionThemes[0].id) : '' }));
    }
  }, [collectionThemes, form.themeId]);

  const set = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setForm((f) => ({ ...f, [key]: value, ...(key === 'collectionId' ? { themeId: null } : {}) }));
    setError(null);
  };

  const model = status?.models.find((m) => m.id === form.imageModel);
  const perArtwork = (model?.credits ?? 0) + (form.upscale ? status?.upscaleCredits ?? 0 : 0);
  const totalCredits = perArtwork * Number(form.count);
  const ready = status?.claudeConfigured && status?.kieConfigured;
  const enough = status?.credits == null || status.credits >= totalCredits;

  const submit = async (e) => {
    e.preventDefault();
    if (!form.collectionId) { setError('Choisissez une collection.'); return; }
    setSending(true);
    try {
      const { data } = await startAiGeneration({
        collectionId: Number(form.collectionId),
        themeId: form.themeId ? Number(form.themeId) : null,
        count: Number(form.count),
        aspectRatio: form.aspectRatio || null,
        imageModel: form.imageModel,
        upscale: form.upscale,
        instructions: form.instructions || null,
      });
      navigate(`/admin/artworks/ai/${data.id}`);
    } catch (err) {
      setError(getErrorMessage(err));
      setSending(false);
    }
  };

  return (
    <section className="apage apage--wide">
      <Link to={`/admin/artworks${form.collectionId ? `?collection=${form.collectionId}` : ''}`} className="apage__back">← Œuvres</Link>
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Créer avec l’<em className="apage__em">IA</em></h1>
          <p className="apage__sub">
            Claude ({status?.claudeModel ?? '…'}) imagine les œuvres d’après le thème et rédige leur fiche ; kie.ai les peint en 4K ;
            chaque œuvre est créée <strong>en brouillon</strong> avec son image, son fichier d’impression HD et un prix conseillé, à relire avant publication.
          </p>
        </div>
      </header>

      {status && !ready && (
        <p className="alert alert--error" role="alert">
          Clés manquantes : {[!status.claudeConfigured && 'Anthropic (Ai:AnthropicApiKey)', !status.kieConfigured && 'kie.ai (Ai:KieApiKey)'].filter(Boolean).join(' et ')}.
          Ajoutez-les dans la configuration de l’API puis redémarrez-la.
        </p>
      )}

      <form className="tform aiform" onSubmit={submit}>
        <fieldset className="tform__card">
          <legend>L’œuvre à créer</legend>
          <div className="field-row">
            <label className="field">
              <span>Collection *</span>
              <select value={form.collectionId} onChange={set('collectionId')} required>
                <option value="" disabled>Choisir une collection</option>
                {collections.items.map((c) => <option key={c.id} value={String(c.id)}>{c.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Thème</span>
              <select value={form.themeId ?? ''} onChange={set('themeId')} disabled={!form.collectionId}>
                {collectionThemes.map((t) => <option key={t.id} value={String(t.id)}>{t.name}</option>)}
                <option value="">Sans thème — d’après la collection</option>
              </select>
              {form.collectionId && form.themeId === '' && (
                <small>Claude s’appuie sur la description de la collection et choisit lui-même sujets, technique et palette.
                  Un thème (Catalogue › Thèmes) permet d’imposer une direction précise.</small>
              )}
            </label>
          </div>
          <div className="field-row aiform__row3">
            <label className="field">
              <span>Nombre d’œuvres</span>
              <select value={form.count} onChange={set('count')}>
                {Array.from({ length: status?.maxPerJob ?? 4 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Proportions</span>
              <select value={form.aspectRatio} onChange={set('aspectRatio')}>
                {RATIOS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </label>
            <label className="field">
              <span>Modèle d’image</span>
              <select value={form.imageModel} onChange={set('imageModel')}>
                {status?.models.map((m) => <option key={m.id} value={m.id}>{m.label} · {num(m.credits)} cr</option>)}
              </select>
            </label>
          </div>
          <label className="switch">
            <input type="checkbox" role="switch" checked={form.upscale} onChange={set('upscale')} />
            <span className="switch__track" aria-hidden="true" />
            <span className="switch__text">
              <strong>Fichier d’impression HD agrandi ×2</strong>
              <small>Recommandé : permet de vendre les grands formats (au-delà d’environ 120 cm). +{num(status?.upscaleCredits ?? 12)} crédits par œuvre.</small>
            </span>
          </label>
          <label className="field">
            <span>Consigne pour Claude <small>(facultatif)</small></span>
            <textarea rows={3} value={form.instructions} onChange={set('instructions')} maxLength={2000}
              placeholder="ex. Une scène de bord de mer au crépuscule, avec un petit bateau de pêche." />
          </label>
        </fieldset>

        <aside className="tform__card aiform__summary">
          <p className="padv__title">Coût estimé</p>
          <p className="aiform__cost"><strong>{num(totalCredits)} crédits kie.ai</strong> <small>({num(perArtwork)} par œuvre)</small></p>
          <p className="field__hint">+ le texte écrit par Claude : quelques centimes par génération.</p>
          <p className="field__hint">Solde kie.ai : {status?.credits != null ? `${num(status.credits)} crédits` : 'indisponible'}</p>
          {!enough && <p className="alert alert--error">Solde insuffisant pour cette génération.</p>}
          {error && <p className="alert alert--error" role="alert">{error}</p>}
          <button type="submit" className="abtn abtn--primary aiform__go" disabled={sending || !ready || !enough || !form.collectionId}>
            {sending ? 'Lancement…' : `Générer ${form.count > 1 ? `${form.count} œuvres` : 'l’œuvre'}`}
          </button>
          <p className="field__hint">Comptez environ 1 à 2 minutes par œuvre. Vous pouvez quitter la page : la génération continue.</p>
        </aside>
      </form>

      {recent.length > 0 && (
        <section className="psection">
          <h2 className="asection">Dernières générations</h2>
          <ul className="aijobs">
            {recent.map((j) => (
              <li key={j.id}>
                <Link to={`/admin/artworks/ai/${j.id}`}>
                  <span>{dateTime(j.createdAt)}</span>
                  <span>{collections.items.find((c) => c.id === j.collectionId)?.name ?? '—'} · {j.themeId == null ? 'Sans thème' : themes.items.find((t) => t.id === j.themeId)?.name ?? '—'}</span>
                  <span>{j.count} œuvre{j.count > 1 ? 's' : ''} · {num(j.credits)} cr</span>
                  <AiJobStatusTag status={j.status} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
};

export default AiGenerationPage;
