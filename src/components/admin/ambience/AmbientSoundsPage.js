import { useCallback, useEffect, useRef, useState } from 'react';
import ConfirmDialog from '../ConfirmDialog';
import {
  MAX_SOUND_BYTES, deleteAmbientSound, getAmbientSounds, renameAmbientSound, setCollectionAmbientSound, uploadAmbientSound,
} from '../../../lib/api/ambienceApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { mediaUrl } from '../../../lib/images/media';

// Formats acceptés (le serveur vérifie les octets du fichier, l'extension n'est qu'une aide au choix).
const ACCEPT = '.mp3,.ogg,.oga,.wav,.m4a,.flac,.webm,audio/*';

const size = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(bytes / 1024))} Ko`);
// « pluie-sur-le-fleuve_v2.mp3 » → « pluie sur le fleuve v2 »
export const nameFromFile = (fileName) => (fileName ?? '').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();

// Admin · Son d'ambiance : importer des fonds sonores (sans paroles ni instrument) et les attribuer aux collections.
// Une collection sans son garde l'ambiance par défaut des expositions.
const AmbientSoundsPage = () => {
  const [data, setData] = useState({ sounds: [], collections: [] });
  const [status, setStatus] = useState({ loading: true, error: null, success: null });
  const [upload, setUpload] = useState({ name: '', file: null, progress: null });
  const [editing, setEditing] = useState(null);   // { id, name }
  const [toDelete, setToDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(() => getAmbientSounds()
    .then(({ data: d }) => { setData({ sounds: d?.sounds ?? [], collections: d?.collections ?? [] }); setStatus((s) => ({ ...s, loading: false })); })
    .catch((e) => setStatus((s) => ({ ...s, loading: false, error: getErrorMessage(e) }))), []);
  useEffect(() => { load(); }, [load]);

  const done = (success) => setStatus((s) => ({ ...s, error: null, success }));
  const failed = (e) => setStatus((s) => ({ ...s, error: getErrorMessage(e), success: null }));

  const pick = (e) => {
    const file = e.target.files?.[0] ?? null;
    if (file && file.size > MAX_SOUND_BYTES) {
      setStatus((s) => ({ ...s, error: `Fichier trop lourd (${size(file.size)}) : 25 Mo au plus.`, success: null }));
      e.target.value = '';
      return;
    }
    setUpload((u) => ({ ...u, file, name: u.name || nameFromFile(file?.name) }));
  };

  const send = async (e) => {
    e.preventDefault();
    if (!upload.file) return;
    setBusy(true);
    setUpload((u) => ({ ...u, progress: 0 }));
    try {
      const { status: code, data: sound } = await uploadAmbientSound(upload.file, upload.name.trim() || nameFromFile(upload.file.name),
        (p) => setUpload((u) => ({ ...u, progress: p })));
      done(code === 200 ? `Ce fichier est déjà importé : « ${sound.name} ».` : `Son « ${sound.name} » importé.`);
      setUpload({ name: '', file: null, progress: null });
      if (fileRef.current) fileRef.current.value = '';
      await load();
    } catch (err) {
      failed(err);
      setUpload((u) => ({ ...u, progress: null }));
    } finally {
      setBusy(false);
    }
  };

  const assign = async (collection, value) => {
    const soundId = value ? Number(value) : null;
    try {
      await setCollectionAmbientSound(collection.collectionId, soundId);
      const sound = data.sounds.find((s) => s.id === soundId);
      done(sound ? `« ${collection.name} » jouera « ${sound.name} ».` : `« ${collection.name} » reprend l’ambiance par défaut.`);
      await load();
    } catch (err) {
      failed(err);
    }
  };

  const saveName = async (e) => {
    e.preventDefault();
    try {
      await renameAmbientSound(editing.id, editing.name);
      setEditing(null);
      done('Nom enregistré.');
      await load();
    } catch (err) {
      failed(err);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteAmbientSound(toDelete.id);
      done(`Son « ${toDelete.name} » supprimé.`);
      setToDelete(null);
      await load();
    } catch (err) {
      failed(err);
    } finally {
      setBusy(false);
    }
  };

  const collectionNames = (ids) => ids.map((id) => data.collections.find((c) => c.collectionId === id)?.name).filter(Boolean);

  return (
    <section className="apage">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Son d’ambiance</h1>
          <p className="apage__sub">
            Fonds sonores des expositions 3D, joués en boucle quand le visiteur active le son. Des ambiances seulement :
            ni paroles, ni instruments. Une collection sans son garde l’ambiance par défaut des expositions.
          </p>
        </div>
      </header>

      {status.error && <div className="alert alert--error" role="alert">{status.error}</div>}
      {status.success && <div className="alert alert--success" role="status">{status.success}</div>}

      <form className="tform__card amb__upload" onSubmit={send}>
        <h2 className="asection">Importer un son</h2>
        <p className="field__hint">MP3, OGG, WAV, M4A, FLAC ou WebM, 25 Mo au plus. Une boucle de 1 à 3 minutes suffit : elle est rejouée sans fin.</p>
        <div className="amb__fields">
          <label className="field">
            <span className="field__label">Fichier</span>
            <input ref={fileRef} type="file" accept={ACCEPT} onChange={pick} disabled={busy} aria-label="Fichier du son d’ambiance" />
          </label>
          <label className="field">
            <span className="field__label">Nom</span>
            <input type="text" maxLength={120} value={upload.name} placeholder="ex. Pluie fine sur le fleuve"
              onChange={(e) => setUpload((u) => ({ ...u, name: e.target.value }))} disabled={busy} />
          </label>
        </div>
        <div className="tform__actions">
          {upload.progress != null && <span className="state" role="status">Envoi… {upload.progress} %</span>}
          <button type="submit" className="abtn abtn--primary" disabled={!upload.file || busy}>Importer</button>
        </div>
      </form>

      <h2 className="asection">Sons importés</h2>
      {status.loading && <p className="state">Chargement…</p>}
      {!status.loading && data.sounds.length === 0 && (
        <p className="asection__sub">Aucun son importé : toutes les expositions jouent l’ambiance par défaut.</p>
      )}
      {data.sounds.length > 0 && (
        <ul className="amb__list">
          {data.sounds.map((s) => (
            <li key={s.id} className="amb__sound">
              <div className="amb__head">
                {editing?.id === s.id ? (
                  <form className="amb__rename" onSubmit={saveName}>
                    <input type="text" maxLength={120} value={editing.name} aria-label={`Nouveau nom de « ${s.name} »`} autoFocus
                      onChange={(e) => setEditing((x) => ({ ...x, name: e.target.value }))} />
                    <button type="submit" className="abtn abtn--primary abtn--sm" disabled={!editing.name.trim()}>Enregistrer</button>
                    <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setEditing(null)}>Annuler</button>
                  </form>
                ) : (
                  <strong className="amb__name">{s.name}</strong>
                )}
                <span className="amb__meta">{size(s.bytes)} · {s.contentType.replace('audio/', '').toUpperCase()}</span>
              </div>
              <audio controls preload="none" src={mediaUrl(s.url)} className="amb__player" aria-label={`Écouter « ${s.name} »`} />
              <p className="amb__used">
                {s.collectionIds.length ? `Collections : ${collectionNames(s.collectionIds).join(', ')}` : 'Attribué à aucune collection'}
              </p>
              <div className="amb__actions">
                <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setEditing({ id: s.id, name: s.name })}>Renommer</button>
                <button type="button" className="abtn abtn--ghost abtn--sm abtn--danger-text" onClick={() => setToDelete(s)}>Supprimer</button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <h2 className="asection">Son de chaque collection</h2>
      <p className="asection__sub">« Ambiance par défaut » : le fond sonore actuel des expositions (salle, pas et murmures lointains).</p>
      <div className="ptable__wrap">
        <table className="ptable ptable--cards">
          <thead><tr><th scope="col">Collection</th><th scope="col">Son d’ambiance</th></tr></thead>
          <tbody>
            {data.collections.map((c) => (
              <tr key={c.collectionId}>
                <td>{c.name}</td>
                <td>
                  <select className="ptable__input ptable__select" value={c.soundId ?? ''} aria-label={`Son d’ambiance de « ${c.name} »`}
                    onChange={(e) => assign(c, e.target.value)}>
                    <option value="">Ambiance par défaut</option>
                    {data.sounds.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog open={Boolean(toDelete)} title={toDelete ? `Supprimer « ${toDelete.name} » ?` : ''} tone="danger"
        confirmLabel="Supprimer" busy={busy} busyLabel="Suppression…" onConfirm={remove} onCancel={() => setToDelete(null)}>
        <p>
          Le fichier sera supprimé définitivement.
          {toDelete?.collectionIds?.length ? ` ${collectionNames(toDelete.collectionIds).join(', ')} reprendr${toDelete.collectionIds.length > 1 ? 'ont' : 'a'} l’ambiance par défaut.` : ''}
        </p>
      </ConfirmDialog>
    </section>
  );
};

export default AmbientSoundsPage;
