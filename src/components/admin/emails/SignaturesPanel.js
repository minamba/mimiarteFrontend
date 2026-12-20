import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import {
  assignSignature, createSignature, deleteSignature, getSignatures, previewSignature, previewSignerSignature, setSignatureDisplay, updateSignature,
} from '../../../lib/api/emailAdminApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { useAdminAccess } from '../AdminAccess';
import ConfirmDialog from '../ConfirmDialog';
import EmailPreview from './EmailPreview';

const EMPTY = {
  id: null, name: '', closing: '', freeLine: '', phone: '', showRole: true, showEmail: true, showSite: true, color: '#151515', isDefault: false,
};

// L'aperçu isolé : le HTML vient du serveur, déjà échappé. Aucun script ne peut s'y exécuter (pas de allow-scripts) ;
// allow-same-origin sert uniquement à MESURER la hauteur du contenu, pour afficher la signature entière, sans barre de défilement.
const Frame = ({ html, label }) => {
  const ref = useRef(null);
  const [height, setHeight] = useState(180);
  const measure = () => {
    const doc = ref.current?.contentDocument;
    if (doc?.documentElement) setHeight(Math.ceil(doc.documentElement.scrollHeight) + 2);
  };
  return (
    <iframe ref={ref} className="sigs__frame" title={label} sandbox="allow-same-origin" scrolling="no" onLoad={measure}
      style={{ height }}
      srcDoc={`<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;padding:12px 14px;background:#fff;font-family:Arial,sans-serif">${html ?? ''}</body></html>`} />
  );
};

export const TITLE_MAX = 80;
const EMAIL_RE = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

/** Ce que la signature affiche, vérifié comme le serveur : fonction de 80 caractères au plus, adresse valide (vides : défaut). */
export const displayProblem = (title, email) => {
  if ((title ?? '').trim().length > TITLE_MAX) return `La fonction tient en ${TITLE_MAX} caractères au plus.`;
  if ((email ?? '').trim() && !EMAIL_RE.test(email.trim())) return 'L’adresse affichée n’est pas une adresse e-mail valide.';
  return null;
};

/**
 * CE QUE LA SIGNATURE AFFICHE, PAR ATTRIBUTION (compte de l'équipe ou boîte Support) : la fonction sous le nom et
 * l'adresse e-mail (lien mailto:). Vides : le rôle (ou « Service client ») et l'adresse du compte (ou du Support).
 * L'aperçu suit la frappe ; le serveur échappe tout ce qui est saisi.
 */
const DisplayEditor = ({ row, model, isSupport, onSaved, onSample }) => {
  const [title, setTitle] = useState(row.title ?? '');
  const [email, setEmail] = useState(row.displayEmail ?? '');
  const [html, setHtml] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const problem = displayProblem(title, email);

  useEffect(() => {
    if (!model || problem) return undefined;
    const t = setTimeout(() => {
      previewSignature({ ...model, title, email, forSupport: isSupport, userId: isSupport ? null : row.userId })
        .then(({ data: h }) => setHtml(h)).catch(() => setHtml(''));
    }, 300);
    return () => clearTimeout(t);
  }, [model, title, email, isSupport, row.userId, problem]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await setSignatureDisplay(isSupport ? 'support' : row.userId, title.trim(), email.trim());
      onSaved();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const who = isSupport ? 'la boîte Support' : (row.email ?? 'ce compte');
  return (
    <div className="sigs__display">
      <div className="sigs__display-fields">
        <label className="field"><span className="field__label">Fonction sous le nom</span>
          <input value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} placeholder={row.defaultTitle ?? ''}
            aria-label={`Fonction affichée pour ${who}`} />
          <span className="field__hint">{title.length}/{TITLE_MAX} — vide : « {row.defaultTitle} »</span></label>
        <label className="field"><span className="field__label">Adresse affichée</span>
          <input type="email" value={email} maxLength={256} onChange={(e) => setEmail(e.target.value)} placeholder={row.defaultEmail ?? ''}
            aria-label={`Adresse affichée pour ${who}`} />
          <span className="field__hint">Vide : {row.defaultEmail}</span></label>
        {(problem || error) && <p className="alert alert--error" role="alert">{problem || error}</p>}
        <div className="sigs__display-actions">
          <button type="button" className="abtn abtn--primary abtn--sm" disabled={busy || Boolean(problem)} onClick={save}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
          <button type="button" className="abtn abtn--ghost abtn--sm" disabled={!html} onClick={() => onSample(html)}>Aperçu dans un e-mail</button>
        </div>
      </div>
      <div><p className="field__label">Aperçu</p><Frame html={html} label={`Aperçu de la signature de ${who}`} /></div>
    </div>
  );
};

// Exemple d'e-mail pour voir la signature en situation (bouton « Aperçu »), à la largeur réelle d'un e-mail (600 px).
export const sampleEmailWithSignature = (signatureHtml) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#f4f1ea;font-family:Arial,sans-serif;color:#151515">
<div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;padding:28px 26px;box-sizing:border-box">
<p style="margin:0 0 14px;font-size:15px;line-height:1.6">Bonjour Camille,</p>
<p style="margin:0 0 14px;font-size:15px;line-height:1.6">Merci pour votre message. Votre tableau « Montagnes de brume » part en impression cette semaine : vous recevrez le lien de suivi du colis dès son expédition.</p>
<p style="margin:0 0 22px;font-size:15px;line-height:1.6">Je reste à votre disposition pour toute question.</p>
${signatureHtml ?? ''}
</div></body></html>`;

/**
 * LES SIGNATURES — repris de School IA (sous-onglet « Signatures ») : des modèles qui terminent les messages écrits à
 * un client, attribués aux comptes de l'équipe. DES CHOIX, PAS DU CODE : formule, ligne libre, téléphone, ce qu'on
 * affiche, une couleur du site. Le nom, le rôle et l'adresse sont ceux de la personne qui écrit, au moment de l'envoi.
 * Les aperçus sont à VOTRE nom. Réservé au super-admin (le serveur le vérifie).
 */
const SignaturesPanel = () => {
  const access = useAdminAccess();
  const [data, setData] = useState(null);
  const [displayOpen, setDisplayOpen] = useState(null);   // la ligne dont on règle la fonction et l'adresse
  const [mine, setMine] = useState({ title: '', email: '' });   // les vôtres, dans le formulaire du modèle
  const [previews, setPreviews] = useState({});
  const [edit, setEdit] = useState(null);
  const [editPreview, setEditPreview] = useState('');
  const [modelPreview, setModelPreview] = useState(null);   // { name, html } : signature dans un exemple d'e-mail
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const [signerPreview, setSignerPreview] = useState(null);

  const load = useCallback(async () => {
    try {
      const { data: d } = await getSignatures();
      setData(d);
      const pairs = await Promise.all((d.models ?? []).map(async (m) => {
        try { return [m.id, (await previewSignature(m)).data]; } catch { return [m.id, '']; }
      }));
      setPreviews(Object.fromEntries(pairs));
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // L'aperçu de la saisie suit la frappe, un instant après.
  useEffect(() => {
    if (!edit) return undefined;
    const t = setTimeout(() => {
      if (displayProblem(mine.title, mine.email)) return;
      previewSignature({ ...edit, title: mine.title, email: mine.email }).then(({ data: h }) => setEditPreview(h)).catch(() => setEditPreview(''));
    }, 300);
    return () => clearTimeout(t);
  }, [edit, mine]);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (displayProblem(mine.title, mine.email)) throw new Error(displayProblem(mine.title, mine.email));
      if (edit.id) await updateSignature(edit.id, edit);
      else await createSignature(edit);
      // Votre fonction et votre adresse affichées, si vous les avez changées ici.
      const me = data?.signers?.find((x) => x.userId === access.userId);
      if (me && (mine.title !== (me.title ?? '') || mine.email !== (me.displayEmail ?? ''))) {
        await setSignatureDisplay(me.userId, mine.title.trim(), mine.email.trim());
      }
      setEdit(null);
      await load();
    } catch (err) {
      setError(err?.response ? getErrorMessage(err) : (err?.message || getErrorMessage(err)));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    const m = toDelete;
    setToDelete(null);
    try {
      await deleteSignature(m.id);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const assign = async (userId, value) => {
    setError(null);
    try {
      await assignSignature(userId, value ? Number(value) : null);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const showSigner = async (s) => {
    try {
      const { data: h } = await previewSignerSignature(s.userId);
      setSignerPreview({ who: s, html: `<!doctype html><html><body style="margin:0;padding:24px;background:#fff">${h}</body></html>` });
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (!data) return error ? <div className="alert alert--error" role="alert">{error}</div> : <p className="state">Lecture des signatures…</p>;

  const byDefault = data.models.find((m) => m.isDefault);
  const me = data.signers.find((x) => x.userId === access.userId);
  const modelOf = (row) => data.models.find((m) => m.id === row.signatureId) ?? byDefault;
  const startEdit = (model) => {
    setEdit(model);
    setEditPreview('');
    setMine({ title: me?.title ?? '', email: me?.displayEmail ?? '' });
  };
  const support = data.support;
  const field = (key) => (e) => setEdit((s) => ({ ...s, [key]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const fullName = (s) => [s.firstName, s.lastName].filter(Boolean).join(' ') || s.email;

  return (
    <section className="sigs">
      <header className="sigs__head">
        <p className="apage__sub">
          Elles terminent les messages écrits depuis la Messagerie : depuis « Ma boîte », au nom de celui qui écrit ; depuis
          la boîte Support, au nom du Support. La fonction sous le nom et l’adresse affichée se règlent ligne par ligne, plus bas.
          Les e-mails envoyés par no-reply@ (diffusions, compte, commandes) partent sans signature.
        </p>
        {!edit && <button type="button" className="abtn abtn--primary" onClick={() => startEdit(EMPTY)}>+ Nouveau modèle</button>}
      </header>

      {error && <div className="alert alert--error" role="alert">{error}</div>}

      {edit && (
        <form className="tform__card sigs__edit" onSubmit={save}>
          <h2 className="cdetail__title">{edit.id ? `Modifier « ${edit.name || 'le modèle'} »` : 'Nouveau modèle'}</h2>
          <div className="sigs__grid">
            <div>
              <label className="field"><span className="field__label">Nom du modèle</span>
                <input value={edit.name} onChange={field('name')} maxLength={60} required placeholder="Signature galerie" /></label>
              <label className="field"><span className="field__label">Formule de politesse</span>
                <input value={edit.closing ?? ''} onChange={field('closing')} maxLength={80} placeholder="Belle journée, (facultatif)" /></label>
              <label className="field"><span className="field__label">Ligne libre</span>
                <input value={edit.freeLine ?? ''} onChange={field('freeLine')} maxLength={160} placeholder="L’art de vivre, encadré à la commande." /></label>
              <label className="field"><span className="field__label">Téléphone</span>
                <input type="tel" value={edit.phone ?? ''} onChange={field('phone')} maxLength={30} placeholder="06 12 34 56 78 (facultatif)" /></label>
              <fieldset className="sigs__options">
                <legend>Afficher</legend>
                <label><input type="checkbox" checked={edit.showRole} onChange={field('showRole')} /> Le rôle</label>
                <label><input type="checkbox" checked={edit.showEmail} onChange={field('showEmail')} /> L’adresse e-mail</label>
                <label><input type="checkbox" checked={edit.showSite} onChange={field('showSite')} /> Le lien du site</label>
              </fieldset>
              <fieldset className="sigs__options">
                <legend>Couleur du nom</legend>
                <div className="sigs__colors">
                  {(data.colors ?? []).map((c) => (
                    <label key={c.value} className={`sigs__color ${edit.color === c.value ? 'is-chosen' : ''}`} style={{ '--swatch': c.value }} title={c.name}>
                      <input type="radio" name="sig-color" value={c.value} checked={edit.color === c.value} onChange={field('color')} aria-label={c.name} />
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="mails__check"><input type="checkbox" checked={edit.isDefault} onChange={field('isDefault')} /> Modèle par défaut (pour qui n’en a pas reçu d’autre)</label>
            </div>
            <div>
              <p className="field__label">Aperçu à votre nom</p>
              <label className="field"><span className="field__label">Votre fonction sous le nom</span>
                <input value={mine.title} maxLength={TITLE_MAX} onChange={(e) => setMine((x) => ({ ...x, title: e.target.value }))}
                  placeholder={me?.defaultTitle ?? 'Votre rôle'} /></label>
              <label className="field"><span className="field__label">Votre adresse affichée</span>
                <input type="email" value={mine.email} onChange={(e) => setMine((x) => ({ ...x, email: e.target.value }))}
                  placeholder={me?.defaultEmail ?? 'L’adresse de votre compte'} /></label>
              {displayProblem(mine.title, mine.email) && <p className="alert alert--error" role="alert">{displayProblem(mine.title, mine.email)}</p>}
              <Frame html={editPreview} label="Aperçu de la signature" />
              <button type="button" className="abtn abtn--ghost abtn--sm sigs__preview-btn" disabled={!editPreview}
                onClick={() => setModelPreview({ name: edit.name || 'nouveau modèle', html: sampleEmailWithSignature(editPreview) })}>
                Aperçu dans un e-mail
              </button>
            </div>
          </div>
          <div className="tform__actions">
            <button type="button" className="abtn abtn--ghost" onClick={() => setEdit(null)}>Annuler</button>
            <button type="submit" className="abtn abtn--primary" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
          </div>
        </form>
      )}

      <ul className="sigs__list">
        {data.models.map((m) => (
          <li key={m.id} className="tform__card">
            <div className="sigs__card-head">
              <strong>{m.name}</strong>
              {m.isDefault && <span className="tag tag--gold">Par défaut</span>}
              <span className="muted">{m.accountsCount} compte{m.accountsCount > 1 ? 's' : ''}</span>
            </div>
            <Frame html={previews[m.id]} label={`Aperçu de ${m.name}`} />
            <div className="sigs__card-actions">
              <button type="button" className="abtn abtn--ghost abtn--sm" disabled={!previews[m.id]}
                onClick={() => setModelPreview({ name: m.name, html: sampleEmailWithSignature(previews[m.id]) })}>Aperçu</button>
              <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => startEdit({ ...m })}>Modifier</button>
              {data.models.length > 1 && <button type="button" className="abtn abtn--danger-text abtn--sm" onClick={() => setToDelete(m)}>Supprimer</button>}
            </div>
          </li>
        ))}
      </ul>

      <section className="tform__card">
        <h2 className="cdetail__title">Qui signe avec quoi</h2>
        <p className="field__hint">
          La boîte Support et les comptes qui ouvrent l’administration. « Par défaut » suit le modèle par défaut s’il change.
          « Fonction et adresse » règle ce que la signature affiche sous le nom.
        </p>
        {data.signers.length === 0 && !support ? <p className="muted">Aucun compte de l’équipe trouvé.</p> : (
          <div className="ptable__wrap">
            <table className="ptable ptable--cards">
              <thead><tr><th scope="col">Compte</th><th scope="col">Rôle</th><th scope="col">Signature</th><th scope="col">Affiché</th><th scope="col">Aperçu</th></tr></thead>
              <tbody>
                {[...(support ? [{ ...support, userId: 'support', isSupportRow: true }] : []), ...data.signers].map((s) => (
                  <Fragment key={s.userId}>
                    <tr className={s.isSupportRow ? 'sigs__support-row' : ''}>
                      <td>
                        <strong>{s.isSupportRow ? `Boîte Support — ${s.name}` : fullName(s)}</strong><br />
                        <span className="muted">{s.isSupportRow ? s.address : s.email}</span>
                        {s.isSupportRow && !s.configured && <><br /><span className="tag">Mot de passe à poser sur le serveur</span></>}
                      </td>
                      <td>{s.isSupportRow ? 'Boîte commune' : s.roleName}</td>
                      <td>
                        <select value={s.signatureId ?? ''} onChange={(e) => assign(s.userId, e.target.value)}
                          aria-label={s.isSupportRow ? 'Signature de la boîte Support' : `Signature de ${s.email}`}>
                          <option value="">Par défaut{byDefault ? ` (${byDefault.name})` : ''}</option>
                          {data.models.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                      </td>
                      <td>
                        <span className="sigs__shown">{s.title || s.defaultTitle}<br /><span className="muted">{s.displayEmail || s.defaultEmail}</span></span>
                        <button type="button" className="abtn abtn--ghost abtn--sm" aria-expanded={displayOpen === s.userId}
                          aria-label={`Fonction et adresse : ${s.isSupportRow ? 'boîte Support' : s.email}`}
                          onClick={() => setDisplayOpen((o) => (o === s.userId ? null : s.userId))}>Fonction et adresse</button>
                      </td>
                      <td><button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => showSigner(s)}>Aperçu</button></td>
                    </tr>
                    {displayOpen === s.userId && (
                      <tr className="sigs__display-row">
                        <td colSpan={5}>
                          <DisplayEditor row={s} model={modelOf(s)} isSupport={Boolean(s.isSupportRow)}
                            onSaved={() => { setDisplayOpen(null); load(); }}
                            onSample={(h) => setModelPreview({ name: s.isSupportRow ? 'signature du Support' : fullName(s), html: sampleEmailWithSignature(h) })} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog open={Boolean(toDelete)} title="Supprimer ce modèle ?" confirmLabel="Supprimer" onCancel={() => setToDelete(null)} onConfirm={remove}>
        <p>Les comptes qui signaient avec « {toDelete?.name} » reprendront le modèle par défaut.</p>
      </ConfirmDialog>

      {signerPreview && (
        <EmailPreview html={signerPreview.html} title={signerPreview.who.isSupportRow ? 'Signature de la boîte Support' : `Signature de ${fullName(signerPreview.who)}`} onClose={() => setSignerPreview(null)} />
      )}
      {modelPreview && (
        <EmailPreview html={modelPreview.html} title={`Aperçu : ${modelPreview.name}`} onClose={() => setModelPreview(null)} />
      )}
    </section>
  );
};

export default SignaturesPanel;
