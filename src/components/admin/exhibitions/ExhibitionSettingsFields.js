import { defaultText, editableParameters, optionKey } from './exhibitionFormat';

// Les réglages d'exposition (plaster, wood, floor, artLightTemperature_K, timeOfDay, capacityMode, featuredArtwork) :
// UNIQUEMENT des listes fermées lues dans le JSON (parameters renvoyés par le serveur), jamais de saisie libre.
// artworks : œuvres PUBLIÉES de la collection (null : pas de collection, l'œuvre signature n'est pas réglable).
const ExhibitionSettingsFields = ({ parameters, form, onChange, artworks, disabled = false, artworksHint = null }) => {
  const fields = editableParameters(parameters);
  if (fields.length === 0) return <p className="field__hint">Aucun réglage n’est proposé par le JSON de cette exposition.</p>;

  return fields.map((p) => {
    const id = `expo-setting-${p.key}`;
    if (p.kind === 'artwork') {
      return (
        <div key={p.key} className="field">
          <label className="field__label" htmlFor={id}>{p.label || p.key}</label>
          <select id={id} value={form[p.key] ?? ''} disabled={disabled || !artworks}
            onChange={(e) => onChange(p.key, e.target.value)}>
            <option value="">{defaultText(p)}</option>
            {(artworks ?? []).map((a) => <option key={a.id} value={String(a.id)}>{a.title || a.slug || `Œuvre ${a.id}`}</option>)}
          </select>
          {!artworks && <span className="field__hint">{artworksHint ?? 'Rattachez d’abord l’exposition à une collection.'}</span>}
        </div>
      );
    }
    return (
      <label key={p.key} className="field" htmlFor={id}>
        <span className="field__label">{p.label || p.key}</span>
        <select id={id} value={form[p.key] ?? ''} disabled={disabled} onChange={(e) => onChange(p.key, e.target.value)}>
          <option value="">{defaultText(p)}</option>
          {p.allowed.map((v) => <option key={optionKey(v)} value={optionKey(v)}>{optionKey(v)}</option>)}
        </select>
      </label>
    );
  });
};

export default ExhibitionSettingsFields;
