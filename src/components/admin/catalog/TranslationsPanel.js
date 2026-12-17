import { useCallback, useEffect, useState } from 'react';
import { getTranslations, retranslate, saveTranslation } from '../../../lib/api/translationApi';
import { getErrorMessage } from '../../../lib/api/errors';

const FIELD_LABELS = { title: 'Titre', name: 'Nom', description: 'Description', alt: 'Texte de l’image', technique: 'Technique' };
const FLAGS = { en: 'EN', de: 'DE', es: 'ES', it: 'IT', ar: 'AR', zh: '中文' };

// Traductions automatiques (en, de, es, it, ar, zh) d'une œuvre ou d'une collection : lecture, correction à la main,
// retraduction. Une correction est gardée tant que le texte français ne change pas.
const TranslationsPanel = ({ kind, id, refreshKey }) => {
  const [data, setData] = useState(null);
  const [lang, setLang] = useState('en');
  const [drafts, setDrafts] = useState({});
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(() => {
    if (!id) return;
    getTranslations(kind, id).then(({ data: d }) => { setData(d); setDrafts({}); }).catch((e) => setNotice({ type: 'error', text: getErrorMessage(e) }));
  }, [kind, id]);
  useEffect(load, [load, refreshKey]);

  if (!id || !data) return null;
  const current = data.languages.find((l) => l.lang === lang);
  const missing = data.languages.reduce((n, l) => n + l.fields.filter((f) => !f.value).length, 0);

  const save = async (field) => {
    setBusy(field);
    setNotice(null);
    try {
      await saveTranslation(kind, id, lang, field, drafts[field]);
      setNotice({ type: 'success', text: 'Traduction enregistrée.' });
      load();
    } catch (e) {
      setNotice({ type: 'error', text: getErrorMessage(e) });
    } finally {
      setBusy(null);
    }
  };

  const redo = async () => {
    setBusy('all');
    setNotice(null);
    try {
      const { data: r } = await retranslate(kind, id);
      setNotice({ type: 'success', text: `${r.translated} texte(s) retraduit(s).` });
      load();
    } catch (e) {
      setNotice({ type: 'error', text: getErrorMessage(e) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <fieldset className="tform__card trpanel">
      <legend>Traductions</legend>
      <p className="field__hint">
        {kind === 'artwork' && !data.published
          ? 'L’œuvre sera traduite automatiquement dans les 6 langues à sa mise en ligne.'
          : missing > 0
            ? 'Traduction automatique en cours (quelques secondes à une minute après l’enregistrement). Rechargez pour voir le résultat.'
            : 'Traduit automatiquement à chaque modification du texte français. Vous pouvez corriger une traduction : elle est gardée tant que le français ne change pas.'}
      </p>
      <div className="trpanel__tabs" role="tablist" aria-label="Langue">
        {data.languages.map((l) => (
          <button key={l.lang} type="button" role="tab" aria-selected={l.lang === lang} className={l.lang === lang ? 'is-active' : ''}
            onClick={() => { setLang(l.lang); setDrafts({}); }} title={l.name}>
            {FLAGS[l.lang]}{l.fields.some((f) => !f.value || f.outdated) ? ' •' : ''}
          </button>
        ))}
      </div>
      {current && current.fields.map((f) => {
        const value = drafts[f.field] ?? f.value ?? '';
        const long = f.field === 'description';
        return (
          <label key={f.field} className="field trpanel__field">
            <span>
              {FIELD_LABELS[f.field] ?? f.field}
              {f.manual && <small className="tag">corrigée à la main</small>}
              {f.outdated && <small className="tag tag--draft">français modifié : retraduction à venir</small>}
            </span>
            <small className="trpanel__source">Français : {data.source[f.field]}</small>
            {long
              ? <textarea rows={4} value={value} dir={lang === 'ar' ? 'rtl' : 'ltr'} placeholder="Pas encore traduit"
                  onChange={(e) => setDrafts((d) => ({ ...d, [f.field]: e.target.value }))} />
              : <input value={value} dir={lang === 'ar' ? 'rtl' : 'ltr'} placeholder="Pas encore traduit"
                  onChange={(e) => setDrafts((d) => ({ ...d, [f.field]: e.target.value }))} />}
            {drafts[f.field] != null && drafts[f.field] !== (f.value ?? '') && (
              <button type="button" className="abtn abtn--ghost abtn--sm" disabled={busy === f.field || !drafts[f.field].trim()} onClick={() => save(f.field)}>
                {busy === f.field ? 'Enregistrement…' : 'Enregistrer cette traduction'}
              </button>
            )}
          </label>
        );
      })}
      {notice && <p className={`alert alert--${notice.type}`} role="status">{notice.text}</p>}
      <div className="trpanel__actions">
        <button type="button" className="abtn abtn--ghost abtn--sm" onClick={load}>Recharger</button>
        <button type="button" className="abtn abtn--ghost abtn--sm" disabled={busy === 'all' || (kind === 'artwork' && !data.published)} onClick={redo}>
          {busy === 'all' ? 'Traduction…' : 'Tout retraduire'}
        </button>
      </div>
    </fieldset>
  );
};

export default TranslationsPanel;
