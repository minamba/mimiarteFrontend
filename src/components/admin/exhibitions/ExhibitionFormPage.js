import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ConfirmDialog from '../ConfirmDialog';
import ExhibitionImport from './ExhibitionImport';
import ExhibitionScene from './ExhibitionScene';
import ExhibitionSettingsFields from './ExhibitionSettingsFields';
import {
  deleteExhibition, getExhibition, getExhibitions, publishExhibition, updateExhibition, withdrawExhibition,
} from '../../../lib/api/exhibitionApi';
import { getArtworks } from '../../../lib/api/artworkApi';
import { getErrorMessage } from '../../../lib/api/errors';
import {
  ARTWORKS_UNAVAILABLE, collectionLabel, exhibitionTitle, formatDate, sceneLabel, statusLabel, statusTag, toForm, toSettings,
} from './exhibitionFormat';

// Texte de la fenêtre de confirmation (publier / retirer).
export const confirmText = (action, exhibition, collection) => {
  const title = exhibitionTitle(exhibition);
  if (action === 'publish') {
    if (exhibition.isDefault) {
      return { title: `Publier ${title} ?`, body: 'Elle sera visible du public pour toutes les collections sans exposition dédiée.' };
    }
    return {
      title: `Publier ${title} ?`,
      body: collection
        ? `Elle sera visible du public pour la collection « ${collectionLabel(collection)} ».`
        : 'Elle n’est rattachée à aucune collection : elle ne sera visible nulle part tant qu’elle n’en a pas.',
    };
  }
  if (action === 'delete') {
    return {
      title: `Supprimer ${title} ?`,
      body: `L’exposition ${exhibition.code}, sa scène 3D et ses réglages seront supprimés définitivement. `
        + 'Les collections qui l’avaient choisie repasseront en « Automatique ».',
    };
  }
  return {
    title: `Retirer ${title} ?`,
    body: exhibition.isDefault
      ? 'Elle ne sera plus visible du public : les collections sans exposition dédiée n’auront plus d’exposition.'
      : 'Elle ne sera plus visible du public.',
  };
};

// Admin · Expositions 3D › fiche : titre, rattachement, réglages, publier / retirer / supprimer, import.
const ExhibitionFormPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [exhibition, setExhibition] = useState(null);
  const [collections, setCollections] = useState([]);
  const [artworks, setArtworks] = useState(null);
  const [artworksFailed, setArtworksFailed] = useState(false);
  const [form, setForm] = useState({ titleFr: '', titleEn: '', collectionId: '', settings: {} });
  const [status, setStatus] = useState({ loading: true, saving: false, error: null, success: null });
  const [confirm, setConfirm] = useState(null);   // 'publish' | 'withdraw' | 'delete'
  const [busy, setBusy] = useState(false);

  const fill = (e) => setForm({
    titleFr: e.title?.fr ?? '',
    titleEn: e.title?.en ?? '',
    collectionId: e.collectionId ? String(e.collectionId) : '',
    settings: toForm(e.settings, e.parameters),
  });

  const load = useCallback(() => Promise.all([getExhibition(id), getExhibitions()])
    .then(([one, list]) => {
      setExhibition(one.data);
      setCollections(list.data?.collections ?? []);
      fill(one.data);
      setStatus((s) => ({ ...s, loading: false }));
    })
    .catch((e) => setStatus((s) => ({ ...s, loading: false, error: getErrorMessage(e) }))), [id]);
  useEffect(() => { load(); }, [load]);

  // Œuvre signature : œuvres PUBLIÉES de la collection rattachée (aucune pour l'exposition par défaut).
  useEffect(() => {
    setArtworksFailed(false);
    if (!form.collectionId || exhibition?.isDefault) { setArtworks(null); return; }
    let alive = true;
    setArtworks(null);
    getArtworks(Number(form.collectionId))
      .then(({ data }) => { if (alive) setArtworks((data ?? []).filter((a) => a.isPublished !== false)); })
      // Échec : la liste reste « inconnue » (null), jamais [] : l'œuvre signature enregistrée sera conservée.
      .catch(() => { if (alive) { setArtworks(null); setArtworksFailed(true); } });
    return () => { alive = false; };
  }, [form.collectionId, exhibition?.isDefault]);

  if (status.loading) return <p className="state apage">Chargement de l’exposition…</p>;
  if (!exhibition) {
    return (
      <section className="apage">
        {status.error && <div className="alert alert--error" role="alert">{status.error}</div>}
        <Link to="/admin/expositions">← Expositions 3D</Link>
      </section>
    );
  }

  const parameters = exhibition.parameters ?? [];
  const collection = collections.find((c) => String(c.collectionId) === String(exhibition.collectionId));

  const save = async (e) => {
    e.preventDefault();
    setStatus((s) => ({ ...s, saving: true, error: null, success: null }));
    const title = { ...(exhibition.title ?? {}), fr: form.titleFr.trim(), en: form.titleEn.trim() };
    const collectionId = exhibition.isDefault || !form.collectionId ? null : Number(form.collectionId);
    // Liste des œuvres pas encore chargée ou en échec, même collection : on renvoie l'œuvre signature enregistrée.
    const sameCollection = collectionId !== null && String(collectionId) === String(exhibition.collectionId);
    const list = !collectionId ? [] : artworks ?? (sameCollection ? null : []);
    try {
      const { data } = await updateExhibition(exhibition.id, {
        title,
        collectionId,
        settings: toSettings(form.settings, parameters, list, exhibition.settings),
      });
      setExhibition((x) => ({ ...x, ...data, config: x.config }));
      fill({ ...exhibition, ...data });
      setStatus((s) => ({ ...s, saving: false, success: 'Exposition enregistrée.' }));
    } catch (err) {
      setStatus((s) => ({ ...s, saving: false, error: getErrorMessage(err) }));
    }
  };

  const transition = async () => {
    const action = confirm;
    setBusy(true);
    setStatus((s) => ({ ...s, error: null, success: null }));
    try {
      if (action === 'delete') {
        await deleteExhibition(exhibition.id);
        navigate('/admin/expositions', { state: { success: `Exposition ${exhibition.code} supprimée.` } });
        return;
      }
      const { data } = action === 'publish' ? await publishExhibition(exhibition.id) : await withdrawExhibition(exhibition.id);
      if (data?.exhibition) setExhibition((x) => ({ ...x, ...data.exhibition, config: x.config }));
      setStatus((s) => ({ ...s, success: action === 'publish' ? 'Exposition publiée.' : 'Exposition retirée.' }));
    } catch (err) {
      setStatus((s) => ({ ...s, error: getErrorMessage(err) }));
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const text = confirm ? confirmText(confirm, exhibition, collection) : null;
  const setSetting = (key, value) => setForm((f) => ({ ...f, settings: { ...f.settings, [key]: value } }));

  return (
    <section className="apage">
      <header className="apage__head">
        <div>
          <p><Link to="/admin/expositions">← Expositions 3D</Link></p>
          <h1 className="apage__title">{exhibitionTitle(exhibition)}</h1>
          <p className="apage__sub">
            {exhibition.code} · <span className={`tag ${statusTag(exhibition.status)}`}>{statusLabel(exhibition.status)}</span>
            {' '}· Scène {sceneLabel(exhibition.sceneKind)} · {exhibition.isDefault ? 'Exposition par défaut' : 'Exposition dédiée'}
            {' '}· Mise à jour le {formatDate(exhibition.updatedAt)}
            {exhibition.publishedAt ? ` · Publiée le ${formatDate(exhibition.publishedAt)}` : ''}
          </p>
        </div>
        <div className="tform__actions">
          {exhibition.status === 'Published' ? (
            <button type="button" className="abtn abtn--danger" onClick={() => setConfirm('withdraw')}>Retirer</button>
          ) : (
            <button type="button" className="abtn abtn--primary" onClick={() => setConfirm('publish')}>Publier</button>
          )}
          {/* Suppression : jamais l'exposition par défaut ; une exposition publiée se retire d'abord. */}
          {!exhibition.isDefault && (
            <button type="button" className="abtn abtn--ghost abtn--danger-text" disabled={exhibition.status === 'Published'}
              title={exhibition.status === 'Published' ? 'Retirez d’abord l’exposition pour pouvoir la supprimer.' : undefined}
              onClick={() => setConfirm('delete')}>Supprimer</button>
          )}
        </div>
      </header>

      {status.error && <div className="alert alert--error" role="alert">{status.error}</div>}
      {status.success && <div className="alert alert--success" role="status">{status.success}</div>}
      {artworksFailed && <div className="alert alert--warn" role="note">{ARTWORKS_UNAVAILABLE}</div>}

      <form className="tform" onSubmit={save}>
        <fieldset className="tform__card">
          <legend>Titre</legend>
          <label className="field">
            <span className="field__label">Titre (français)</span>
            <input type="text" maxLength={200} required value={form.titleFr}
              onChange={(e) => setForm((f) => ({ ...f, titleFr: e.target.value }))} />
          </label>
          <label className="field">
            <span className="field__label">Titre (anglais) <small>(facultatif)</small></span>
            <input type="text" maxLength={200} value={form.titleEn}
              onChange={(e) => setForm((f) => ({ ...f, titleEn: e.target.value }))} />
          </label>
        </fieldset>

        <fieldset className="tform__card">
          <legend>Rattachement</legend>
          <div className="field">
            <label className="field__label" htmlFor="expo-collection">Collection</label>
            <select id="expo-collection" value={exhibition.isDefault ? '' : form.collectionId} disabled={exhibition.isDefault}
              onChange={(e) => setForm((f) => ({ ...f, collectionId: e.target.value, settings: { ...f.settings, featuredArtwork: '' } }))}>
              <option value="">— Aucune —</option>
              {collections.map((c) => <option key={c.collectionId} value={String(c.collectionId)}>{collectionLabel(c)}</option>)}
            </select>
            {exhibition.isDefault && (
              <span className="field__hint">L’exposition par défaut sert toutes les collections sans exposition dédiée : elle ne se rattache pas.</span>
            )}
          </div>
        </fieldset>

        <fieldset className="tform__card">
          <legend>Réglages</legend>
          <ExhibitionSettingsFields parameters={parameters} form={form.settings} onChange={setSetting}
            artworks={exhibition.isDefault || !form.collectionId ? null : artworks}
            artworksHint={artworksFailed ? 'Liste des œuvres indisponible.' : null} />
        </fieldset>

        <div className="tform__actions">
          <button type="submit" className={`abtn abtn--primary ${status.saving ? 'is-busy' : ''}`} disabled={status.saving}>
            {status.saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>

      <ExhibitionScene exhibition={exhibition} onChanged={(e) => setExhibition((x) => ({ ...x, ...e, config: x.config }))} />

      <ExhibitionImport onImported={load} />

      <ConfirmDialog open={Boolean(confirm)} title={text?.title ?? ''} tone={confirm === 'publish' ? 'primary' : 'danger'}
        confirmLabel={{ publish: 'Publier', withdraw: 'Retirer', delete: 'Supprimer' }[confirm] ?? ''} busy={busy}
        busyLabel={{ publish: 'Publication…', withdraw: 'Retrait…', delete: 'Suppression…' }[confirm] ?? ''}
        onConfirm={transition} onCancel={() => setConfirm(null)}>
        <p>{text?.body}</p>
      </ConfirmDialog>
    </section>
  );
};

export default ExhibitionFormPage;
