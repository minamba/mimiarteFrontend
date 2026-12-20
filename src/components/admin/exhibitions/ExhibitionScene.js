import { useRef, useState } from 'react';
import { clearExhibitionScene, MAX_SCENE_BYTES, uploadExhibitionScene } from '../../../lib/api/exhibitionApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { PAVILION_FILE, PAVILION_URL } from '../../exhibition/engine/pavilion';

// Décor GLB d'une exposition (E4) : envoi du fichier (validé par le serveur, stocké sous son sha256) ou retour au décor
// procédural. Rien n'est publié : l'état de l'exposition ne change pas.
const ExhibitionScene = ({ exhibition, onChanged }) => {
  const inputRef = useRef(null);
  const [status, setStatus] = useState({ busy: false, error: null, success: null, warnings: [] });

  const run = async (call, success) => {
    setStatus({ busy: true, error: null, success: null, warnings: [] });
    try {
      const { data } = await call();
      setStatus({ busy: false, error: null, success: success(data), warnings: data?.warnings ?? [] });
      onChanged?.(data?.exhibition ?? data);
    } catch (err) {
      setStatus({ busy: false, error: getErrorMessage(err), success: null, warnings: [] });
    } finally {
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const upload = (file) => {
    if (file.size > MAX_SCENE_BYTES) {
      setStatus({ busy: false, error: 'Scène trop lourde : 10 Mo au plus.', success: null, warnings: [] });
      return;
    }
    run(() => uploadExhibitionScene(exhibition.id, file),
      (d) => `Scène GLB enregistrée (${(d.bytes / 1024 / 1024).toFixed(2)} Mo, empreinte ${d.sha256.slice(0, 12)}).`);
  };

  const usePavilion = () => run(async () => {
    const response = await fetch(PAVILION_URL);
    if (!response.ok) throw new Error('Le fichier du Pavillon de chêne est indisponible.');
    const blob = await response.blob();
    return uploadExhibitionScene(exhibition.id, new File([blob], PAVILION_FILE, { type: 'model/gltf-binary' }));
  }, () => 'Pavillon de chêne installé.');

  return (
    <fieldset className="tform__card">
      <legend>Décor 3D (GLB)</legend>
      <p className="field__hint">
        Fichier .glb exporté de Blender (conventions du GLB d’exposition), 10 Mo au plus. Décor actuel :
        {' '}{exhibition.sceneKind === 'Glb' ? `GLB (${exhibition.sceneUrl})` : 'procédural'}.
      </p>
      {status.error && <div className="alert alert--error" role="alert">{status.error}</div>}
      {status.success && <div className="alert alert--success" role="status">{status.success}</div>}
      {status.warnings.length > 0 && <ul className="field__hint">{status.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
      <label className="field">
        <span className="field__label">Fichier GLB</span>
        <input ref={inputRef} type="file" accept=".glb,model/gltf-binary" disabled={status.busy}
          onChange={(e) => { if (e.target.files?.[0]) upload(e.target.files[0]); }}
          aria-label="Fichier GLB du décor" />
      </label>
      <button type="button" className="abtn" disabled={status.busy} onClick={usePavilion}>
        Utiliser le pavillon de chêne
      </button>
      {exhibition.sceneKind === 'Glb' && (
        <button type="button" className="abtn" disabled={status.busy}
          onClick={() => run(() => clearExhibitionScene(exhibition.id), () => 'Retour au décor procédural (fichier gardé).')}>
          Revenir au décor procédural
        </button>
      )}
      {status.busy && <p className="state">Envoi en cours…</p>}
    </fieldset>
  );
};

export default ExhibitionScene;
