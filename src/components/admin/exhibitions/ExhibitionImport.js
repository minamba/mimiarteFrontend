import { useRef, useState } from 'react';
import { MAX_IMPORT_BYTES, importExhibition } from '../../../lib/api/exhibitionApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { checkImportFile } from './exhibitionFormat';

// Lecture du fichier (File.text n'existe pas partout, ni dans jsdom) : FileReader en repli.
const readText = (file) => (typeof file.text === 'function'
  ? file.text()
  : new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  }));

// Importer le JSON d'une exposition (fichier de Zakariya). Pas d'édition du JSON brut.
const ExhibitionImport = ({ onImported }) => {
  const inputRef = useRef(null);
  const [status, setStatus] = useState({ busy: false, error: null, success: null });

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const problem = checkImportFile(file, MAX_IMPORT_BYTES);
    if (problem) {
      setStatus({ busy: false, error: problem, success: null });
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    setStatus({ busy: true, error: null, success: null });
    try {
      let json;
      try { json = JSON.parse(await readText(file)); } catch { throw new Error('Fichier illisible : ce n’est pas un JSON valide.'); }
      const { data } = await importExhibition(json);
      const code = data?.exhibition?.code ?? '';
      setStatus({
        busy: false,
        error: null,
        success: data?.created
          ? `Exposition ${code} importée en brouillon.`
          : `Exposition ${code} : configuration mise à jour, état inchangé.`,
      });
      onImported?.(data);
    } catch (err) {
      setStatus({ busy: false, error: err?.response ? getErrorMessage(err) : err.message, success: null });
    } finally {
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <fieldset className="tform__card">
      <legend>Importer un JSON</legend>
      <p className="field__hint">
        Choisis un fichier JSON d’exposition de 1 Mo maximum. Une nouvelle exposition est importée en brouillon,
        même si sa collection d’origine est absente. Tu peux ensuite la choisir dans le tableau Collections.
        Réimporter le même code conserve l’état et le rattachement actuels.
      </p>
      {status.error && <div className="alert alert--error" role="alert">{status.error}</div>}
      {status.success && <div className="alert alert--success" role="status">{status.success}</div>}
      <label className="field">
        <span className="field__label">Fichier JSON</span>
        <input ref={inputRef} type="file" accept=".json,application/json" disabled={status.busy} onChange={onFile}
          aria-label="Fichier JSON de l’exposition" />
      </label>
      {status.busy && <p className="state">Import en cours…</p>}
    </fieldset>
  );
};

export default ExhibitionImport;
