import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ExhibitionSettingsFields from './ExhibitionSettingsFields';
import {
  getCollectionExhibitionSettings, getExhibitions, saveCollectionExhibitionSettings,
} from '../../../lib/api/exhibitionApi';
import { getArtworks } from '../../../lib/api/artworkApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { ARTWORKS_UNAVAILABLE, collectionLabel, effectiveExhibition, formatDate, toForm, toSettings } from './exhibitionFormat';

// Admin · Expositions 3D › réglages d'une collection (prioritaires sur ceux de l'exposition, listes du JSON par défaut).
const CollectionExhibitionSettingsPage = () => {
  const { id } = useParams();
  const [view, setView] = useState(null);
  const [row, setRow] = useState(null);
  const [exhibitions, setExhibitions] = useState([]);
  const [artworks, setArtworks] = useState(null);   // null : liste inconnue (échec) → œuvre signature conservée
  const [form, setForm] = useState({});
  const [status, setStatus] = useState({ loading: true, saving: false, error: null, success: null });

  useEffect(() => {
    let alive = true;
    Promise.all([
      getCollectionExhibitionSettings(id),
      getExhibitions().catch(() => ({ data: null })),
      getArtworks(Number(id)).catch(() => ({ data: null })),
    ])
      .then(([settings, list, arts]) => {
        if (!alive) return;
        setView(settings.data);
        setForm(toForm(settings.data?.settings, settings.data?.parameters));
        setRow((list.data?.collections ?? []).find((c) => String(c.collectionId) === String(id)) ?? null);
        setExhibitions(list.data?.exhibitions ?? []);
        setArtworks(arts.data ? arts.data.filter((a) => a.isPublished !== false) : null);
        setStatus((s) => ({ ...s, loading: false }));
      })
      .catch((e) => { if (alive) setStatus((s) => ({ ...s, loading: false, error: getErrorMessage(e) })); });
    return () => { alive = false; };
  }, [id]);

  if (status.loading) return <p className="state apage">Chargement des réglages…</p>;

  const save = async (e) => {
    e.preventDefault();
    setStatus((s) => ({ ...s, saving: true, error: null, success: null }));
    try {
      const { data } = await saveCollectionExhibitionSettings(id, toSettings(form, view?.parameters, artworks, view?.settings));
      setView(data);
      setForm(toForm(data?.settings, data?.parameters));
      setStatus((s) => ({ ...s, saving: false, success: 'Réglages enregistrés.' }));
    } catch (err) {
      setStatus((s) => ({ ...s, saving: false, error: getErrorMessage(err) }));
    }
  };

  const name = collectionLabel(row ?? { collectionId: id });
  return (
    <section className="apage">
      <header className="apage__head">
        <div>
          <p><Link to="/admin/expositions">← Expositions 3D</Link></p>
          <h1 className="apage__title">Réglages d’exposition · {name}</h1>
          <p className="apage__sub">
            {row ? `Exposition : ${effectiveExhibition(row, exhibitions)}${row.reason ? ` (${row.reason})` : ''}. ` : ''}
            Ces réglages s’appliquent à cette collection, quelle que soit l’exposition qui la sert.
            {view?.updatedAt ? ` Dernière modification le ${formatDate(view.updatedAt)}.` : ''}
          </p>
        </div>
      </header>

      {status.error && <div className="alert alert--error" role="alert">{status.error}</div>}
      {status.success && <div className="alert alert--success" role="status">{status.success}</div>}
      {view && !artworks && <div className="alert alert--warn" role="note">{ARTWORKS_UNAVAILABLE}</div>}

      {view && (
        <form className="tform" onSubmit={save}>
          <fieldset className="tform__card">
            <legend>Réglages</legend>
            <ExhibitionSettingsFields parameters={view.parameters ?? []} form={form} artworks={artworks}
              artworksHint="Liste des œuvres indisponible."
              onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))} />
          </fieldset>
          <div className="tform__actions">
            <button type="submit" className={`abtn abtn--primary ${status.saving ? 'is-busy' : ''}`} disabled={status.saving}>
              {status.saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

export default CollectionExhibitionSettingsPage;
