import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { getMailboxTemplate, getMailboxTemplates, previewNewMessage, saveDraft, sendNewMessage } from '../../../lib/api/mailboxApi';
import { getErrorMessage } from '../../../lib/api/errors';
import AddressField, { ADDRESS_RE, addressesValid, readAddresses } from './AddressField';
import EmailPreview from './EmailPreview';
import FullHtmlField from './FullHtmlField';
import { fullHtmlProblem, hasUnsubscribeVariable } from './emailRules';
import TemplatesPanel from './TemplatesPanel';
import { withoutGreeting } from './templateThemes';

const loadTemplates = () => getMailboxTemplates();

const MAX_BYTES = 5 * 1024 * 1024;

/** Les variables d'un message de la Messagerie (remplacées pour le destinataire) : jamais de lien de désinscription. */
const VARIABLES = [
  { key: 'prenom', label: 'Prénom du client trouvé à cette adresse (vide sinon)' },
  { key: 'nom', label: 'Nom du client trouvé à cette adresse' },
];

/**
 * « ÉCRIRE UN NOUVEAU MESSAGE » (School IA : le formulaire « Écrire à un parent » ouvert en fenêtre depuis la Messagerie) :
 * le message part DE LA BOÎTE OUVERTE (la vôtre ou celle du Support), avec la signature de cette boîte, mis en page aux
 * couleurs du site. Gardé en brouillon au fil de la frappe ; un brouillon choisi dans « Brouillons » s'y rouvre.
 *
 * LES TEMPLATES, À DROITE (School IA : la colonne « Templates » d'« Écrire à un parent », réservée aux diffusions — un
 * courriel automatique part tout seul). Choisir un modèle remplit l'objet et le message ; ses images et documents sont
 * joints à l'envoi, et ses variables ({{prenom}}, {{nom}}) sont remplacées par le serveur POUR CE DESTINATAIRE (le client
 * trouvé à cette adresse). La salutation étant ajoutée par le serveur, le « Bonjour {{prenom}}, » du modèle est retiré.
 *
 * LE MODE « HTML COMPLET » (School IA, MessageParent) : la case au-dessus du message ; cochée, le HTML collé part tel
 * quel — sans gabarit, sans salutation ni signature (la maquette porte les siennes). Le texte et le HTML sont gardés
 * tous les deux, brouillon compris ; un modèle en HTML complet s'ouvre case cochée.
 */
const NewMessageDialog = ({ mailbox, fromAddress, draft = null, suggestions = [], onClose }) => {
  const titleId = useId();
  const [form, setForm] = useState(() => ({
    to: draft?.to ?? '', subject: draft?.subject ?? '', body: draft?.body ?? '',
    cc: readAddresses(draft?.cc), bcc: readAddresses(draft?.bcc),
    html: draft?.html ?? '', fullHtml: draft?.fullHtml === true,
  }));
  const [preview, setPreview] = useState(null);   // { html, title } : l'e-mail tel qu'il partira
  const [previewing, setPreviewing] = useState(false);
  const [ccOpen, setCcOpen] = useState(Boolean(draft?.cc));
  const [bccOpen, setBccOpen] = useState(Boolean(draft?.bcc));
  const [documents, setDocuments] = useState([]);
  const [draftId, setDraftId] = useState(draft?.id ?? null);
  const [draftState, setDraftState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(null);
  const [template, setTemplate] = useState(null);   // { id, name, images, documents } : le modèle appliqué
  const timer = useRef(null);
  const pending = useRef(null);
  const idRef = useRef(draftId);
  idRef.current = draftId;

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const f = pending.current;
    if (!f) return;
    pending.current = null;
    setDraftState('saving');
    try {
      const { data, status } = await saveDraft({
        id: idRef.current, to: f.to, subject: f.subject, body: f.body, cc: f.cc, bcc: f.bcc, html: f.html, fullHtml: f.fullHtml,
      }, mailbox);
      if (status === 204) { setDraftId(null); setDraftState(null); } else { setDraftId(data?.id ?? idRef.current); setDraftState('saved'); }
    } catch {
      setDraftState('error');
    }
  }, [mailbox]);

  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => () => { flushRef.current(); }, []);

  const change = (patch) => {
    setForm((f) => {
      const next = { ...f, ...patch };
      pending.current = next;
      return next;
    });
    setSent(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flushRef.current(), 1500);
  };

  const close = async () => { await flush(); onClose?.(); };

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Choisir un modèle remplit l'objet et le message (School IA : le formulaire prend le modèle). */
  const applyTemplate = async (id) => {
    setError(null);
    try {
      const { data } = await getMailboxTemplate(id);
      const pieces = data.pieces ?? [];
      // Un modèle en HTML complet s'ouvre case cochée ; son texte est gardé à côté.
      change({
        subject: data.subject ?? '', body: withoutGreeting(data.body ?? ''),
        html: data.fullHtml ?? '', fullHtml: data.isFullHtml === true,
      });
      setTemplate({
        id: data.id,
        name: data.name,
        images: pieces.filter((p) => p.kind === 'image').length,
        documents: pieces.filter((p) => p.kind === 'document').length,
        size: pieces.reduce((n, p) => n + (p.size ?? 0), 0),
      });
    } catch (e) {
      setError(getErrorMessage(e));
    }
  };

  const size = documents.reduce((s, f) => s + f.size, 0) + (template?.size ?? 0);
  // Le contenu qui part : le HTML complet si la case est cochée, sinon le texte.
  const content = form.fullHtml ? form.html : form.body;
  const offer = hasUnsubscribeVariable(form.subject, content);
  const htmlProblem = form.fullHtml && form.html.trim() ? fullHtmlProblem({ isFullHtml: true, fullHtml: form.html, commercial: false }) : null;
  const ready = ADDRESS_RE.test(form.to.trim()) && form.subject.trim() && content.trim()
    && addressesValid(form.cc) && addressesValid(form.bcc) && size <= MAX_BYTES && !offer && !htmlProblem;

  // L'aperçu est composé par le serveur EXACTEMENT comme à l'envoi : gabarit, « Bonjour + prénom » du client trouvé à
  // cette adresse, signature de la boîte, pied ; en HTML complet, la maquette nettoyée avec ses variables remplacées.
  const showPreview = async () => {
    setPreviewing(true);
    setError(null);
    try {
      const { data } = await previewNewMessage({
        to: form.to.trim(), subject: form.subject, body: form.body, html: form.html, fullHtml: form.fullHtml,
        templateId: template?.id ?? null, documentNames: documents.map((f) => f.name),
      }, mailbox);
      setPreview({ html: data.html, title: `Aperçu : ${data.subject}` });
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setPreviewing(false);
    }
  };
  const canPreview = form.fullHtml ? Boolean(form.html.trim()) : Boolean(form.body.trim());

  const send = async () => {
    if (!ready) return;
    clearTimeout(timer.current);
    pending.current = null;
    setBusy(true);
    setError(null);
    try {
      const { data } = await sendNewMessage({ ...form, to: form.to.trim(), draftId, documents, templateId: template?.id }, mailbox);
      setSent(data ?? { recipient: form.to });
      setDraftId(null);
      setDraftState(null);
      setForm({ to: '', subject: '', body: '', cc: [], bcc: [], html: '', fullHtml: false });
      setDocuments([]);
      setTemplate(null);
    } catch (err) {
      setError(err?.response?.data?.detail ? `Le message n’est pas parti — ${err.response.data.detail}` : getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mbox-modal" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="mbox-modal__box mbox-write mbox-write--templates" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="mbox-modal__head">
          <h3 id={titleId}>{mailbox === 'support' ? 'Nouveau message du support' : 'Nouveau message'}</h3>
          <button type="button" className="mbox-modal__close" aria-label="Fermer" onClick={close}>×</button>
        </header>
        <div className="mbox-write__layout">
        <div className="mbox-write__body">
          {error && <div className="alert alert--error" role="alert">{error}</div>}
          {sent && <div className="alert alert--success" role="status">Message envoyé à <strong>{sent.recipient}</strong>{sent.copySaved === false && <em> · copie non déposée dans Envoyés</em>}</div>}
          {template && (
            <div className="mbox-write__template" role="status">
              <span>
                Modèle « <strong>{template.name}</strong> »
                {(template.images > 0 || template.documents > 0) && <> — {template.images} image(s) et {template.documents} document(s) du modèle seront joints</>}.
                {' '}<strong>{'{{prenom}}'}</strong> et <strong>{'{{nom}}'}</strong> seront remplacés pour le destinataire.
              </span>
              <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setTemplate(null)}>Ne plus utiliser ce modèle</button>
            </div>
          )}
          {offer && (
            <p className="alert alert--warn" role="alert">
              Ce message contient {'{{lien_desinscription}}'} : c’est une offre. Envoyez-la depuis « Message de diffusion » (seuls les
              clients inscrits aux offres la reçoivent), ou retirez cette variable.
            </p>
          )}
          {!form.fullHtml && (
            <p className="mbox__salutation">
              Inutile d’écrire « Bonjour » : la formule de salutation, avec le nom de la personne quand elle a un compte, est
              ajoutée automatiquement en haut du message.
            </p>
          )}
          <div className="mbox__dest">
            <label className="field">
              <span className="field__label">À</span>
              <input type="email" value={form.to} list="mbox-contacts" onChange={(e) => change({ to: e.target.value })} placeholder="adresse@exemple.fr" />
              <datalist id="mbox-contacts">{suggestions.map((s) => <option key={s.email} value={s.email}>{s.name}</option>)}</datalist>
            </label>
            <span className="mbox__dest-links">
              {!ccOpen && <button type="button" onClick={() => setCcOpen(true)}>Cc</button>}
              {!bccOpen && <button type="button" onClick={() => setBccOpen(true)}>Cci</button>}
            </span>
          </div>
          {ccOpen && <AddressField id="new-cc" label="Cc" value={form.cc} onChange={(cc) => change({ cc })} suggestions={suggestions} />}
          {bccOpen && <AddressField id="new-bcc" label="Cci" value={form.bcc} onChange={(bcc) => change({ bcc })} suggestions={suggestions} placeholder="Copie cachée : les autres ne la verront pas" />}
          <label className="field">
            <span className="field__label">Objet</span>
            <input value={form.subject} maxLength={200} onChange={(e) => change({ subject: e.target.value })} />
          </label>
          <FullHtmlField
            id={`${titleId}-html`}
            checked={form.fullHtml}
            onToggle={(on) => change({ fullHtml: on })}
            html={form.html}
            onHtmlChange={(html) => change({ html })}
            variables={VARIABLES}
            mode="messagerie"
            disabled={busy}
            problem={htmlProblem}
          />
          {form.fullHtml ? (
            <div className="mbox__reply-actions">
              {/* Le HTML tel qu'il est collé, dans le cadre isolé (sandbox vide) ; à l'envoi, le serveur le nettoie
                  et remplace les variables pour le destinataire. */}
              <button type="button" className="abtn abtn--ghost abtn--sm" disabled={!form.html.trim() || previewing} onClick={showPreview}>
                {previewing ? 'Préparation…' : 'Voir l’aperçu'}
              </button>
            </div>
          ) : (
            <label className="field">
              <span className="field__label">Message</span>
              <textarea rows={10} value={form.body} onChange={(e) => change({ body: e.target.value })} onBlur={flush}
                placeholder={'Votre message…\n\nUne ligne vide sépare deux paragraphes.'} />
            </label>
          )}
          <label className="field">
            <span className="field__label">Documents joints (5 Mo au total)</span>
            <input type="file" multiple onChange={(e) => setDocuments([...e.target.files])} />
            {size > MAX_BYTES && <span className="field__hint field__hint--error">Les documents dépassent 5 Mo.</span>}
          </label>
          <p className="field__hint">
            Il partira de <strong>{fromAddress ?? 'votre adresse'}</strong>
            {form.fullHtml
              ? <>, tel que le HTML le met en page (sans gabarit, salutation ni signature)</>
              : <>, mis en page aux couleurs du site, avec la signature de cette boîte</>}.
            {' '}Tant qu’il n’est pas envoyé, il est gardé dans « Brouillons » (sans les documents).
          </p>
          <div className="mbox__reply-actions">
            <button type="button" className="abtn abtn--primary" disabled={!ready || busy} onClick={send}>{busy ? 'Envoi…' : 'Envoyer'}</button>
            <button type="button" className="abtn abtn--ghost" disabled={!canPreview || previewing || busy} onClick={showPreview}
              title="Voir l’e-mail tel que le destinataire le recevra">
              {previewing ? 'Préparation…' : 'Aperçu'}
            </button>
            {draftState && (
              <span className={`mbox__draft-state ${draftState === 'error' ? 'is-error' : ''}`} role="status">
                {draftState === 'saving' && 'Enregistrement du brouillon…'}
                {draftState === 'saved' && 'Brouillon enregistré'}
                {draftState === 'error' && 'Le brouillon n’a pas pu être enregistré.'}
              </span>
            )}
          </div>
        </div>
        <TemplatesPanel
          nature="diffusion"
          fixedNature
          selectedId={template?.id}
          onSelect={applyTemplate}
          load={loadTemplates}
        />
        </div>
      </div>
      {preview !== null && <EmailPreview html={preview.html} title={preview.title} onClose={() => setPreview(null)} />}
    </div>
  );
};

export default NewMessageDialog;
