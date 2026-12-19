import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteMessages, disconnectMailbox, disconnectSupportMailbox, downloadAttachment, getDraft, getMailboxCounters, getMessage, getMessages,
  getReplyDraft, markAllRead, markMessageRead, previewReply, replyToMessage, saveDraft,
} from '../../../lib/api/mailboxApi';
import AddressField, { addressesValid, readAddresses } from './AddressField';
import EmailPreview from './EmailPreview';
import MailboxConnect from './MailboxConnect';
import NewMessageDialog from './NewMessageDialog';

/**
 * LA MESSAGERIE — reprise À L'IDENTIQUE de School IA (Mails › Messagerie), dans l'identité Mimiarte.
 *
 * LE CORPS DES MESSAGES EST DU CONTENU HOSTILE : n'importe qui peut écrire à support@mimiarte.com, et cet écran tourne
 * dans une session d'administration. Le HTML reçu a été nettoyé par le serveur ET il est affiché dans un cadre isolé
 * (sandbox vide : ni script, ni accès à la page). Deux barrières, dont aucune ne suffirait seule.
 *
 * DEUX BOÎTES : « Ma boîte » (la vôtre, @mimiarte.com, une fois connectée) et « Support » (la boîte commune, toujours
 * connectée). TROIS DOSSIERS : réception, envoyés, brouillons ; dix messages par page. Une réponse non envoyée est gardée
 * en brouillon au fil de la frappe.
 */
export const FOLDERS = [
  { id: 'reception', label: 'Boîte de réception' },
  { id: 'envoyes', label: 'Messages envoyés' },
  { id: 'brouillons', label: 'Brouillons' },
];

const PER_PAGE = 10;

// Le courriel à sa largeur sur ordinateur, ramené à celle de l'écran sur téléphone (contenu inchangé, toujours sans script).
// Liens : TOUJOURS dans un nouvel onglet (<base target="_blank">), sans référent. Dans le cadre lui-même, la plupart des
// sites refusent de s'afficher (ex. « Confirm now » de Facebook : page cassée).
const READING = '<base target="_blank"><meta name="referrer" content="no-referrer">'
  + '<meta name="viewport" content="width=device-width, initial-scale=1">'
  + '<style>html,body{margin:0;padding:8px;overflow-wrap:anywhere;-webkit-text-size-adjust:100%;background:#fff}'
  + 'table,div,td,th,img,p,h1,h2,h3,blockquote{max-width:100%!important;box-sizing:border-box}img{height:auto!important}'
  + 'td,th,p,a,span,h1,h2,h3,blockquote{overflow-wrap:anywhere;word-break:break-word}pre{white-space:pre-wrap}'
  // Le gabarit des e-mails fait 600 px (style en ligne) : dans un cadre plus étroit, il prend toute la largeur
  // au lieu de déborder (plus de défilement horizontal).
  + '@media (max-width:640px){table[width],table[style*="width"]{width:100%!important;table-layout:fixed}td[width]{width:auto!important}}</style>';
// Droits du cadre de lecture : ouvrir un lien dans un NOUVEL onglet, qui sort du cadre isolé (sinon la page ouverte
// hériterait du cadre et ne fonctionnerait pas). JAMAIS allow-scripts ni allow-same-origin : le message reste inerte.
export const READING_SANDBOX = 'allow-popups allow-popups-to-escape-sandbox';
export const forReading = (html, zoom = 100) => READING + (zoom !== 100 ? `<style>html{zoom:${zoom / 100}}</style>` : '') + (html ?? '');
const ZOOMS = [50, 60, 70, 80, 90, 100];

/** « Re : … », sans doubler le « Re ». */
export const replySubject = (subject) => (/^re\s*:/i.test(subject ?? '') ? subject : `Re : ${subject || 'Votre message'}`);

/** Les pages à montrer : 1 2 … 23 (la première, la dernière, et autour de la page en cours). */
export const pageList = (current, total) => {
  const keep = new Set([0, total - 1, current - 1, current, current + 1]);
  const out = [];
  for (let i = 0; i < total; i += 1) {
    if (keep.has(i)) out.push(i);
    else if (out[out.length - 1] !== '…') out.push('…');
  }
  return out;
};

/** « Répondre à tous » : les autres personnes du fil, sauf la boîte elle-même et la personne à qui l'on répond. */
export const othersInThread = (message, ownAddress) => {
  if (!message) return [];
  const main = (message.replyTo || message.fromAddress || '').toLowerCase();
  const me = (ownAddress || '').toLowerCase();
  const seen = new Set();
  return [...(message.recipients ?? []), ...(message.copies ?? [])]
    .map((a) => a?.address).filter(Boolean)
    .filter((a) => {
      const k = a.toLowerCase();
      if (k === main || k === me || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
};

const inClear = (a) => (a?.name && a.name.toLowerCase() !== a.address?.toLowerCase() ? `${a.name} <${a.address}>` : a?.address);

const FolderBadge = ({ folder, counters, unread }) => {
  if (folder === 'reception' && unread > 0) return <span className="mbox__folder-count" title={`${unread} non lu(s)`}>{unread}</span>;
  const n = counters[folder];
  if (!n) return null;
  return <span className={`mbox__folder-count mbox__folder-count--${folder}`}>{n > 999 ? '999+' : n}</span>;
};

const Pager = ({ page, pages, onPage, busy }) => {
  if (pages <= 1) return null;
  return (
    <nav className="mbox__pager" aria-label="Pages du dossier">
      <button type="button" disabled={page === 0 || busy} onClick={() => onPage(page - 1)}>Précédent</button>
      {pageList(page, pages).map((p, i) => (p === '…'
        ? <span key={`e${i}`} className="mbox__pager-gap">…</span>
        : <button key={p} type="button" className={p === page ? 'is-active' : ''} aria-current={p === page ? 'page' : undefined}
          disabled={busy} onClick={() => onPage(p)}>{p + 1}</button>))}
      <button type="button" disabled={page >= pages - 1 || busy} onClick={() => onPage(page + 1)}>Suivant</button>
    </nav>
  );
};

const Messagerie = ({ mailbox = 'moi', supportAddress = 'support@mimiarte.com', domain = 'mimiarte.com', contacts = [], isSuperAdmin = false }) => {
  const isSupport = mailbox === 'support';
  const [folder, setFolder] = useState('reception');
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [unread, setUnread] = useState(0);
  const [messages, setMessages] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selection, setSelection] = useState(() => new Set());
  const [deleting, setDeleting] = useState(false);
  const [address, setAddress] = useState(null);
  const [toConnect, setToConnect] = useState(null);
  const [error, setError] = useState(null);

  const [open, setOpen] = useState(null);
  const [openFolder, setOpenFolder] = useState('reception');
  const [loadingBody, setLoadingBody] = useState(false);
  const [images, setImages] = useState(false);
  const [big, setBig] = useState(false);
  const [zoom, setZoom] = useState(() => {
    try { const z = Number(localStorage.getItem('mimiarte.messagerie.zoom')); return ZOOMS.includes(z) ? z : 80; } catch { return 80; }
  });
  const changeZoom = (dir) => setZoom((z) => {
    const next = ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, ZOOMS.indexOf(z) + dir))];
    try { localStorage.setItem('mimiarte.messagerie.zoom', String(next)); } catch { /* navigation privée */ }
    return next;
  });

  useEffect(() => {
    if (!big) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') setBig(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [big]);

  // LES PASTILLES DES DOSSIERS, relues quand elles changent (envoi, suppression, brouillon, rafraîchissement).
  const [counters, setCounters] = useState({ reception: null, envoyes: null, brouillons: null });
  const countersLoaded = useRef(false);
  const loadCounters = useCallback(async () => {
    try {
      const { data } = await getMailboxCounters(mailbox);
      if (!data) return;
      if (data.error) { setCounters((c) => ({ ...c, brouillons: data.drafts })); return; }
      setCounters({ reception: data.inbox, envoyes: data.sent, brouillons: data.drafts });
      setUnread(data.unread ?? 0);
      countersLoaded.current = true;
    } catch { /* sans compteurs, les dossiers restent sans pastille */ }
  }, [mailbox]);

  const [writing, setWriting] = useState(null);

  const [reply, setReply] = useState('');
  const [cc, setCc] = useState([]);
  const [bcc, setBcc] = useState([]);
  const [ccOpen, setCcOpen] = useState(false);
  const [bccOpen, setBccOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [replyPreview, setReplyPreview] = useState(null);   // { html, title } : la réponse telle qu'elle partira
  const [previewing, setPreviewing] = useState(false);
  const [sent, setSent] = useState(null);

  // LE BROUILLON, ENREGISTRÉ AU FIL DE LA FRAPPE : une pause d'une seconde et demie ; changer de message l'enregistre aussitôt.
  const [draftState, setDraftState] = useState(null);
  const timer = useRef(null);
  const pending = useRef(null);

  const saveNow = useCallback(async () => {
    clearTimeout(timer.current);
    timer.current = null;
    const d = pending.current;
    if (!d) return;
    pending.current = null;
    setDraftState({ state: 'saving' });
    try {
      await saveDraft(d, mailbox);
      const kept = d.body.trim() !== '' || d.cc.length > 0 || d.bcc.length > 0;
      setDraftState(kept ? { state: 'saved', at: new Date() } : null);
      loadCounters();
      setMessages((list) => list?.map((m) => (m.id === d.originId && m.hasDraft !== undefined ? { ...m, hasDraft: kept } : m)));
    } catch {
      setDraftState({ state: 'error' });
    }
  }, [mailbox, loadCounters]);

  const saveRef = useRef(saveNow);
  saveRef.current = saveNow;
  useEffect(() => () => { saveRef.current(); }, []);

  const load = useCallback(async (wantedFolder = folder, wantedPage = page) => {
    setError(null);
    setLoading(true);
    try {
      const { data } = await getMessages(mailbox, wantedFolder, wantedPage + 1);
      setToConnect(null);
      setAddress(data?.address ?? null);
      if ((data?.messages ?? []).length === 0 && wantedPage > 0 && (data?.total ?? 0) > 0) { setPage(wantedPage - 1); return; }
      setMessages(data?.messages ?? []);
      setTotal(data?.total ?? (data?.messages ?? []).length);
      setCounters((c) => ({ ...c, [wantedFolder]: data?.total ?? c[wantedFolder] }));
      if (wantedFolder === 'reception') setUnread(data?.unread ?? 0);
      setSelection(new Set());
      // UNE BOÎTE INJOIGNABLE N'EST PAS UNE BOÎTE VIDE.
      if (data?.error) setError(`La boîte n’a pas pu être lue : ${data.error}`);
    } catch (e) {
      // Première visite, mot de passe à ressaisir, Support non configuré : un formulaire ou une explication, pas une erreur.
      if (e?.response?.status === 409) { setToConnect(e.response.data ?? { code: 'a_configurer' }); setMessages([]); return; }
      if (e?.response?.status === 403) { setError(e.response.data?.message ?? 'Vous n’avez pas accès à cette boîte.'); setMessages([]); return; }
      setError('La boîte n’a pas pu être consultée.');
      setMessages([]);
    } finally {
      setLoading(false);
      if (!countersLoaded.current) loadCounters();
    }
  }, [mailbox, folder, page, loadCounters]);

  useEffect(() => { load(); }, [load]);

  const disconnect = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Déconnecter votre boîte ? Le mot de passe enregistré sera effacé.')) return;
    try { await disconnectMailbox(); } finally { setOpen(null); load(); }
  };

  // LE SUPER-ADMIN change ou retire le mot de passe du Support depuis l'écran.
  const disconnectSupport = async () => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Déconnecter la boîte Support ? Le mot de passe enregistré sera effacé ; vous pourrez en saisir un nouveau.')) return;
    try { await disconnectSupportMailbox(); } catch (e) { setError(e?.response?.data?.message ?? 'La boîte Support n’a pas pu être déconnectée.'); return; }
    setOpen(null);
    setToConnect({ code: 'support_non_configure', canConnect: true });
  };

  const changeFolder = (next) => {
    if (next === folder) return;
    saveNow();
    setOpen(null);
    setDraftState(null);
    setMessages(null);
    setPage(0);
    setFolder(next);
  };

  const closeWriting = () => { setWriting(null); load(); loadCounters(); };
  const closeMessage = () => { saveNow(); setOpen(null); setBig(false); };

  const openMessage = async (m) => {
    await saveNow();
    // Un brouillon de nouveau message se reprend dans sa fenêtre.
    if (folder === 'brouillons' && !m.originId) {
      try { const { data } = await getDraft(m.id, mailbox); setWriting({ draft: data }); } catch { setError('Ce brouillon n’a pas pu être ouvert.'); }
      return;
    }
    setLoadingBody(true);
    setSent(null);
    setError(null);
    setDraftState(null);
    setImages(false);
    const fromDrafts = folder === 'brouillons';
    const id = fromDrafts ? m.originId : m.id;
    const readIn = fromDrafts ? 'reception' : folder;
    try {
      const withDraft = fromDrafts || (folder === 'reception' && m.hasDraft);
      const [reading, draft] = await Promise.all([
        getMessage(id, false, mailbox, readIn),
        withDraft ? getReplyDraft(id, mailbox).catch(() => null) : Promise.resolve(null),
      ]);
      setOpen(reading.data);
      setOpenFolder(readIn);
      setReply(draft?.data?.body ?? '');
      const dCc = readAddresses(draft?.data?.cc);
      const dBcc = readAddresses(draft?.data?.bcc);
      setCc(dCc);
      setBcc(dBcc);
      setCcOpen(dCc.length > 0);
      setBccOpen(dBcc.length > 0);
      if (draft?.data) setDraftState({ state: 'saved', at: new Date(draft.data.updatedAt) });
      if (folder === 'reception' && !m.read) {
        setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, read: true } : x)));
        setUnread((n) => Math.max(0, n - 1));
      }
    } catch {
      setOpen(null);
      setError(fromDrafts
        ? 'Le message auquel ce brouillon répond n’existe plus dans la boîte de réception. Vous pouvez supprimer le brouillon.'
        : 'Ce message n’a pas pu être ouvert. Il a peut-être été supprimé.');
    } finally {
      setLoadingBody(false);
    }
  };

  const [downloading, setDownloading] = useState(null);
  const download = async (p) => {
    setDownloading(p.fileName);
    try {
      const { data } = await downloadAttachment(open.id, p.fileName, mailbox, openFolder);
      const href = URL.createObjectURL(new Blob([data], { type: p.contentType || data.type }));
      const link = document.createElement('a');
      link.href = href;
      link.download = p.fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(href), 60000);
    } catch {
      setError(`« ${p.fileName} » n’a pas pu être téléchargé.`);
    } finally {
      setDownloading(null);
    }
  };

  const showImages = async () => {
    try {
      const { data } = await getMessage(open.id, true, mailbox, openFolder);
      setOpen(data);
      setImages(true);
    } catch {
      setError('Les images n’ont pas pu être chargées.');
    }
  };

  const toggleRead = async (m) => {
    const next = !m.read;
    setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, read: next } : x)));
    setUnread((n) => Math.max(0, n + (next ? -1 : 1)));
    try {
      await markMessageRead(m.id, next, mailbox, folder);
    } catch {
      setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, read: !next } : x)));
      setUnread((n) => Math.max(0, n + (next ? 1 : -1)));
    }
  };

  const planDraft = ({ body = reply, ccList = cc, bccList = bcc } = {}) => {
    pending.current = { originId: open.id, to: open.replyTo || open.fromAddress, subject: replySubject(open.subject), body, cc: ccList, bcc: bccList };
    clearTimeout(timer.current);
    timer.current = setTimeout(() => saveRef.current(), 1500);
  };
  const write = (text) => { setReply(text); if (sent) setSent(null); planDraft({ body: text }); };
  const changeCc = (list) => { setCc(list); planDraft({ ccList: list }); };
  const changeBcc = (list) => { setBcc(list); planDraft({ bccList: list }); };

  const ownAddress = isSupport ? supportAddress : address;
  const others = othersInThread(open, ownAddress);
  const toAll = others.length > 0 && others.every((a) => cc.some((c) => c.toLowerCase() === a.toLowerCase()));
  const replyToAll = (yes) => {
    const without = cc.filter((c) => !others.some((a) => a.toLowerCase() === c.toLowerCase()));
    const list = yes ? [...others, ...without] : without;
    setCc(list);
    setCcOpen(list.length > 0 || bccOpen);
    planDraft({ ccList: list });
  };
  const copiesReady = addressesValid(cc) && addressesValid(bcc);

  const send = async () => {
    if (!open || !reply.trim()) return;
    clearTimeout(timer.current);
    pending.current = null;
    setSending(true);
    setError(null);
    try {
      const { data } = await replyToMessage(open.id, { body: reply, cc, bcc }, mailbox);
      setSent(data ?? { message: 'Réponse envoyée.' });
      setReply('');
      setCc([]);
      setBcc([]);
      setCcOpen(false);
      setBccOpen(false);
      setDraftState(null);
      loadCounters();
      if (folder === 'brouillons') { setOpen(null); load(); }
      else setMessages((list) => list.map((m) => (m.id === open.id ? { ...m, answered: true, hasDraft: false } : m)));
    } catch (e) {
      setError(e?.response?.data?.detail
        ? `La réponse n’est pas partie — ${e.response.data.detail}`
        : (e?.response?.data?.message ?? 'La réponse n’est pas partie. Réessayez dans un instant.'));
    } finally {
      setSending(false);
    }
  };

  // L'aperçu est composé par le serveur EXACTEMENT comme à l'envoi : salutation, signature de la boîte, message cité, pied.
  const showReplyPreview = async () => {
    if (!open || !reply.trim()) return;
    setPreviewing(true);
    setError(null);
    try {
      const { data } = await previewReply(open.id, { body: reply, cc, bcc }, mailbox);
      setReplyPreview({ html: data.html, title: `Aperçu : ${data.subject}` });
    } catch (e) {
      setError(e?.response?.data?.message ?? 'L’aperçu n’a pas pu être préparé. Réessayez dans un instant.');
    } finally {
      setPreviewing(false);
    }
  };

  const pageIds = (messages ?? []).map((m) => m.id);
  const allChecked = pageIds.length > 0 && pageIds.every((id) => selection.has(id));
  const check = (id) => setSelection((before) => { const after = new Set(before); if (after.has(id)) after.delete(id); else after.add(id); return after; });
  const checkAll = () => setSelection(allChecked ? new Set() : new Set(pageIds));

  const [markingAll, setMarkingAll] = useState(false);
  const readAll = async () => {
    setMarkingAll(true);
    setError(null);
    try {
      await markAllRead(mailbox, folder);
      setMessages((list) => list?.map((m) => ({ ...m, read: true })));
      setUnread(0);
      loadCounters();
    } catch {
      setError('Le marquage de tous les messages a échoué. Réessayez dans un instant.');
    } finally {
      setMarkingAll(false);
    }
  };

  const remove = async () => {
    const ids = [...selection];
    if (ids.length === 0) return;
    const question = folder === 'brouillons'
      ? `Supprimer définitivement ${ids.length > 1 ? `ces ${ids.length} brouillons` : 'ce brouillon'} ?`
      : `Supprimer ${ids.length > 1 ? `ces ${ids.length} messages` : 'ce message'} ? Ils iront dans la corbeille de la boîte, d’où le webmail peut encore les récupérer.`;
    // eslint-disable-next-line no-alert
    if (!window.confirm(question)) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteMessages(ids, mailbox, folder);
      const openRemoved = open && messages.some((m) => selection.has(m.id)
        && (folder === 'brouillons' ? m.originId === open.id : m.id === open.id));
      if (openRemoved) { clearTimeout(timer.current); pending.current = null; setOpen(null); setReply(''); setDraftState(null); }
      await load();
      loadCounters();
    } catch (e) {
      setError(e?.response?.data?.detail ? `La suppression a échoué — ${e.response.data.detail}` : 'La suppression a échoué. Réessayez dans un instant.');
    } finally {
      setDeleting(false);
    }
  };

  if (isSupport && toConnect) {
    // La boîte Support se connecte depuis l'écran, par le super-admin ; les autres l'attendent.
    if (toConnect.canConnect || isSuperAdmin) {
      return <MailboxConnect support code={toConnect.code} address={supportAddress} domain={domain} onConnected={() => { setToConnect(null); load(); }} />;
    }
    return (
      <div className="mbox__empty">
        <strong>La boîte Support n’est pas encore connectée par le super-admin.</strong>
        <p>Elle apparaîtra ici dès qu’il l’aura connectée.</p>
      </div>
    );
  }
  if (toConnect) {
    return <MailboxConnect code={toConnect.code} address={toConnect.address} message={toConnect.message} domain={domain} onConnected={() => load()} />;
  }

  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const isSent = folder === 'envoyes';
  const isDrafts = folder === 'brouillons';
  const who = (m) => (isSent || isDrafts ? m.toName || m.toAddress || '—' : m.fromName || m.fromAddress || '—');
  const emptyText = (error && !isDrafts && 'La boîte n’a pas pu être lue — voir le message ci-dessus.')
    || (isDrafts && 'Aucun brouillon. Une réponse commencée et pas encore envoyée se range ici.')
    || (isSent && 'Aucun message envoyé.')
    || 'Aucun message dans la boîte.';

  return (
    <div className="mbox">
      {error && <div className="alert alert--error" role="alert">{error}</div>}

      {writing && (
        <NewMessageDialog mailbox={mailbox} fromAddress={ownAddress} draft={writing.draft} suggestions={contacts} onClose={closeWriting} />
      )}

      {/* LA BOÎTE OUVERTE, EN VALEUR : l'adresse en grand, les compteurs en pastilles, les actions à droite. */}
      <div className="mbox__bar">
        <div className="mbox__account">
          <span className="mbox__account-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3.5 7l8.5 6 8.5-6" />
            </svg>
          </span>
          <span className="mbox__account-text">
            <span className="mbox__account-label">{isSupport ? 'Boîte commune du support' : 'Votre boîte mail'}</span>
            <strong className="mbox__account-address">{ownAddress}</strong>
          </span>
          <span className="mbox__account-figures">
            <span className="mbox__pill">{total} {isDrafts ? `brouillon${total > 1 ? 's' : ''}` : `message${total > 1 ? 's' : ''}`}</span>
            {folder === 'reception' && unread > 0 && <span className="mbox__pill mbox__pill--unread">{unread} non lu{unread > 1 ? 's' : ''}</span>}
          </span>
        </div>
        <div className="mbox__bar-actions">
          {!isSupport && address && <button type="button" className="abtn abtn--ghost abtn--sm" onClick={disconnect}>Déconnecter</button>}
          {isSupport && isSuperAdmin && (
            <button type="button" className="abtn abtn--ghost abtn--sm" onClick={disconnectSupport}>Déconnecter / changer le mot de passe</button>
          )}
          <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => { load(); loadCounters(); }}>Rafraîchir</button>
        </div>
      </div>

      <div className="mbox__folders" role="tablist" aria-label="Dossiers de la boîte">
        <button type="button" className="mbox__write" onClick={() => setWriting({ draft: null })}>
          <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
          </svg>
          Écrire un nouveau message
        </button>
        {FOLDERS.map((f) => (
          <button key={f.id} type="button" role="tab" aria-selected={folder === f.id}
            className={`mbox__folder ${folder === f.id ? 'is-active' : ''}`} onClick={() => changeFolder(f.id)}>
            {f.label}
            <FolderBadge folder={f.id} counters={counters} unread={unread} />
          </button>
        ))}
      </div>

      <div className="mbox__grid">
        {/* ---------------------------------------------------------------- liste */}
        <div className="mbox__column">
          {messages && messages.length > 0 && (
            <div className="mbox__selection">
              <label className="mbox__all"><input type="checkbox" checked={allChecked} onChange={checkAll} /> Tout sélectionner</label>
              {(unread > 0 || messages.some((m) => !m.read)) && folder === 'reception' && (
                <button type="button" className="mbox__link" onClick={readAll} disabled={markingAll}>{markingAll ? 'Marquage…' : 'Tout marquer lu'}</button>
              )}
              {selection.size > 0 && (
                <button type="button" className="abtn abtn--danger-text abtn--sm" onClick={remove} disabled={deleting}>
                  {deleting ? 'Suppression…' : `Supprimer (${selection.size})`}
                </button>
              )}
            </div>
          )}

          {!messages ? <p className="state">Ouverture du dossier…</p> : (
            <ul className={`mbox__list ${loading ? 'is-loading' : ''}`}>
              {messages.length === 0 && <li className="mbox__none">{emptyText}</li>}
              {messages.map((m) => {
                const isOpen = open && (isDrafts ? m.originId === open.id : openFolder === folder && m.id === open.id);
                return (
                  <li key={m.id} className={['mbox__row', m.read ? '' : 'is-unread', isOpen ? 'is-open' : '', selection.has(m.id) ? 'is-checked' : ''].join(' ')}>
                    <input type="checkbox" className="mbox__check" checked={selection.has(m.id)} onChange={() => check(m.id)}
                      aria-label={`Sélectionner « ${m.subject || '(sans objet)'} »`} />
                    <button type="button" className="mbox__open" onClick={() => openMessage(m)}>
                      <span className="mbox__initial" aria-hidden="true">{who(m).trim().charAt(0).toUpperCase()}</span>
                      <span className="mbox__from">{(isSent || isDrafts) && <span className="muted">À : </span>}{who(m)}</span>
                      <span className="mbox__subject">{m.subject || '(sans objet)'}</span>
                      <span className="mbox__excerpt">{m.excerpt}</span>
                      <span className="mbox__meta">
                        {new Date(m.date).toLocaleDateString('fr-FR')}
                        {m.hasAttachments && <span title="Pièce jointe"> 📎</span>}
                        {!m.read && <span className="mbox__tag mbox__tag--unread">non lu</span>}
                        {m.answered && <span className="mbox__tag">répondu</span>}
                        {(isDrafts || m.hasDraft) && <span className="mbox__tag mbox__tag--draft">brouillon</span>}
                      </span>
                    </button>
                    {folder === 'reception' && (
                      <button type="button" className="mbox__link mbox__link--mini" onClick={() => toggleRead(m)}>{m.read ? 'Marquer non lu' : 'Marquer lu'}</button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <Pager page={Math.min(page, pages - 1)} pages={pages} onPage={setPage} busy={loading} />
        </div>

        {/* -------------------------------------------------------------- lecture */}
        <div className={`mbox__reading ${open || loadingBody ? 'is-reading' : ''}`}>
          {(open || loadingBody) && (
            <button type="button" className="mbox__back" onClick={closeMessage}>‹ Retour à la liste</button>
          )}
          {loadingBody && <p className="state">Ouverture du message…</p>}
          {!loadingBody && !open && (
            <p className="mbox__invite">
              {isDrafts ? 'Choisissez un brouillon à gauche pour reprendre votre réponse.'
                : isSent ? 'Choisissez un message à gauche pour le relire.' : 'Choisissez un message à gauche pour le lire et y répondre.'}
            </p>
          )}

          {!loadingBody && open && (
            <>
              <div className="mbox__head">
                <h3>{open.subject || '(sans objet)'}</h3>
                <p>
                  {openFolder === 'envoyes'
                    ? <>À : {open.toName ? `${open.toName} — ` : ''}<a href={`mailto:${open.toAddress}`}>{open.toAddress}</a></>
                    : <>{open.fromName ? `${open.fromName} — ` : ''}<a href={`mailto:${open.fromAddress}`}>{open.fromAddress}</a></>}
                  {' · '}{new Date(open.date).toLocaleString('fr-FR')}
                </p>
                {((open.recipients?.length ?? 0) > 1 || (open.copies?.length ?? 0) > 0) && (
                  <p className="mbox__head-copies">
                    <span>À : {open.recipients.map(inClear).join(', ')}</span>
                    {open.copies?.length > 0 && <span>Cc : {open.copies.map(inClear).join(', ')}</span>}
                  </p>
                )}
              </div>

              {open.imagesBlocked && !images && (
                <div className="mbox__blocked">
                  <span>Les images distantes sont bloquées. Elles servent souvent à savoir si vous avez ouvert le message.</span>
                  <button type="button" className="abtn abtn--ghost abtn--sm" onClick={showImages}>Afficher les images</button>
                </div>
              )}

              {/* LE CADRE ISOLÉ, SECONDE BARRIÈRE : sandbox VIDE, le contenu ne peut que s'afficher. */}
              <div className="mbox__preview">
                <button type="button" className="mbox__enlarge" onClick={() => setBig(true)}><span aria-hidden="true">⤢</span> Agrandir</button>
                {open.html
                  ? <iframe title="Contenu du message" className="mbox__body" sandbox={READING_SANDBOX} srcDoc={forReading(open.html)} />
                  : <pre className="mbox__body-text">{open.text || '(message vide)'}</pre>}
              </div>

              {big && (
                <div className="mbox-modal" onMouseDown={(e) => { if (e.target === e.currentTarget) setBig(false); }}>
                  <div className="mbox-modal__box mbox-big" role="dialog" aria-modal="true" aria-label={open.subject || 'Le message'}>
                    <header className="mbox-modal__head">
                      <div>
                        <h3>{open.subject || '(sans objet)'}</h3>
                        <p className="muted">{openFolder === 'envoyes' ? `À : ${open.toAddress ?? ''}` : `${open.fromName ? `${open.fromName} — ` : ''}${open.fromAddress ?? ''}`} · {new Date(open.date).toLocaleString('fr-FR')}</p>
                      </div>
                      {open.html && (
                        <div className="mbox-big__zoom" role="group" aria-label="Taille de l’aperçu">
                          <button type="button" onClick={() => changeZoom(-1)} disabled={zoom === ZOOMS[0]} aria-label="Réduire">−</button>
                          <span>{zoom} %</span>
                          <button type="button" onClick={() => changeZoom(1)} disabled={zoom === ZOOMS[ZOOMS.length - 1]} aria-label="Agrandir le texte">+</button>
                        </div>
                      )}
                      <button type="button" className="mbox-modal__close" aria-label="Fermer" onClick={() => setBig(false)}>×</button>
                    </header>
                    {open.html
                      ? <iframe title="Le message en grand" className="mbox-big__body" sandbox={READING_SANDBOX} srcDoc={forReading(open.html, zoom)} />
                      : <pre className="mbox__body-text mbox-big__text">{open.text || '(message vide)'}</pre>}
                    <div className="mbox-big__foot"><button type="button" className="abtn abtn--ghost" onClick={() => setBig(false)}>Fermer le message</button></div>
                  </div>
                </div>
              )}

              {open.attachments?.length > 0 && (
                <div className="mbox__attachments">
                  <strong>Pièces jointes</strong>
                  <ul>
                    {open.attachments.map((p) => (
                      <li key={p.fileName}>
                        <button type="button" className="mbox__attachment" onClick={() => download(p)} disabled={downloading === p.fileName}>
                          <span aria-hidden="true">📎</span>
                          <span className="mbox__attachment-name">{p.fileName}</span>
                          {p.size > 0 && <span className="muted">{p.size < 1048576 ? `${Math.max(1, Math.round(p.size / 1024))} Ko` : `${(p.size / 1048576).toFixed(1).replace('.', ',')} Mo`}</span>}
                          <span className="mbox__attachment-action">{downloading === p.fileName ? 'Téléchargement…' : 'Télécharger'}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* ------------------------------------------------------- réponse (aux messages reçus) */}
              {openFolder === 'reception' && (
                <div className="mbox__reply">
                  <span className="mbox__salutation">
                    Inutile d’écrire « Bonjour » : la formule de salutation, avec le nom de la personne, est ajoutée automatiquement en haut du message.
                  </span>
                  {others.length > 0 && (
                    <div className="mbox__reply-mode" role="group" aria-label="À qui répondre">
                      <button type="button" className={toAll ? '' : 'is-active'} aria-pressed={!toAll} onClick={() => replyToAll(false)}>↩ Répondre</button>
                      <button type="button" className={toAll ? 'is-active' : ''} aria-pressed={toAll} onClick={() => replyToAll(true)}>
                        ↩↩ Répondre à tous <span className="mbox__pill">{others.length + 1}</span>
                      </button>
                    </div>
                  )}
                  <div className="mbox__dest">
                    <span className="mbox__dest-label">À</span>
                    <span className="mbox__dest-value">{open.replyTo || open.fromAddress}</span>
                    <span className="mbox__dest-links">
                      {!ccOpen && <button type="button" onClick={() => setCcOpen(true)}>Cc</button>}
                      {!bccOpen && <button type="button" onClick={() => setBccOpen(true)}>Cci</button>}
                    </span>
                  </div>
                  {ccOpen && <AddressField id="msg-cc" label="Cc" value={cc} onChange={changeCc} suggestions={contacts} autoFocus={cc.length === 0} />}
                  {bccOpen && <AddressField id="msg-cci" label="Cci" value={bcc} onChange={changeBcc} suggestions={contacts} autoFocus={bcc.length === 0} placeholder="Copie cachée : les autres ne la verront pas" />}

                  <label className="field__label" htmlFor="msg-reply">Votre réponse</label>
                  <textarea id="msg-reply" rows={8} value={reply} onChange={(e) => write(e.target.value)} onBlur={saveNow}
                    placeholder={'Votre message…\n\nUne ligne vide sépare deux paragraphes.'} />

                  <span className="field__hint">
                    {isSupport
                      ? <>Elle partira de <strong>{supportAddress}</strong>, mise en page aux couleurs du site, avec la signature du Support, et rattachée à ce fil de discussion.</>
                      : <>Elle partira de <strong>{address ?? 'votre adresse'}</strong>, mise en page aux couleurs du site, avec votre signature, et rattachée à ce fil de discussion.</>}
                    {' '}Tant qu’elle n’est pas envoyée, elle est gardée dans « Brouillons ».
                    {open.replyTo && <> <strong>Elle ira à {open.replyTo}</strong>, l’adresse de réponse indiquée par l’expéditeur.</>}
                  </span>

                  <div className="mbox__reply-actions">
                    <button type="button" className="abtn abtn--primary" disabled={sending || !reply.trim() || !copiesReady} onClick={send}>
                      {sending ? 'Envoi…' : toAll ? 'Envoyer à tous' : 'Envoyer la réponse'}
                    </button>
                    <button type="button" className="abtn abtn--ghost" disabled={sending || previewing || !reply.trim()} onClick={showReplyPreview}
                      title="Voir la réponse telle que le destinataire la recevra">
                      {previewing ? 'Préparation…' : 'Aperçu'}
                    </button>
                    {!sent && draftState && (
                      <span className={`mbox__draft-state ${draftState.state === 'error' ? 'is-error' : ''}`} role="status">
                        {draftState.state === 'saving' && 'Enregistrement du brouillon…'}
                        {draftState.state === 'saved' && `Brouillon enregistré à ${draftState.at.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`}
                        {draftState.state === 'error' && 'Le brouillon n’a pas pu être enregistré.'}
                      </span>
                    )}
                    {sent && (
                      <span className="mbox__sent" role="status">
                        Envoyée à <strong>{sent.recipient}</strong>
                        {sent.cc?.length > 0 && <> · en copie : {sent.cc.join(', ')}</>}
                        {sent.bcc?.length > 0 && <> · en copie cachée : {sent.bcc.join(', ')}</>}
                        {sent.serverReply && <> · <code>{sent.serverReply}</code></>}
                        {sent.copySaved === false && <em> · copie non déposée dans Envoyés</em>}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      {replyPreview !== null && <EmailPreview html={replyPreview.html} title={replyPreview.title} onClose={() => setReplyPreview(null)} />}
    </div>
  );
};

export default Messagerie;
