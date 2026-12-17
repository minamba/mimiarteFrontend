import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addEmailPiece, createEmailTemplate, deleteEmailPiece, deleteEmailTemplate, getAlreadyServed, getEmailAudience,
  getEmailCampaignState, getEmailSettings, getEmailTemplate, previewEmail, searchEmailRecipients,
  sendEmailCampaign, sendEmailToOne, sendTestEmail, updateEmailTemplate,
} from '../../../lib/api/emailAdminApi';
import { getErrorMessage } from '../../../lib/api/errors';
import AutomationEditor from './AutomationEditor';
import EmailPreview from './EmailPreview';
import FullHtmlField from './FullHtmlField';
import TemplatesPanel from './TemplatesPanel';
import { knownThemes } from './templateThemes';
import {
  REASON_LABELS, formatDateTime, fullHtmlProblem, informationProblem, insertAt, piecesKb, sendLabel, singleRecipientProblem,
} from './emailRules';

// fullHtml / isFullHtml : le mode « HTML complet » (School IA) — le HTML est gardé à côté du texte.
const EMPTY = { name: '', description: '', theme: '', subject: '', title: '', body: '', fullHtml: '', isFullHtml: false };
const AUTOSAVE_MS = 1200;

const fields = (t) => ({
  name: t.name ?? '', description: t.description ?? '', theme: t.theme ?? '', subject: t.subject ?? '', title: t.title ?? '', body: t.body ?? '',
  fullHtml: t.fullHtml ?? '', isFullHtml: t.isFullHtml === true,
});

/**
 * ÉCRIRE AUX CLIENTS — repris de School IA (« Message de diffusion » + « Écrire à un parent »).
 *
 * L'ÉCRAN LE PLUS DANGEREUX DE L'ADMIN : un clic écrit à tous les clients, et un e-mail parti ne se rattrape pas.
 * D'où l'aperçu, le test à soi-même, le nombre de destinataires écrit SUR le bouton et rappelé dans la confirmation.
 *
 * LES MODÈLES, À DROITE : choisir un modèle remplit le formulaire et l'enregistre à chaque modification. UN MESSAGE
 * ENVOYÉ EST TOUJOURS UN MODÈLE : ce qui est parti chez les clients se retrouve dans la liste.
 *
 * LA CASE « OFFRE / NOUVEAUTÉ » : cochée, le message part aux SEULS clients inscrits aux offres, avec le lien de
 * désinscription en un clic ; décochée, c'est une information de service (pas de promotion !), sans lien.
 *
 * SANS SIGNATURE : ces messages partent de no-reply@ (information, offre, un client précis), et un e-mail de no-reply ne
 * porte aucune signature (demande du propriétaire). Pour écrire à un client en votre nom, avec votre signature :
 * Messagerie › « Écrire un nouveau message ».
 *
 * LE PANNEAU « TEMPLATES » (School IA, ColonneModeles) : deux onglets, « Diffusion de masse | Automatique ». Un COURRIEL
 * AUTOMATIQUE choisi s'édite à gauche (contenu + programmation, voir AutomationEditor), mais ne s'envoie pas d'ici : il
 * part tout seul. « Nouveau message » dans la liste « Automatique » en crée un, qui naît éteint.
 */
const EmailComposer = () => {
  const [settings, setSettings] = useState(null);
  const [themes, setThemes] = useState(() => knownThemes([]));
  const [revision, setRevision] = useState(0);
  const [nature, setNature] = useState('diffusion');   // diffusion | automatique (onglets du panneau « Templates »)
  const [autoId, setAutoId] = useState(null);   // courriel automatique ouvert
  const [creatingAuto, setCreatingAuto] = useState(false);
  const [template, setTemplate] = useState(null);   // modèle ouvert (avec ses pièces)
  const [form, setForm] = useState(EMPTY);
  const [saveState, setSaveState] = useState('idle');   // idle | dirty | saving | saved | error
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [target, setTarget] = useState('groupes');   // groupes | client
  const [promotion, setPromotion] = useState(false);
  const [segments, setSegments] = useState([]);
  const sign = false;   // jamais de signature depuis no-reply@ (le serveur l'ignore de toute façon)
  const [audience, setAudience] = useState(null);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [customer, setCustomer] = useState(null);

  const [confirming, setConfirming] = useState(false);
  const [served, setServed] = useState(null);
  const [excluded, setExcluded] = useState(() => new Set());
  const [busy, setBusy] = useState(null);   // preview | test | send | piece
  const [state, setState] = useState(null);
  const [preview, setPreview] = useState(null);
  const bodyRef = useRef(null);

  // La liste de droite se relit à chaque écriture (School IA, « révision »).
  const loadTemplates = useCallback(() => setRevision((r) => r + 1), []);
  const receiveTemplates = useCallback((list) => setThemes(knownThemes(list)), []);

  useEffect(() => {
    getEmailSettings().then(({ data }) => setSettings(data)).catch((e) => setError(getErrorMessage(e)));
  }, []);

  // L'avancement d'un envoi groupé, lu toutes les 2 secondes.
  useEffect(() => {
    let alive = true;
    const read = () => getEmailCampaignState().then(({ data }) => { if (alive) setState(data); }).catch(() => {});
    read();
    const timer = setInterval(read, 2000);
    return () => { alive = false; clearInterval(timer); };
  }, []);

  // À combien ça part : relu à chaque changement de groupes ou de la case « Offre ».
  useEffect(() => {
    if (target !== 'groupes') return undefined;
    let alive = true;
    setAudience(null);
    getEmailAudience({ promotion, segments })
      .then(({ data }) => { if (alive) setAudience(data); })
      .catch(() => { if (alive) setAudience({ count: 'erreur', groups: [] }); });
    return () => { alive = false; };
  }, [promotion, segments, target]);

  // Recherche d'un client (300 ms après la frappe).
  useEffect(() => {
    if (target !== 'client' || query.trim().length < 2 || customer) { setResults([]); return undefined; }
    const t = setTimeout(() => searchEmailRecipients(query.trim()).then(({ data }) => setResults(data ?? [])).catch(() => setResults([])), 300);
    return () => clearTimeout(t);
  }, [query, target, customer]);

  const save = useCallback(async () => {
    if (!template) return null;
    setSaveState('saving');
    try {
      const { data } = await updateEmailTemplate(template.id, form);
      setTemplate(data);
      setSaveState('saved');
      loadTemplates();
      return data;
    } catch (e) {
      setSaveState('error');
      throw e;
    }
  }, [template, form, loadTemplates]);

  // ENREGISTREMENT AUTOMATIQUE d'un modèle ouvert, un instant après la frappe.
  useEffect(() => {
    if (!template || saveState !== 'dirty') return undefined;
    const t = setTimeout(() => { save().catch(() => {}); }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [template, saveState, save]);

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setConfirming(false);
    if (template) setSaveState('dirty');
  };

  /** LA CASE « HTML COMPLET » : bascule le champ ; le texte et le HTML restent tous les deux. */
  const toggleFullHtml = (on) => {
    setForm((f) => ({ ...f, isFullHtml: on }));
    setConfirming(false);
    if (template) setSaveState('dirty');
  };

  const setFullHtml = (value) => {
    setForm((f) => ({ ...f, fullHtml: value }));
    setConfirming(false);
    if (template) setSaveState('dirty');
  };

  /** Le modèle ouvert, enregistré ; ou un nouveau modèle créé avec ce qui est tapé. */
  const ensureTemplate = async () => {
    if (template) return (saveState === 'idle' || saveState === 'saved') ? template : save();
    const { data } = await createEmailTemplate(form);
    setTemplate(data);
    setSaveState('saved');
    loadTemplates();
    return data;
  };

  const open = async (id) => {
    setError(null); setSuccess(null); setConfirming(false);
    try {
      if (template && saveState === 'dirty') await save();
      const { data } = await getEmailTemplate(id);
      setTemplate(data);
      setForm(fields(data));
      setSaveState('saved');
      setPromotion(false);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  const newMessage = () => {
    setTemplate(null); setForm(EMPTY); setSaveState('idle'); setConfirming(false);
    setPromotion(false); setSegments([]); setError(null); setSuccess(null);
  };

  /** Supprimer depuis le panneau (confirmé dans la ligne) ; le modèle ouvert se referme. */
  const removeTemplate = async (t) => {
    await deleteEmailTemplate(t.id);
    if (template?.id === t.id) newMessage();
    if (autoId === t.id) setAutoId(null);
  };

  /** « Nouveau message » : un formulaire vide — ou, dans la liste « Automatique », la création d'un courriel automatique. */
  const newFromPanel = async () => {
    if (nature === 'automatique') {
      setAutoId(null);
      setCreatingAuto(true);
      return;
    }
    if (template && saveState === 'dirty') await save().catch(() => {});
    newMessage();
  };

  const selectFromPanel = (id) => {
    if (nature === 'automatique') {
      setCreatingAuto(false);
      setAutoId(id);
      return;
    }
    open(id);
  };

  // Changer de liste quitte le modèle ouvert : un courriel automatique et une diffusion ne se confondent pas.
  const switchNature = async (key) => {
    if (key === nature) return;
    if (template && saveState === 'dirty') await save().catch(() => {});
    setConfirming(false); setError(null); setSuccess(null);
    setAutoId(null); setCreatingAuto(false);
    if (template) newMessage();
    setNature(key);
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

  const bold = () => {
    const el = bodyRef.current;
    const start = el?.selectionStart ?? 0;
    const end = el?.selectionEnd ?? 0;
    const selected = form.body.slice(start, end) || 'texte en gras';
    insert(`**${selected}**`);
  };

  const addPieces = async (kind, files) => {
    if (!files?.length) return;
    setError(null);
    setBusy('piece');
    try {
      const t = await ensureTemplate();
      for (const file of files) await addEmailPiece(t.id, kind, file);   // eslint-disable-line no-await-in-loop
      const { data } = await getEmailTemplate(t.id);
      setTemplate(data);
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
      setTemplate(data);
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  const composition = (t) => ({ templateId: t?.id, ...form, promotion, sign });

  const showPreview = async () => {
    setError(null);
    setBusy('preview');
    try {
      const t = template ? await ensureTemplate() : null;
      const { data } = await previewEmail(composition(t));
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
      const t = await ensureTemplate();
      const { data } = await sendTestEmail(composition(t));
      setSuccess(data.redirected
        ? `Test envoyé à la boîte de test (${data.sentTo}) — développement : aucun vrai client ne reçoit d’e-mail.`
        : `Test envoyé à ${data.sentTo}.`);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const askConfirm = async () => {
    setError(null); setSuccess(null);
    setExcluded(new Set());
    setServed(null);
    setConfirming(true);
    if (target === 'groupes') {
      Promise.resolve(getAlreadyServed({ promotion, segments, subject: form.subject }))
        .then((r) => setServed(Array.isArray(r?.data) ? r.data : []))
        .catch(() => setServed([]));
    }
  };

  const send = async () => {
    setError(null); setSuccess(null);
    setBusy('send');
    try {
      const t = await ensureTemplate();
      if (target === 'client') {
        const { data } = await sendEmailToOne({
          templateId: t.id, promotion, sign, customerId: customer?.id, email: customer ? undefined : query.trim(),
        });
        setSuccess(data.redirected ? `Message envoyé (développement : reçu par la boîte de test ${data.sentTo}).` : `Message envoyé à ${data.sentTo}.`);
      } else {
        await sendEmailCampaign({ templateId: t.id, promotion, segments, sign, excluded: [...excluded] });
        const { data } = await getEmailCampaignState();
        setState(data);
      }
      setConfirming(false);
      loadTemplates();
    } catch (e) {
      setError(e?.response?.status === 409 ? 'Un envoi est déjà en cours. Attendez qu’il se termine.' : getErrorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const switchTarget = (t) => {
    setTarget(t);
    setConfirming(false);
  };

  const toggleSegment = (code) => {
    setConfirming(false);
    setSegments((s) => (s.includes(code) ? s.filter((c) => c !== code) : [...s, code]));
  };

  const ready = form.subject.trim().length > 0 && (form.isFullHtml ? form.fullHtml : form.body).trim().length > 0;
  const infoProblem = informationProblem({ promotion, ...form });
  // HTML complet : taille, et une OFFRE porte {{lien_desinscription}} dans sa maquette (même règle que le serveur).
  const htmlProblem = form.isFullHtml && form.fullHtml.trim() ? fullHtmlProblem({ ...form, commercial: promotion }) : null;
  const count = typeof audience?.count === 'number' ? Math.max(0, audience.count - excluded.size) : null;
  const running = state?.running === true;
  const oneProblem = target === 'client' ? singleRecipientProblem({ promotion, customer, email: query }) : null;
  const images = (template?.pieces ?? []).filter((p) => p.kind === 'image');
  const documents = (template?.pieces ?? []).filter((p) => p.kind === 'document');
  const maxKb = Math.round((settings?.maxPiecesBytes ?? 5242880) / 1024);
  const canSend = ready && !infoProblem && !htmlProblem && !running && !busy
    && (target === 'client' ? !oneProblem : typeof count === 'number' && count > 0);

  const panel = (
    <TemplatesPanel
      nature={nature}
      onNature={switchNature}
      selectedId={nature === 'automatique' ? autoId : template?.id}
      onSelect={selectFromPanel}
      onNew={newFromPanel}
      onDelete={removeTemplate}
      onLoaded={nature === 'diffusion' ? receiveTemplates : undefined}
      revision={revision}
    />
  );

  if (nature === 'automatique') {
    return (
      <div className="mails">
        {autoId || creatingAuto ? (
          <AutomationEditor
            key={autoId ?? 'nouveau'}
            templateId={autoId}
            creating={creatingAuto && !autoId}
            settings={settings}
            onChanged={loadTemplates}
            onCreated={(id) => { setCreatingAuto(false); setAutoId(id); loadTemplates(); }}
          />
        ) : (
          <div className="mails__main auto__empty">
            <p>
              Choisissez un courriel automatique dans la liste : son contenu et sa programmation s’afficheront ici.
              « Nouveau message » en crée un nouveau.
            </p>
          </div>
        )}
        {panel}
      </div>
    );
  }

  return (
    <div className="mails">
      <div className="mails__main">
        {error && <div className="alert alert--error" role="alert">{error}</div>}
        {success && <div className="alert alert--success" role="status">{success}</div>}

        {state && (state.running || state.finishedAt) && (
          <div className={`mails__state ${state.running ? 'is-running' : ''}`} role="status">
            <strong>
              {state.running
                ? `Envoi en cours — ${state.processed} / ${state.total}`
                : `${state.promotion ? 'Dernière offre' : 'Dernier envoi'} : ${state.sent} envoyé(s), ${state.failed} échec(s)${state.skipped ? `, ${state.skipped} écarté(s)` : ''}`}
            </strong>
            {state.subject && <span> « {state.subject} »</span>}
            {state.error && <span className="mails__state-error">{state.error}</span>}
          </div>
        )}

        {/* DE QUELLE ADRESSE PART LE MESSAGE (School IA, CarteExpediteur). */}
        {settings && (
          <div className="mails__sender">
            <span className="mails__sender-label">Envoyé depuis</span>
            <strong>{settings.sender?.name} · {settings.sender?.address || '—'}</strong>
            <span className="tag">Sans signature (adresse qui ne reçoit pas de réponse)</span>
            {settings.devRedirect && <span className="tag tag--gold">Développement : tout part vers {settings.devRedirect}</span>}
            {settings.configurationProblem && <p className="alert alert--warn">{settings.configurationProblem}</p>}
          </div>
        )}

        {template && (
          <p className="mails__saved muted" aria-live="polite">
            Modèle « {template.name} » —{' '}
            {{ dirty: 'modifications non enregistrées', saving: 'enregistrement…', saved: 'enregistré', error: 'non enregistré (erreur)' }[saveState] ?? ''}
          </p>
        )}

        <fieldset className="tform__card">
          <legend>1 · Le modèle</legend>
          <label className="field">
            <span className="field__label">Nom du modèle</span>
            <input value={form.name} maxLength={120} onChange={set('name')} placeholder={template ? '' : '(l’objet, si vous le laissez vide)'} />
          </label>
          <label className="field">
            <span className="field__label">Description <small>(facultative)</small></span>
            <textarea rows={2} maxLength={500} value={form.description} onChange={set('description')} placeholder="À quoi sert cet e-mail, en une ou deux phrases." />
          </label>
          <label className="field">
            <span className="field__label">Catégorie <small>(facultative)</small></span>
            <input value={form.theme} maxLength={60} list="mail-themes" onChange={set('theme')} placeholder="Choisir ou écrire une catégorie (vide : « Autres »)" />
            <datalist id="mail-themes">{themes.map((t) => <option key={t} value={t} />)}</datalist>
          </label>
        </fieldset>

        <fieldset className="tform__card">
          <legend>2 · L’e-mail</legend>
          <label className="field">
            <span className="field__label">Objet</span>
            <input value={form.subject} maxLength={150} onChange={set('subject')} placeholder={promotion ? 'La nouvelle collection est arrivée' : 'Une information sur votre commande'} />
            <span className="field__hint">C’est la seule ligne que le client lit avant de décider d’ouvrir.</span>
          </label>
          <FullHtmlField
            id="mail-html"
            checked={form.isFullHtml}
            onToggle={toggleFullHtml}
            html={form.fullHtml}
            onHtmlChange={setFullHtml}
            variables={settings?.variables ?? []}
            mode="diffusion"
            commercial={promotion}
            disabled={busy === 'send'}
            problem={htmlProblem ?? (form.isFullHtml ? infoProblem : null)}
          />
          {!form.isFullHtml && (
          <>
          <label className="field">
            <span className="field__label">Titre affiché dans l’e-mail <small>(facultatif)</small></span>
            <input value={form.title} maxLength={150} onChange={set('title')} placeholder="(identique à l’objet si vous le laissez vide)" />
          </label>
          <div className="field">
            <label className="field__label" htmlFor="mail-body">Message</label>
            <div className="mails__tools" role="toolbar" aria-label="Mise en forme">
              <button type="button" className="abtn abtn--ghost abtn--sm" onClick={bold}><strong>G</strong> Gras</button>
              {(settings?.variables ?? []).map((v) => (
                <button key={v.key} type="button" className="abtn abtn--ghost abtn--sm" title={v.label}
                  disabled={v.key === 'lien_desinscription' && !promotion}
                  onClick={() => insert(`{{${v.key}}}`)}>{`{{${v.key}}}`}</button>
              ))}
            </div>
            <textarea id="mail-body" ref={bodyRef} rows={12} value={form.body} onChange={set('body')}
              placeholder={'Bonjour {{prenom}},\n\nUne ligne vide sépare deux paragraphes.\n\n[[Découvrir la collection]](https://mimiarte.com/collections)\n\nÀ bientôt,\nL’équipe Mimiarte'} />
            <span className="field__hint">
              Une ligne vide crée un paragraphe. <strong>**Ainsi**</strong> devient du gras. Une adresse https devient un lien ;
              pour un lien avec un texte : <strong>[voir l’œuvre](https://…)</strong>. Pour un bouton, seul dans son paragraphe :
              <strong> [[Découvrir la collection]](https://…)</strong>. <strong>{'{{prenom}}'}</strong> est remplacé pour chaque client ;
              <strong> {'{{lien_desinscription}}'}</strong> seulement dans une offre (le pied de l’offre porte toujours le lien).
            </span>
            {infoProblem && <p className="alert alert--warn" role="alert">{infoProblem}</p>}
          </div>
          </>
          )}

          <div className="mails__pieces">
            {/* Un HTML complet cite ses images par leur adresse (ou cid:image-N) : pas de marqueur [image:N] à insérer. */}
            {!form.isFullHtml && (
            <div>
              <p className="field__label">Images dans le message</p>
              {images.length === 0 && <p className="muted">Aucune image. Ajoutez-en une, puis « Insérer ici » la place au curseur ([image:1]).</p>}
              <ul>
                {images.map((p, i) => (
                  <li key={p.id}>
                    <span>{i + 1}. {p.fileName} <small className="muted">{Math.round(p.size / 1024)} Ko</small></span>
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
              {documents.length === 0 && <p className="muted">Aucun document. Ceux que vous ajoutez sont joints et listés à la fin du message.</p>}
              <ul>
                {documents.map((p) => (
                  <li key={p.id}>
                    <span>{p.fileName} <small className="muted">{Math.round(p.size / 1024)} Ko</small></span>
                    <button type="button" className="abtn abtn--danger-text abtn--sm" onClick={() => removePiece(p)}>Retirer</button>
                  </li>
                ))}
              </ul>
              <label className="abtn abtn--ghost abtn--sm mails__file">
                + Joindre un document
                <input type="file" multiple hidden onChange={(e) => { addPieces('document', [...e.target.files]); e.target.value = ''; }} />
              </label>
            </div>
            <p className="field__hint">
              Poids total des pièces : <strong>{piecesKb(template?.pieces).toLocaleString('fr-FR')} Ko</strong> sur {maxKb.toLocaleString('fr-FR')} Ko autorisés
              (au-delà, beaucoup de messageries refusent le message).
            </p>
          </div>
        </fieldset>

        <fieldset className="tform__card">
          <legend>3 · À qui l’envoyer ?</legend>
          <div className="segmented" role="group" aria-label="Destinataires">
            <button type="button" className={`segmented__btn ${target === 'groupes' ? 'is-active' : ''}`} aria-pressed={target === 'groupes'}
              onClick={() => switchTarget('groupes')}>Des groupes de clients</button>
            <button type="button" className={`segmented__btn ${target === 'client' ? 'is-active' : ''}`} aria-pressed={target === 'client'}
              onClick={() => switchTarget('client')}>Un client précis</button>
          </div>

          {target === 'groupes' ? (
            <div className="mails__groups">
              <p className="field__hint">Rien de coché : tous les clients. Plusieurs groupes : chaque client qui est dans au moins un d’entre eux, un seul e-mail par adresse. Seules les adresses confirmées reçoivent.</p>
              {audience === null && <p className="muted">Calcul des destinataires…</p>}
              {(audience?.groups ?? []).map((g) => (
                <label key={g.code} className={`mails__group ${segments.includes(g.code) ? 'is-checked' : ''}`}>
                  <input type="checkbox" checked={segments.includes(g.code)} onChange={() => toggleSegment(g.code)} />
                  <span>{g.label}</span>
                  <span className="mails__group-count" aria-label={`${g.count} destinataire(s)`}>{g.count}</span>
                </label>
              ))}
            </div>
          ) : (
            <div className="mails__client">
              {customer ? (
                <p className="mails__chosen">
                  <strong>{customer.name ?? customer.email}</strong> · {customer.email}{' '}
                  {customer.offersEmail ? <span className="tag tag--online">Inscrit aux offres</span> : <span className="tag">Non inscrit aux offres</span>}{' '}
                  <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => { setCustomer(null); setQuery(''); }}>Changer</button>
                </p>
              ) : (
                <label className="field">
                  <span className="field__label">Client</span>
                  <input type="search" value={query} onChange={(e) => { setQuery(e.target.value); setConfirming(false); }}
                    placeholder="Nom ou e-mail d’un client (ou une adresse e-mail)" autoComplete="off" />
                  {results.length > 0 && (
                    <ul className="mails__results" role="listbox" aria-label="Clients trouvés">
                      {results.map((r) => (
                        <li key={r.id}>
                          <button type="button" role="option" aria-selected="false" onClick={() => { setCustomer(r); setResults([]); }}>
                            <strong>{r.name ?? r.email}</strong> <span className="muted">{r.email}</span>
                            {r.offersEmail && <span className="tag tag--online">offres</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </label>
              )}
            </div>
          )}

          <label className="mails__check">
            <input type="checkbox" checked={promotion} disabled={busy === 'send'}
              onChange={(e) => { setPromotion(e.target.checked); setConfirming(false); }} />
            <span><strong>Offre / nouveauté</strong> — message commercial</span>
          </label>
          <p className="field__hint">
            {promotion
              ? 'Ne part QU’AUX clients qui ont accepté les offres par e-mail, avec un lien pour se désinscrire en un clic (obligation légale).'
              : 'Information de service (commande, livraison, changement de conditions…) : jamais de promotion sans cocher la case.'}
          </p>
          {promotion && settings && !settings.unsubscribeAvailable && (
            <p className="alert alert--warn">Clé de désinscription absente sur le serveur (Emails:UnsubscribeKey) : aucune offre ne peut partir.</p>
          )}

          {target === 'client' && oneProblem && query.trim() && <p className="alert alert--warn">{oneProblem}</p>}
        </fieldset>

        {confirming && (
          <div className="mails__confirm" role="alert">
            <p>
              {target === 'client'
                ? <>Ce message partira à <strong>{customer?.email ?? query.trim()}</strong>, sans signature. </>
                : <>Ce message partira à <strong>{count ?? '…'} client(s)</strong>{segments.length > 0 && <> (groupes : {(audience?.groups ?? []).filter((g) => segments.includes(g.code)).map((g) => g.label).join(', ')})</>}, chacun dans son propre e-mail. </>}
              {promotion && <>Offre : seuls les clients inscrits aux offres la reçoivent, avec un lien pour se désinscrire. </>}
              <strong>Un envoi ne s’annule pas.</strong> Avez-vous relu l’aperçu ?
            </p>
            {target === 'groupes' && served === null && <p className="muted">Vérification des envois récents…</p>}
            {target === 'groupes' && served?.length > 0 && (
              <div className="mails__served">
                <p><strong>{served.length} client(s) ont déjà reçu un e-mail récemment.</strong> Vous pouvez les exclure ; rien n’est bloqué.</p>
                <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setExcluded(new Set(served.map((s) => s.email)))}>Les exclure tous</button>
                <ul>
                  {served.map((s) => (
                    <li key={s.email}>
                      <label>
                        <input type="checkbox" checked={excluded.has(s.email)}
                          onChange={() => setExcluded((prev) => { const n = new Set(prev); if (n.has(s.email)) n.delete(s.email); else n.add(s.email); return n; })} />
                        {' '}{s.name ?? s.email} <span className="muted">— {REASON_LABELS[s.reason] ?? s.reason}, le {formatDateTime(s.at)}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* LA BARRE D'ACTIONS RESTE EN BAS DE L'ÉCRAN pendant qu'on écrit. */}
        <div className="mails__actions">
          <button type="button" className="abtn abtn--ghost" disabled={!ready || Boolean(busy) || Boolean(htmlProblem)} onClick={showPreview}>
            {busy === 'preview' ? 'Aperçu…' : 'Voir l’aperçu'}
          </button>
          <button type="button" className="abtn abtn--ghost" disabled={!ready || Boolean(busy) || Boolean(infoProblem) || Boolean(htmlProblem)} onClick={sendTest}>
            {busy === 'test' ? 'Envoi du test…' : 'M’envoyer un test'}
          </button>
          {template ? (
            <button type="button" className="abtn abtn--ghost" disabled={saveState !== 'dirty' && saveState !== 'error'} onClick={() => save().catch((e) => setError(getErrorMessage(e)))}>
              {saveState === 'saving' ? 'Enregistrement…' : 'Enregistrer les modifications'}
            </button>
          ) : (
            <button type="button" className="abtn abtn--ghost" disabled={!ready || Boolean(busy)} onClick={() => ensureTemplate().catch((e) => setError(getErrorMessage(e)))}>
              Enregistrer le modèle
            </button>
          )}
          {confirming ? (
            <>
              <button type="button" className="abtn abtn--danger" disabled={!canSend} onClick={send}>
                {busy === 'send' ? 'Lancement…' : target === 'client' ? 'Confirmer l’envoi' : `Confirmer l’envoi à ${count ?? '…'} client(s)`}
              </button>
              <button type="button" className="abtn abtn--ghost" onClick={() => setConfirming(false)}>Annuler</button>
            </>
          ) : (
            <button type="button" className="abtn abtn--primary" disabled={!canSend} onClick={askConfirm}>
              {target === 'client' ? 'Envoyer à ce client' : sendLabel({ promotion, groups: segments, count })}
            </button>
          )}
        </div>
      </div>

      {panel}

      {preview !== null && <EmailPreview html={preview} onClose={() => setPreview(null)} />}
    </div>
  );
};

export default EmailComposer;
