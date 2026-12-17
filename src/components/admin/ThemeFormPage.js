import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { fetchThemes, fetchThemeRules, saveTheme, resetTheme } from '../../lib/actions/themeActions';
import { fetchCollections } from '../../lib/actions/collectionActions';

const TECHNIQUES = ['Huile', 'Acrylique', 'Aquarelle', 'Gouache', 'Encre', 'Fusain', 'Pastel', 'Collage', 'Gravure', 'Peinture numérique'];

const emptyForm = {
  name: '',
  collectionId: '',
  artworkCount: 12,
  description: '',
  stylePrompt: '',
  palette: '',
  technique: '',
  avoidPrompt: '',
  directives: '',
};

const ThemeFormPage = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { items, loaded, loading, rules, saving, saveError, success } = useSelector((s) => s.theme);
  const collections = useSelector((s) => s.collection);
  const theme = isEdit ? items.find((t) => String(t.id) === id) : null;

  const [form, setForm] = useState(emptyForm);
  const [submitted, setSubmitted] = useState(false);
  const filledFor = useRef(null);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  useEffect(() => {
    dispatch(resetTheme());
    dispatch(fetchThemeRules());
    if (!collections.loaded) dispatch(fetchCollections());
    if (isEdit && !loaded) dispatch(fetchThemes());
  }, [dispatch, isEdit, loaded, collections.loaded]);

  // Pré-remplit le formulaire en modification.
  useEffect(() => {
    if (theme && filledFor.current !== theme.id) {
      filledFor.current = theme.id;
      setForm({
        ...emptyForm,
        ...Object.fromEntries(Object.entries(theme).map(([k, v]) => [k, v ?? ''])),
        collectionId: String(theme.collectionId ?? ''),
      });
    }
  }, [theme]);

  // Après enregistrement réussi : retour à la liste (le message s'y affiche).
  useEffect(() => {
    if (submitted && success) navigate('/admin/themes');
  }, [submitted, success, navigate]);

  const onSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    dispatch(
      saveTheme({
        ...form,
        id: isEdit ? Number(id) : 0,
        name: form.name.trim(),
        collectionId: Number(form.collectionId),
        artworkCount: Number(form.artworkCount) || 12,
      })
    );
  };

  if (isEdit && loaded && !theme) {
    return (
      <section className="apage">
        <p className="state">Ce thème n’existe pas ou a été supprimé.</p>
        <Link to="/admin/themes" className="abtn abtn--ghost">← Retour aux thèmes</Link>
      </section>
    );
  }

  if (isEdit && !theme && loading) return <p className="state apage">Chargement…</p>;

  return (
    <section className="apage">
      <Link to="/admin/themes" className="apage__back">← Thèmes</Link>
      <header className="apage__head">
        <h1 className="apage__title">{isEdit ? `Modifier « ${theme?.name ?? ''} »` : 'Nouveau thème'}</h1>
      </header>

      {saveError && <div className="alert alert--error" role="alert">❌ {saveError}</div>}

      <form className="tform" onSubmit={onSubmit}>
        <div className="tform__grid">
          <fieldset className="tform__card">
            <legend>Identité</legend>
            <label className="field">
              <span>Nom du thème *</span>
              <input value={form.name} onChange={set('name')} required maxLength={150} placeholder="ex. Marées d’ambre" />
            </label>
            <label className="field">
              <span>Collection *</span>
              <select value={form.collectionId} onChange={set('collectionId')} required>
                <option value="" disabled>Choisir une collection</option>
                {collections.items.map((c) => (
                  <option key={c.id} value={String(c.id)}>{c.name}</option>
                ))}
              </select>
              {collections.error && <small className="field__error">{collections.error}</small>}
            </label>
            <label className="field">
              <span>Nombre de tableaux par série</span>
              <input type="number" min={1} max={50} value={form.artworkCount} onChange={set('artworkCount')} />
              <small>Entre 1 et 50. Le cahier des charges recommande 15 à 20 œuvres par collection.</small>
            </label>
            <label className="field">
              <span>Description de l’univers</span>
              <textarea rows={4} value={form.description} onChange={set('description')} maxLength={2000}
                placeholder="De quoi parle cette série ? Quelle émotion doit-elle procurer ?" />
            </label>
          </fieldset>

          <fieldset className="tform__card">
            <legend>Direction artistique</legend>
            <label className="field">
              <span>Style, composition, ambiance</span>
              <textarea rows={4} value={form.stylePrompt} onChange={set('stylePrompt')} maxLength={4000}
                placeholder="ex. Grands aplats, horizon très bas, lumière rasante de fin de journée…" />
            </label>
            <label className="field">
              <span>Palette de couleurs</span>
              <input value={form.palette} onChange={set('palette')} maxLength={500} placeholder="ex. ambre, bleu nuit, or pâle" />
            </label>
            <label className="field">
              <span>Technique imitée</span>
              <input list="techniques" value={form.technique} onChange={set('technique')} maxLength={200} placeholder="ex. Huile au couteau" />
              <datalist id="techniques">
                {TECHNIQUES.map((t) => <option key={t} value={t} />)}
              </datalist>
            </label>
            <label className="field">
              <span>À éviter</span>
              <textarea rows={3} value={form.avoidPrompt} onChange={set('avoidPrompt')} maxLength={2000}
                placeholder="ex. personnages, bateaux, couleurs fluo…" />
            </label>
          </fieldset>
        </div>

        <fieldset className="tform__card tform__card--directives">
          <legend>Directives de génération</legend>
          <label className="field">
            <span>Vos consignes pour l’IA</span>
            <textarea rows={6} value={form.directives} onChange={set('directives')} maxLength={4000}
              placeholder="Écrivez librement vos consignes : ce que vous voulez voir, l’intention, les variations souhaitées d’un tableau à l’autre…" />
            <small>{form.directives.length} / 4000 caractères</small>
          </label>

          {rules.length > 0 && (
            <div className="rules" aria-labelledby="rules-title">
              <p id="rules-title" className="rules__title">Règles appliquées à toutes les générations</p>
              <p className="rules__hint">Toujours actives, même sans directive. Vos consignes s’y ajoutent sans les remplacer.</p>
              <ol>
                {rules.map((r) => <li key={r}>{r}</li>)}
              </ol>
            </div>
          )}
        </fieldset>

        <div className="tform__actions">
          <Link to="/admin/themes" className="abtn abtn--ghost">Annuler</Link>
          <button type="submit" className="abtn abtn--primary" disabled={saving}>
            {saving ? 'Enregistrement…' : isEdit ? 'Enregistrer les modifications' : 'Créer le thème'}
          </button>
        </div>
      </form>
    </section>
  );
};

export default ThemeFormPage;
