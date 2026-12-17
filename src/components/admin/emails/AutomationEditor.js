import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addEmailPiece, createEmailTemplate, deleteEmailPiece, getEmailTemplate, previewEmailAutomation, saveEmailAutomation,
  sendEmailAutomationTest, updateEmailTemplate,
} from '../../../lib/api/emailAdminApi';
import { getErrorMessage } from '../../../lib/api/errors';
import EmailPreview from './EmailPreview';
import FullHtmlField from './FullHtmlField';
import { formatDateTime, fullHtmlProblem, insertAt, piecesKb } from './emailRules';
import {
  DELAY_UNITS, FREQUENCIES, MONTH_DAYS, PURPOSES, WEEK_DAYS, automationPayload, automationProblem, describeAutomation,
} from './automationRules';

// fullHtml / isFullHtml : le mode « HTML complet » (School IA) — le HTML est gardé à côté du texte.
const EMPTY = { name: '', description: '', theme: '', subject: '', title: '', body: '', fullHtml: '', isFullHtml: false };
const AUTOSAVE_MS = 1200;

const contentOf = (t) => ({
  name: t.name ?? '', description: t.description ?? '', theme: t.theme ?? '', subject: t.subject ?? '', title: t.title ?? '', body: t.body ?? '',
  fullHtml: t.fullHtml ?? '', isFullHtml: t.isFullHtml === true,
});

/** Le contenu jugé par les règles : le HTML complet si sa case est cochée (sans titre), sinon le texte. */
const effective = (f) => (f.isFullHtml
  ? { subject: f.subject, title: '', body: f.fullHtml, isFullHtml: true }
  : { subject: f.subject, title: f.title, body: f.body, isFullHtml: false });

const scheduleOf = (a) => ({
  active: Boolean(a?.active),
  purpose: a?.purpose ?? 'service',
  forcedPurpose: a?.forcedPurpose ?? null,
  trigger: a?.trigger ?? '',
  delayValue: a?.delayValue ?? 0,
  delayUnit: a?.delayUnit ?? 'jours',
  sendHour: a?.sendHour ?? '',
  frequency: a?.frequency ?? 'mois',
  weekDay: a?.weekDay ?? 1,
  monthDay: a?.monthDay ?? 1,
  segments: Array.isArray(a?.segments) ? a.segments : [],
});

/**
 * UN COURRIEL AUTOMATIQUE, CONTENU ET PROGRAMMATION (repris de School IA : la liste « Automatique » de « Message de
 * diffusion », trois cartes — le courriel automatique, le courriel, la programmation — et une barre d'actions).
 *
 * LE CONTENU S'ENREGISTRE TOUT SEUL, un instant après la frappe. LA PROGRAMMATION A SON BOUTON : une heure se règle en
 * plusieurs retouches, et un envoi ne doit pas se reprogrammer à chaque chiffre tapé ; L'INTERRUPTEUR, lui, agit tout de
 * suite (allumer ou éteindre est un geste net).
 *
 * « Nouveau message » dans la liste « Automatique » ouvre la création : le courriel naît ÉTEINT, et se programme une fois
 * créé. Il ne s'envoie jamais d'ici : il part tout seul, selon sa programmation.
 */
const AutomationEditor = ({ templateId, creating, settings, onChanged, onCreated }) => {
  const [template, setTemplate] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [schedule, setSchedule] = useState(scheduleOf(null));
  const [saveState, setSaveState] = useState('idle');   // idle | dirty | saving | saved | error
  const [scheduleState, setScheduleState] = useState(null);   // null | dirty | saving | saved
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [busy, setBusy] = useState(null);
  const [preview, setPreview] = useState(null);
  const bodyRef = useRef(null);
  const pending = useRef(null);

  const triggers = settings?.automation?.triggers ?? [];
  const themes = settings?.automation?.themes ?? [];
  const segments = settings?.segments ?? [];
  const system = Boolean(template?.system);
  const automation = template?.automation;

  // Un autre courriel choisi : ses propres champs.
  useEffect(() => {
    let alive = true;
    setError(null); setSuccess(null); setScheduleState(null);
    if (!templateId) {
      setTemplate(null); setForm(EMPTY); setSchedule(scheduleOf(null)); setSaveState('idle');
      return undefined;
    }
    getEmailTemplate(templateId)
      .then(({ data }) => {
        if (!alive) return;
        setTemplate(data);
        setForm(contentOf(data));
        setSchedule(scheduleOf(data.automation));
        setSaveState('saved');
      })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); });
    return () => { alive = false; };
  }, [templateId]);

  const save = useCallback(async () => {
    if (!template) return null;
    setSaveState('saving');
    try {
      const { data } = await updateEmailTemplate(template.id, form);
      pending.current = null;
      setTemplate((t) => ({ ...t, ...data, automation: t?.automation ?? data.automation }));
      setSaveState('saved');
      onChanged?.();
      return data;
    } catch (e) {
      setSaveState('error');
      throw e;
    }
  }, [template, form, onChanged]);

  // ENREGISTREMENT AUTOMATIQUE, un instant après la frappe.
  useEffect(() => {
    if (!template || saveState !== 'dirty') return undefined;
    const t = setTimeout(() => { save().catch((e) => setError(getErrorMessage(e))); }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [template, saveState, save]);

  // Quitter ce courriel pendant la pause de frappe ne perd pas la dernière phrase.
  const latest = useRef({ template, form, saveState });
  latest.current = { template, form, saveState };
  useEffect(() => () => {
    const { template: t, form: f, saveState: s } = latest.current;
    if (t && s === 'dirty') updateEmailTemplate(t.id, f).catch(() => {});
  }, [templateId]);

  const set = (key) => (e) => {
    const value = e.target.value;
    setForm((f) => ({ ...f, [key]: value }));
    if (template) setSaveState('dirty');
  };

  /** LA CASE « HTML COMPLET » : bascule le champ ; le texte et le HTML restent tous les deux. */
  const toggleFullHtml = (on) => {
    setForm((f) => ({ ...f, isFullHtml: on }));
    if (template) setSaveState('dirty');
  };

  const setFullHtml = (value) => {
    setForm((f) => ({ ...f, fullHtml: value }));
    if (template) setSaveState('dirty');
  };

  const insert = (text) => {
    const el = bodyRef.current;
    const start = el?.selectionStart ?? form.body.length;
    const end = el?.selectionEnd ?? form.body.length;
    const next = insertAt(form.body, start, end, text);
    setForm((f) => ({ ...f, body: next.value }));
    if (template) setSaveState('dirty');
    requestAnimationFrame(() => { if (el) { el.focus(); el.setSelectionRange(next.caret, next.caret); } });
  };

  const ensureSaved = async () => {
    if (template && (saveState === 'dirty' || saveState === 'error')) await save();
  };

  const create = async () => {
    setError(null);
    setBusy('create');
    try {
      const { data } = await createEmailTemplate({ ...form, nature: 'automatique' });
      onCreated?.(data.id);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const change = (patch) => {
    setSchedule((s) => ({ ...s, ...patch }));
    setScheduleState('dirty');
  };

  const saveSchedule = async (next) => {
    const problem = automationProblem({ settings: next, ...effective(form), system });
    if (problem) { setError(problem); return; }
    setError(null); setSuccess(null);
    setScheduleState('saving');
    try {
      await ensureSaved();
      const { data } = await saveEmailAutomation(template.id, automationPayload(next));
      setTemplate((t) => ({ ...t, automation: data.automation }));
      setSchedule(scheduleOf(data.automation));
      setScheduleState('saved');
      onChanged?.();
    } catch (e) {
      setScheduleState('dirty');
      setError(getErrorMessage(e));
    }
  };

  const showPreview = async () => {
    setError(null);
    setBusy('preview');
    try {
      await ensureSaved();
      const { data } = await previewEmailAutomation(template.id);
      setPreview(data);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const sendTest = async () => {
    setError(null); setSuccess(null);
    setBusy('test');
    try {
      await ensureSaved();
      const { data } = await sendEmailAutomationTest(template.id);
      setSuccess(data.redirected
        ? `Test envoyé à la boîte de test (${data.sentTo}) — développement : aucun vrai client ne reçoit d’e-mail.`
        : `Test envoyé à ${data.sentTo}.`);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const addPieces = async (kind, files) => {
    if (!files?.length || !template) return;
    setError(null);
    setBusy('piece');
    try {
      for (const file of files) await addEmailPiece(template.id, kind, file);   // eslint-disable-line no-await-in-loop
      const { data } = await getEmailTemplate(template.id);
      setTemplate((t) => ({ ...t, pieces: data.pieces }));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const removePiece = async (piece) => {
    try {
      await deleteEmailPiece(template.id, piece.id);
      const { data } = await getEmailTemplate(template.id);
      setTemplate((t) => ({ ...t, pieces: data.pieces }));
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  if (!creating && templateId && !template) {
    return <div className="mails__main">{error ? <div className="alert alert--error" role="alert">{error}</div> : <p className="muted">Chargement…</p>}</div>;
  }

  const trigger = triggers.find((t) => t.code === schedule.trigger);
  const forced = system ? 'service' : (trigger?.forcedPurpose ?? null);
  const purpose = forced ?? schedule.purpose;
  const scheduled = schedule.trigger === 'programme';
  const ready = form.subject.trim().length > 0 && (form.isFullHtml ? form.fullHtml : form.body).trim().length > 0;
  // HTML complet : taille, et un courriel COMMERCIAL porte {{lien_desinscription}} dans sa maquette (même règle que le serveur).
  const htmlProblem = form.isFullHtml && form.fullHtml.trim()
    ? fullHtmlProblem({ ...form, commercial: purpose === 'commercial' }) : null;
  const images = (template?.pieces ?? []).filter((p) => p.kind === 'image');
  const documents = (template?.pieces ?? []).filter((p) => p.kind === 'document');
  const stats = automation?.stats;
  const liveProblem = template ? automationProblem({ settings: { ...schedule, forcedPurpose: forced }, ...effective(form), system }) : null;

  return (
    <div className="mails__main auto">
      {error && <div className="alert alert--error" role="alert">{error}</div>}
      {success && <div className="alert alert--success" role="status">{success}</div>}

      {settings && (
        <div className="mails__sender">
          <span className="mails__sender-label">Envoyé depuis</span>
          <strong>{settings.sender?.name} · {settings.sender?.address || '—'}</strong>
          <span className="tag">Sans signature (adresse qui ne reçoit pas de réponse)</span>
          {settings.devRedirect && <span className="tag tag--gold">Développement : tout part vers {settings.devRedirect}</span>}
          {settings.automation?.enabled === false && (
            <p className="alert alert--warn">Le moteur des courriels automatiques est coupé sur le serveur (Emails:Automations:Enabled) : rien ne part.</p>
          )}
        </div>
      )}

      {template && (
        <p className="mails__saved muted" aria-live="polite">
          Courriel automatique « {template.name} » —{' '}
          {{ dirty: 'modifications non enregistrées', saving: 'enregistrement…', saved: 'enregistré', error: 'non enregistré (erreur)' }[saveState] ?? ''}
        </p>
      )}

      {creating && (
        <p className="auto__note"><strong>Nouveau courriel automatique.</strong> Une fois créé, choisissez quand il part et à qui, dans « 3 · La programmation ». Il naît éteint.</p>
      )}

      <fieldset className="tform__card">
        <legend>1 · Le courriel automatique</legend>
        <label className="field">
          <span className="field__label">Nom du courriel automatique</span>
          <input value={form.name} maxLength={120} onChange={set('name')} placeholder="Demande d’avis après la livraison" />
        </label>
        <label className="field">
          <span className="field__label">Description</span>
          <textarea rows={2} maxLength={500} value={form.description} onChange={set('description')} placeholder="À quoi sert ce courriel, en une ou deux phrases." />
        </label>
        <label className="field">
          <span className="field__label">Catégorie</span>
          <input value={form.theme} maxLength={60} list="auto-themes" onChange={set('theme')} placeholder="Choisir ou écrire une catégorie (vide : « Autres »)" />
          <datalist id="auto-themes">{themes.map((t) => <option key={t} value={t} />)}</datalist>
        </label>
      </fieldset>

      <fieldset className="tform__card">
        <legend>2 · Le courriel</legend>
        <label className="field">
          <span className="field__label">Objet</span>
          <input value={form.subject} maxLength={150} onChange={set('subject')} />
          <span className="field__hint">C’est la seule ligne que le client lit avant de décider d’ouvrir.</span>
        </label>
        {/* LE MODE « HTML COMPLET » : pas pour un e-mail de commande, dont le récapitulatif est ajouté par le serveur dans le gabarit. */}
        {!system && (
          <FullHtmlField
            id="auto-html"
            checked={form.isFullHtml}
            onToggle={toggleFullHtml}
            html={form.fullHtml}
            onHtmlChange={setFullHtml}
            variables={template?.variables ?? []}
            mode="automatique"
            commercial={purpose === 'commercial'}
            problem={htmlProblem}
          />
        )}
        {!form.isFullHtml && (
        <>
        <label className="field">
          <span className="field__label">Titre affiché dans l’e-mail <small>(facultatif)</small></span>
          <input value={form.title} maxLength={150} onChange={set('title')} placeholder="(identique à l’objet si vous le laissez vide)" />
        </label>
        <div className="field">
          <label className="field__label" htmlFor="auto-body">Message</label>
          <textarea id="auto-body" ref={bodyRef} rows={12} value={form.body} onChange={set('body')}
            placeholder={'Bonjour {{prenom}},\n\nUne ligne vide sépare deux paragraphes.'} />
          <span className="field__hint">
            Une ligne vide crée un paragraphe. <strong>**Ainsi**</strong> devient du gras. Pour un bouton, seul dans son paragraphe :
            <strong> [[Voir ma commande]]({'{{lien_suivi}}'})</strong>. Aucune signature : ce courriel part de no-reply@.
          </span>
        </div>
        {template?.variables?.length > 0 && (
          <div className="auto__vars">{/* (mode texte ; en HTML complet, les pastilles sont sous le champ HTML) */}
            <p className="field__hint"><strong>Remplies automatiquement à l’envoi</strong>, pour chaque client — rien à saisir. Cliquez pour en insérer une :</p>
            <ul>
              {template.variables.map((v) => (
                <li key={v.key}>
                  <button type="button" className="abtn abtn--ghost abtn--sm"
                    disabled={v.key === 'lien_desinscription' && purpose !== 'commercial'}
                    aria-label={`Insérer {{${v.key}}} : ${v.label}`} onClick={() => insert(`{{${v.key}}}`)}>{`{{${v.key}}}`}</button>
                  <span className="muted">{v.label}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        </>
        )}
        {template?.recap && <p className="auto__recap">{template.recap}</p>}

        {template && (
          <div className="mails__pieces">
            {!form.isFullHtml && (
            <div>
              <p className="field__label">Images dans le message</p>
              {images.length === 0 && <p className="muted">Aucune image. Ajoutez-en une, puis « Insérer ici » la place au curseur.</p>}
              <ul>
                {images.map((p, i) => (
                  <li key={p.id}>
                    <span>{i + 1}. {p.fileName}</span>
                    <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => insert(`[image:${i + 1}]`)}>Insérer ici</button>
                    <button type="button" className="abtn abtn--danger-text abtn--sm" onClick={() => removePiece(p)}>Retirer</button>
                  </li>
                ))}
              </ul>
              <label className="abtn abtn--ghost abtn--sm mails__file">
                + Ajouter une image
                <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden
                  onChange={(e) => { addPieces('image', [...e.target.files]); e.target.value = ''; }} />
              </label>
            </div>
            )}
            <div>
              <p className="field__label">Documents joints</p>
              {documents.length === 0 && <p className="muted">Aucun document.</p>}
              <ul>
                {documents.map((p) => (
                  <li key={p.id}>
                    <span>{p.fileName}</span>
                    <button type="button" className="abtn abtn--danger-text abtn--sm" onClick={() => removePiece(p)}>Retirer</button>
                  </li>
                ))}
              </ul>
              <label className="abtn abtn--ghost abtn--sm mails__file">
                + Joindre un document
                <input type="file" multiple hidden onChange={(e) => { addPieces('document', [...e.target.files]); e.target.value = ''; }} />
              </label>
            </div>
            <p className="field__hint">Poids total des pièces : <strong>{piecesKb(template.pieces).toLocaleString('fr-FR')} Ko</strong>.</p>
          </div>
        )}
      </fieldset>

      <fieldset className="tform__card">
        <legend>3 · La programmation</legend>
        {!template && <p className="muted">Créez d’abord le courriel avec le bouton du bas : vous choisirez ensuite ici quand il part, à qui, et vous l’activerez.</p>}

        {template && system && (
          <div className="auto__switch-row">
            <label className="auto__switch">
              <input type="checkbox" role="switch" checked={schedule.active} disabled={scheduleState === 'saving'}
                onChange={(e) => saveSchedule({ ...schedule, active: e.target.checked })} />
              <span><strong>Utiliser ce texte</strong></span>
            </label>
            <p className="field__hint">
              {schedule.active
                ? 'Activé : ce texte part à chaque commande concernée, avec le récapitulatif ajouté dessous.'
                : 'Désactivé : l’e-mail d’origine part, inchangé. Un e-mail de commande ne peut jamais être supprimé : c’est la confirmation du contrat et le suivi de la livraison.'}
            </p>
            <p className="field__hint">Quand : <strong>{automation?.summary}</strong>. Nature : <strong>service</strong> (à tous les clients, sans offre).</p>
          </div>
        )}

        {template && !system && (
          <>
            <div className="auto__switch-row">
              <label className="auto__switch">
                <input type="checkbox" role="switch" checked={schedule.active} disabled={scheduleState === 'saving'}
                  onChange={(e) => saveSchedule({ ...schedule, forcedPurpose: forced, active: e.target.checked })} />
                <span><strong>Envoi automatique</strong> — {schedule.active ? 'activé' : 'désactivé'}</span>
              </label>
              <p className="field__hint">
                {automation?.active
                  ? `${automation.summary}. Vérifié toutes les ${settings?.automation?.intervalMinutes ?? 5} minutes ; rien de ce qui était dû avant l’activation n’est envoyé.`
                  : 'Ce courriel ne part pas tant qu’il n’est pas activé.'}
              </p>
            </div>

            <fieldset className="auto__purpose">
              <legend>Nature du courriel</legend>
              {PURPOSES.map((p) => (
                <label key={p.value} className={`mails__group ${purpose === p.value ? 'is-checked' : ''}`}>
                  <input type="radio" name="auto-purpose" value={p.value} checked={purpose === p.value}
                    disabled={Boolean(forced) && forced !== p.value} onChange={() => change({ purpose: p.value })} />
                  <span><strong>{p.label}</strong><br /><small className="muted">{p.help}</small></span>
                </label>
              ))}
              {forced && <p className="field__hint">Ce déclencheur impose la nature « {forced === 'commercial' ? 'Commercial' : 'Service'} ».</p>}
            </fieldset>

            <div className="auto__grid">
              <label className="field">
                <span className="field__label">Déclencheur</span>
                <select value={schedule.trigger} onChange={(e) => change({ trigger: e.target.value })}>
                  <option value="" disabled>Choisir quand il part…</option>
                  {triggers.map((t) => <option key={t.code} value={t.code}>{t.label}</option>)}
                </select>
              </label>

              {!scheduled && (
                <>
                  <label className="field">
                    <span className="field__label">Délai</span>
                    <input type="number" min={0} max={999} value={schedule.delayValue} onChange={(e) => change({ delayValue: e.target.value })} />
                  </label>
                  <label className="field">
                    <span className="field__label">Unité</span>
                    <select value={schedule.delayUnit} onChange={(e) => change({ delayUnit: e.target.value })}>
                      {DELAY_UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span className="field__label">Heure d’envoi (Paris)</span>
                    <input type="time" step="300" value={schedule.sendHour} onChange={(e) => change({ sendHour: e.target.value })} />
                    <span className="field__hint">Vide : dès que le délai est écoulé.</span>
                  </label>
                </>
              )}

              {scheduled && (
                <>
                  <label className="field">
                    <span className="field__label">Fréquence</span>
                    <select value={schedule.frequency} onChange={(e) => change({ frequency: e.target.value })}>
                      {FREQUENCIES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                  </label>
                  {schedule.frequency === 'semaine' && (
                    <label className="field">
                      <span className="field__label">Jour</span>
                      <select value={schedule.weekDay} onChange={(e) => change({ weekDay: Number(e.target.value) })}>
                        {WEEK_DAYS.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
                      </select>
                    </label>
                  )}
                  {schedule.frequency === 'mois' && (
                    <label className="field">
                      <span className="field__label">Jour du mois</span>
                      <select value={schedule.monthDay} onChange={(e) => change({ monthDay: Number(e.target.value) })}>
                        {MONTH_DAYS.map((d) => <option key={d} value={d}>{d === 1 ? '1er' : d}</option>)}
                      </select>
                      <span className="field__hint">Un mois plus court prend son dernier jour.</span>
                    </label>
                  )}
                  <label className="field">
                    <span className="field__label">Heure (Paris)</span>
                    <input type="time" step="300" value={schedule.sendHour} onChange={(e) => change({ sendHour: e.target.value })} />
                  </label>
                </>
              )}
            </div>

            {scheduled && (
              <fieldset className="mails__groups">
                <legend className="field__label">Destinataires</legend>
                <p className="field__hint">Rien de coché : tous les clients. Plusieurs groupes : chaque client qui est dans au moins un d’entre eux, une seule fois.</p>
                {segments.map((g) => (
                  <label key={g.code} className={`mails__group ${schedule.segments.includes(g.code) ? 'is-checked' : ''}`}>
                    <input type="checkbox" checked={schedule.segments.includes(g.code)}
                      onChange={() => change({ segments: schedule.segments.includes(g.code) ? schedule.segments.filter((c) => c !== g.code) : [...schedule.segments, g.code] })} />
                    <span>{g.label}</span>
                  </label>
                ))}
              </fieldset>
            )}

            <p className="auto__summary" aria-live="polite">
              {describeAutomation({ ...schedule, trigger: schedule.trigger }, triggers)}
              {' · '}{purpose === 'commercial' ? 'seulement les clients inscrits aux offres, avec lien de désinscription' : 'tous les clients concernés, sans offre'}
            </p>
            {liveProblem && scheduleState === 'dirty' && <p className="alert alert--warn" role="alert">{liveProblem}</p>}

            <div className="auto__schedule-actions">
              <button type="button" className="abtn abtn--primary abtn--sm" disabled={scheduleState === 'saving'}
                onClick={() => saveSchedule({ ...schedule, forcedPurpose: forced })}>
                {scheduleState === 'saving' ? 'Enregistrement…' : 'Enregistrer la programmation'}
              </button>
              {scheduleState === 'saved' && <span className="muted" role="status">Programmation enregistrée</span>}
            </div>
          </>
        )}

        {template && (
          <ul className="auto__infos">
            {automation?.active && automation?.nextRun && <li><strong>Prochain envoi :</strong> {formatDateTime(automation.nextRun)}</li>}
            {automation?.lastRunAt && <li><strong>Dernier passage :</strong> {formatDateTime(automation.lastRunAt)}{automation.lastResult ? ` — ${automation.lastResult}` : ''}</li>}
            {stats && <li><strong>Envoyés :</strong> {stats.sentTotal} au total, {stats.sent30Days} ces 30 derniers jours{stats.failedTotal ? `, ${stats.failedTotal} échec(s)` : ''}.</li>}
            {system && <li>Chaque envoi apparaît dans l’Historique des e-mails, nature « Commande ».</li>}
            {!system && <li>Chaque envoi apparaît dans l’Historique des e-mails ({purpose === 'commercial' ? 'nature « Offre »' : 'nature « Automatique »'}).</li>}
          </ul>
        )}
      </fieldset>

      <div className="mails__actions">
        {template ? (
          <>
            <button type="button" className="abtn abtn--ghost" disabled={!ready || Boolean(busy) || Boolean(htmlProblem)} onClick={showPreview}>
              {busy === 'preview' ? 'Aperçu…' : 'Voir l’aperçu'}
            </button>
            <button type="button" className="abtn abtn--ghost" disabled={!ready || Boolean(busy) || Boolean(htmlProblem)} onClick={sendTest}>
              {busy === 'test' ? 'Envoi du test…' : 'M’envoyer un test'}
            </button>
            <button type="button" className="abtn abtn--ghost" disabled={saveState !== 'dirty' && saveState !== 'error'}
              onClick={() => save().catch((e) => setError(getErrorMessage(e)))}>
              {saveState === 'saving' ? 'Enregistrement…' : 'Enregistrer les modifications'}
            </button>
          </>
        ) : (
          <button type="button" className="abtn abtn--primary" disabled={!form.name.trim() || busy === 'create'} onClick={create}>
            {busy === 'create' ? 'Création…' : 'Créer le courriel automatique'}
          </button>
        )}
      </div>

      {preview !== null && <EmailPreview html={preview} onClose={() => setPreview(null)} />}
    </div>
  );
};

export default AutomationEditor;
