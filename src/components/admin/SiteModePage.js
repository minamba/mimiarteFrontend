import { useEffect, useState } from 'react';
import { getAdminSiteMode, updateSiteMode } from '../../lib/api/siteModeApi';
import { getErrorMessage } from '../../lib/api/errors';
import { MODE_TEXTS, reopenText, setSiteMode } from '../../lib/hooks/useSiteMode';

const MODES = ['ouvert', 'maintenance', 'vacances', 'avant-premiere'];
const MAX_MESSAGE = 500;
const dateTimeFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// « 2026-12-24T23:00:00Z » → « 2026-12-25 » (champ date, heure locale) et inversement.
const toInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const fromInput = (value) => (value ? new Date(`${value}T09:00:00`).toISOString() : null);

// Admin · Mode du site : ouvrir, fermer pour maintenance, suspendre les commandes (vacances) ou lancer en avant-première.
const SiteModePage = () => {
  const [current, setCurrent] = useState(null);
  const [history, setHistory] = useState([]);
  const [form, setForm] = useState({ mode: 'ouvert', message: '', reopenAt: '' });
  const [status, setStatus] = useState({ loading: true, saving: false, error: null, success: null });

  const load = () => getAdminSiteMode()
    .then(({ data }) => {
      setCurrent(data.current);
      setHistory(data.history ?? []);
      setForm({ mode: data.current.mode, message: data.current.message ?? '', reopenAt: toInput(data.current.reopenAt) });
      setStatus((s) => ({ ...s, loading: false }));
    })
    .catch((e) => setStatus((s) => ({ ...s, loading: false, error: getErrorMessage(e) })));
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    setStatus((s) => ({ ...s, saving: true, error: null, success: null }));
    try {
      const { data } = await updateSiteMode({
        mode: form.mode,
        message: form.mode === 'ouvert' ? null : form.message.trim() || null,
        reopenAt: form.mode === 'ouvert' ? null : fromInput(form.reopenAt),
      });
      setSiteMode(data);   // tout le site ouvert dans ce navigateur se met à jour tout de suite
      setStatus((s) => ({ ...s, saving: false, success: `Mode « ${MODE_TEXTS[data.mode].label} » activé.` }));
      load();
    } catch (err) {
      setStatus((s) => ({ ...s, saving: false, error: getErrorMessage(err) }));
    }
  };

  if (status.loading) return <p className="state apage">Chargement du mode du site…</p>;

  const texts = MODE_TEXTS[form.mode];
  const changed = !current || form.mode !== current.mode || (form.message ?? '') !== (current.message ?? '') || form.reopenAt !== toInput(current.reopenAt);
  return (
    <section className="apage">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Mode du site</h1>
          <p className="apage__sub">
            Mode actuel : <strong>{MODE_TEXTS[current?.mode ?? 'ouvert'].label}</strong>
            {current?.changedAt ? ` depuis le ${dateTimeFmt.format(new Date(current.changedAt))}` : ''}.
            Le changement est visible par les visiteurs en moins de 2 minutes.
          </p>
        </div>
      </header>

      {status.error && <div className="alert alert--error" role="alert">{status.error}</div>}
      {status.success && <div className="alert alert--success" role="status">{status.success}</div>}

      <form className="tform" onSubmit={save}>
        <fieldset className="tform__card">
          <legend>Choisir le mode</legend>
          <div className="modes" role="radiogroup" aria-label="Mode du site">
            {MODES.map((m) => (
              <label key={m} className={`modecard ${form.mode === m ? 'is-selected' : ''} modecard--${m}`}>
                <input type="radio" name="mode" value={m} checked={form.mode === m}
                  onChange={() => setForm((f) => ({ ...f, mode: m }))} />
                <span className="modecard__title">{MODE_TEXTS[m].label}{current?.mode === m && <span className="tag tag--online">actuel</span>}</span>
                <span className="modecard__hint">{MODE_TEXTS[m].hint}</span>
                <span className="modecard__buy">{m === 'ouvert' ? 'Commandes ouvertes' : 'Commandes fermées'}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {form.mode !== 'ouvert' && (
          <fieldset className="tform__card">
            <legend>Message aux visiteurs</legend>
            <label className="field">
              <span className="field__label">Message <small>(facultatif)</small></span>
              <textarea rows={3} maxLength={MAX_MESSAGE} value={form.message} placeholder={texts.banner}
                onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} />
              <span className="field__hint">{form.message.length} / {MAX_MESSAGE} · Laissez vide pour le texte proposé.</span>
            </label>
            <label className="field">
              <span className="field__label">Date de réouverture <small>(facultative)</small></span>
              <input type="date" value={form.reopenAt} onChange={(e) => setForm((f) => ({ ...f, reopenAt: e.target.value }))} />
            </label>
            <p className="field__label">Aperçu</p>
            {form.mode === 'maintenance' ? (
              <div className="modepreview modepreview--maintenance">
                <strong>Bientôt de retour.</strong>
                <span>{form.message.trim() || 'Nous préparons de nouvelles œuvres et quelques améliorations. Revenez très vite.'}</span>
                {form.reopenAt && <span>{reopenText(fromInput(form.reopenAt))}</span>}
              </div>
            ) : (
              <div className="sitebanner sitebanner--preview">
                <span>{form.message.trim() || texts.banner}</span>
                {form.reopenAt && <span className="sitebanner__date"> {reopenText(fromInput(form.reopenAt))}</span>}
              </div>
            )}
          </fieldset>
        )}

        <div className="tform__actions">
          <button type="submit" className={`abtn abtn--primary ${status.saving ? 'is-busy' : ''}`} disabled={status.saving || !changed}>
            {status.saving ? 'Enregistrement…' : 'Appliquer ce mode'}
          </button>
        </div>
      </form>

      {history.length > 0 && (
        <section className="tform__card modehistory">
          <h2 className="cdetail__title">Historique</h2>
          <ul>
            {history.map((h) => (
              <li key={h.id}>
                <strong>{MODE_TEXTS[h.mode]?.label ?? h.mode}</strong>
                <span className="muted"> · {dateTimeFmt.format(new Date(h.changedAt))}{h.changedBy ? ` · ${h.changedBy}` : ''}</span>
                {h.message && <span className="modehistory__msg">« {h.message} »</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
};

export default SiteModePage;
