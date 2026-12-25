import { useEffect, useState } from 'react';
import { getAdminSiteMode, updateSiteMode, updateWaitingRoom } from '../../lib/api/siteModeApi';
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

const MAX_SEATS = 100000;
const numberFmt = new Intl.NumberFormat('fr-FR');

// Salle d'attente : nombre de visiteurs acceptés en même temps ; au-delà, file d'attente avec le rang de chacun.
// Les compteurs (sur le site / en file) sont relus toutes les 15 s.
const WaitingRoomCard = ({ initial, onSaved }) => {
  const [room, setRoom] = useState(initial);
  const [form, setForm] = useState({ enabled: initial.enabled, capacity: String(initial.capacity) });
  const [status, setStatus] = useState({ saving: false, error: null, success: null });

  useEffect(() => {
    const timer = setInterval(() => {
      getAdminSiteMode().then(({ data }) => data.waitingRoom && setRoom(data.waitingRoom)).catch(() => {});
    }, 15000);
    return () => clearInterval(timer);
  }, []);

  const seats = Number(form.capacity);
  const valid = Number.isInteger(seats) && seats >= 1 && seats <= MAX_SEATS;
  const changed = form.enabled !== room.enabled || seats !== room.capacity;

  const save = async (e) => {
    e.preventDefault();
    setStatus({ saving: true, error: null, success: null });
    try {
      const { data } = await updateWaitingRoom({ enabled: form.enabled, capacity: seats });
      setRoom(data);
      setStatus({ saving: false, error: null, success: data.enabled
        ? `Salle d’attente allumée : ${numberFmt.format(data.capacity)} visiteurs en même temps au plus.`
        : 'Salle d’attente éteinte : tout le monde entre.' });
      onSaved?.();
    } catch (err) {
      setStatus({ saving: false, error: getErrorMessage(err), success: null });
    }
  };

  return (
    <form className="tform waitroom-admin" onSubmit={save}>
      <fieldset className="tform__card">
        <legend>Salle d’attente (forte affluence)</legend>
        <p className="field__hint">
          Au-delà du nombre de places, les nouveaux visiteurs voient leur rang dans une file d’attente et entrent tout seuls
          dès qu’une place se libère (premier arrivé, premier entré). Une place se libère environ 1 min 30 après le départ
          d’un visiteur. Un visiteur déjà entré qui revient dans les 30 minutes (paiement, onglet en veille) ne refait pas la queue.
          L’équipe connectée n’attend jamais.
        </p>
        <div className="waitroom-admin__stats" role="status">
          <span><strong>{numberFmt.format(room.active)}</strong> sur le site</span>
          <span><strong>{numberFmt.format(room.waiting)}</strong> en file d’attente</span>
          <span className={`tag ${room.enabled ? 'tag--online' : ''}`}>{room.enabled ? 'Allumée' : 'Éteinte'}</span>
        </div>
        {status.error && <div className="alert alert--error" role="alert">{status.error}</div>}
        {status.success && <div className="alert alert--success" role="status">{status.success}</div>}
        <label className="field field--check">
          <input type="checkbox" checked={form.enabled} onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))} />
          <span>Allumer la salle d’attente</span>
        </label>
        <label className="field">
          <span className="field__label">Nombre de places <small>(visiteurs en même temps)</small></span>
          <input inputMode="numeric" value={form.capacity} style={{ maxWidth: '12rem' }}
            onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value.replace(/\D/g, '') }))} />
          <span className="field__hint">
            Entre 1 et {numberFmt.format(MAX_SEATS)}. Baisser ce nombre ne met personne dehors : le plafond se fait sentir à
            mesure que les visiteurs partent. Sans test de charge, 300 est un point de départ prudent.
          </span>
        </label>
        <div className="tform__actions">
          <button type="submit" className={`abtn abtn--primary ${status.saving ? 'is-busy' : ''}`} disabled={status.saving || !valid || !changed}>
            {status.saving ? 'Enregistrement…' : 'Enregistrer la salle d’attente'}
          </button>
        </div>
      </fieldset>
    </form>
  );
};

// Admin · Mode du site : ouvrir, fermer pour maintenance, suspendre les commandes (vacances) ou lancer en avant-première.
const SiteModePage = () => {
  const [current, setCurrent] = useState(null);
  const [history, setHistory] = useState([]);
  const [waitingRoom, setWaitingRoom] = useState(null);
  const [form, setForm] = useState({ mode: 'ouvert', message: '', reopenAt: '' });
  const [status, setStatus] = useState({ loading: true, saving: false, error: null, success: null });

  const load = () => getAdminSiteMode()
    .then(({ data }) => {
      setCurrent(data.current);
      setHistory(data.history ?? []);
      if (data.waitingRoom) setWaitingRoom(data.waitingRoom);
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

      {waitingRoom && <WaitingRoomCard initial={waitingRoom} onSaved={load} />}

      {history.length > 0 && (
        <section className="tform__card modehistory">
          <h2 className="cdetail__title">Historique</h2>
          <ul>
            {history.map((h) => (
              <li key={h.id}>
                <strong>{MODE_TEXTS[h.mode]?.label ?? h.mode}</strong>
                <span className="muted"> · {dateTimeFmt.format(new Date(h.changedAt))}{h.changedBy ? ` · ${h.changedBy}` : ''}</span>
                {h.waitingRoomEnabled && <span className="muted"> · salle d’attente : {numberFmt.format(h.waitingRoomCapacity)} places</span>}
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
