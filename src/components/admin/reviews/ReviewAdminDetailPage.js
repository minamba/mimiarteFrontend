import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  getAdminReview, publishReview, rejectReview, replyReview, resolveReviewReport, setReviewPhotoHidden,
} from '../../../lib/api/reviewApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { mediaUrl } from '../../../lib/images/media';
import AdminModal from '../users/AdminModal';
import ConfirmDialog from '../ConfirmDialog';
import { StarRating, starsText } from '../../reviews/Stars';
import { NEGATIVE_REMINDER, STATUS_TAGS, adminDateTime } from './reviewLabels';

// Fiche d'un avis (Admin · Avis) : texte, photos, commande et client liés, signalements, historique ;
// gestes : publier, refuser avec un motif de la liste, répondre publiquement, masquer une photo, traiter un signalement.
const ReviewAdminDetailPage = () => {
  const { id } = useParams();
  const location = useLocation();
  const back = location.state?.back ?? '';
  const [review, setReview] = useState(null);
  const [reasons, setReasons] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState(null);   // 'publish' | 'reject' | { report }
  const [rejectReason, setRejectReason] = useState('');
  const [rejectNote, setRejectNote] = useState('');
  const [resolution, setResolution] = useState('');
  const [reply, setReply] = useState('');
  const [dialogError, setDialogError] = useState(null);

  const load = (data) => {
    setReview(data.review);
    setReasons(data.rejectReasons ?? []);
    setReply(data.review.reply?.text ?? '');
  };

  useEffect(() => {
    let alive = true;
    setError(null);
    getAdminReview(id)
      .then(({ data }) => { if (alive) load(data); })
      .catch((e) => { if (alive) setError(e?.response?.status === 404 ? 'Avis introuvable.' : getErrorMessage(e)); });
    return () => { alive = false; };
  }, [id]);

  // Un geste : appel, fiche rafraîchie, message de confirmation (ou d'erreur, dans la fenêtre ouverte s'il y en a une).
  const act = (call, message) => {
    setBusy(true);
    setNotice(null);
    setDialogError(null);
    return call()
      .then(({ data }) => {
        load(data);
        setNotice(message);
        setDialog(null);
      })
      .catch((e) => (dialog ? setDialogError(getErrorMessage(e)) : setError(getErrorMessage(e))))
      .finally(() => setBusy(false));
  };

  if (error && !review) {
    return (
      <section className="apage">
        <Link className="acct__back" to={`/admin/avis${back}`}>← Avis</Link>
        <div className="alert alert--error" role="alert">{error}</div>
      </section>
    );
  }
  if (!review) return <section className="apage"><p className="state">Chargement de l’avis…</p></section>;

  const r = review;
  const tag = STATUS_TAGS[r.status];
  const openReports = r.reports.filter((x) => !x.handledAt);

  return (
    <section className="apage radmin">
      <Link className="acct__back" to={`/admin/avis${back}`}>← Avis</Link>
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Avis de {r.author}</h1>
          <p className="apage__sub">
            {tag && <span className={`tag ${tag.className}`}>{tag.label}</span>}{' '}
            Déposé le {adminDateTime(r.createdAt)}{r.updatedAt && <> · modifié le {adminDateTime(r.updatedAt)}</>}
          </p>
        </div>
        <div className="radmin__actions">
          {r.status !== 'publie' && (
            <button type="button" className="abtn abtn--primary" disabled={busy} onClick={() => setDialog('publish')}>Publier</button>
          )}
          {r.status !== 'refuse' && (
            <button type="button" className="abtn abtn--ghost" disabled={busy}
              onClick={() => { setRejectReason(''); setRejectNote(''); setDialogError(null); setDialog('reject'); }}>Refuser…</button>
          )}
        </div>
      </header>

      <p className="alert alert--info radmin__legal" role="note"><strong>Rappel légal.</strong> {NEGATIVE_REMINDER}</p>
      {notice && <div className="alert alert--success" role="status">{notice}</div>}
      {error && <div className="alert alert--error" role="alert">{error}</div>}

      <div className="radmin__grid">
        <div className="radmin__col">
          <article className="radmin__card">
            <h2 className="radmin__card-title">L’avis</h2>
            <p className="radmin__stars"><StarRating value={r.rating} size={18} /> <span>{starsText(r.rating)}</span></p>
            {r.title && <p className="radmin__review-title">{r.title}</p>}
            <div className="radmin__body">{r.body.split(/\n+/).map((p, i) => <p key={i}>{p}</p>)}</div>
            <dl className="radmin__facts">
              <div><dt>Publié sous le nom</dt><dd>{r.author}{r.city ? ` · ${r.city}` : ''}</dd></div>
              <div><dt>Consentement</dt><dd>{r.consent ? `Donné le ${adminDateTime(r.consentAt)}` : 'Non donné'}</dd></div>
              <div><dt>Date de l’expérience</dt><dd>{r.experienceAt ? `Livraison du ${adminDateTime(r.experienceAt)}` : '—'}</dd></div>
              {r.publishedAt && <div><dt>Publié le</dt><dd>{adminDateTime(r.publishedAt)}</dd></div>}
              {r.status === 'refuse' && <div><dt>Motif du refus</dt><dd>{r.rejectReasonLabel}{r.rejectNote ? ` — ${r.rejectNote}` : ''}</dd></div>}
              {r.moderatedBy && <div><dt>Dernière décision</dt><dd>{r.moderatedBy}, {adminDateTime(r.moderatedAt)}</dd></div>}
            </dl>
          </article>

          {r.photos.length > 0 && (
            <article className="radmin__card">
              <h2 className="radmin__card-title">Photos</h2>
              <ul className="radmin__photos">
                {r.photos.map((p, i) => (
                  <li key={p.id} className={p.hidden ? 'is-hidden' : ''}>
                    <a href={mediaUrl(p.url)} target="_blank" rel="noopener noreferrer"><img src={mediaUrl(p.url)} alt={`Envoi ${i + 1} du client`} /></a>
                    {p.hidden && <span className="tag tag--danger">Masquée</span>}
                    <button type="button" className="abtn abtn--ghost abtn--sm" disabled={busy}
                      onClick={() => act(() => setReviewPhotoHidden(r.id, p.id, !p.hidden), p.hidden ? 'Photo de nouveau affichée.' : 'Photo masquée : elle n’apparaît plus sur le site.')}>
                      {p.hidden ? 'Afficher' : 'Masquer'} la photo {i + 1}
                    </button>
                  </li>
                ))}
              </ul>
            </article>
          )}

          <article className="radmin__card">
            <h2 className="radmin__card-title">Réponse publique de Mimiarte</h2>
            <p className="state--hint">Affichée sous l’avis, datée. Restez courtois et factuel ; ne citez aucune donnée personnelle.</p>
            <label className="field">
              <span className="sr-only">Réponse</span>
              <textarea rows={4} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Merci pour votre avis…" />
            </label>
            {r.reply && <p className="state--hint">Publiée le {adminDateTime(r.reply.at)} par {r.reply.by}.</p>}
            <div className="radmin__inline-actions">
              <button type="button" className="abtn abtn--primary abtn--sm" disabled={busy || !reply.trim() || reply.trim() === (r.reply?.text ?? '')}
                onClick={() => act(() => replyReview(r.id, reply), 'Réponse enregistrée.')}>{r.reply ? 'Modifier la réponse' : 'Publier la réponse'}</button>
              {r.reply && (
                <button type="button" className="abtn abtn--ghost abtn--sm" disabled={busy}
                  onClick={() => act(() => replyReview(r.id, ''), 'Réponse retirée.')}>Retirer la réponse</button>
              )}
            </div>
          </article>
        </div>

        <div className="radmin__col">
          <article className="radmin__card">
            <h2 className="radmin__card-title">Commande et client</h2>
            <dl className="radmin__facts">
              <div><dt>Œuvre</dt><dd>{r.artwork.title}{r.artwork.finishLabel && <small> · {r.artwork.finishLabel}</small>}</dd></div>
              <div><dt>Commande</dt><dd><Link to={`/admin/orders/${r.order.id}`}>{r.order.number}</Link>{r.order.statusLabel ? ` · ${r.order.statusLabel}` : ''}</dd></div>
              <div><dt>Client</dt><dd>
                {r.customer.id ? <Link to={`/admin/customers/${r.customer.id}`}>{r.customer.name || r.customer.email}</Link> : (r.customer.name || '—')}
                {r.customer.guest && <small> · sans compte</small>}
              </dd></div>
              <div><dt>E-mail</dt><dd>{r.customer.email}</dd></div>
            </dl>
          </article>

          <article className="radmin__card">
            <h2 className="radmin__card-title">Signalements {openReports.length > 0 && <span className="tag tag--danger">{openReports.length} à traiter</span>}</h2>
            {r.reports.length === 0 && <p className="state--hint">Aucun signalement.</p>}
            <ul className="radmin__reports">
              {r.reports.map((x) => (
                <li key={x.id}>
                  <p><strong>{x.reasonLabel}</strong> · {adminDateTime(x.createdAt)}{x.email && <> · {x.email}</>}</p>
                  {x.details && <p className="radmin__quote">{x.details}</p>}
                  {x.handledAt
                    ? <p className="state--hint">Traité le {adminDateTime(x.handledAt)} par {x.handledBy} : {x.resolution}</p>
                    : (
                      <button type="button" className="abtn abtn--ghost abtn--sm" disabled={busy}
                        onClick={() => { setResolution(''); setDialogError(null); setDialog({ report: x }); }}>Traiter le signalement</button>
                    )}
                </li>
              ))}
            </ul>
          </article>

          <article className="radmin__card">
            <h2 className="radmin__card-title">Historique</h2>
            <ol className="radmin__events">
              {[...r.events].reverse().map((e) => (
                <li key={e.id}><span>{adminDateTime(e.createdAt)}</span> {e.message} <small>— {e.author}</small></li>
              ))}
            </ol>
          </article>
        </div>
      </div>

      <ConfirmDialog open={dialog === 'publish'} title="Publier cet avis ?" tone="primary" confirmLabel="Publier" busy={busy} busyLabel="Publication…"
        onConfirm={() => act(() => publishReview(r.id), 'Avis publié : il est visible sur le site.')} onCancel={() => setDialog(null)}>
        <p>L’avis de {r.author} ({starsText(r.rating)}) sera visible sur la page « Avis clients » et sur la page de l’œuvre.</p>
      </ConfirmDialog>

      <AdminModal open={dialog === 'reject'} title="Refuser cet avis" subtitle="Le motif sera communiqué à l’auteur sur sa page d’avis."
        submitLabel="Refuser l’avis" tone="danger" busy={busy} busyLabel="Enregistrement…" error={dialogError} submitDisabled={!rejectReason}
        onSubmit={() => act(() => rejectReview(r.id, rejectReason, rejectNote), 'Avis refusé : il n’est pas publié. Le motif est visible par l’auteur.')}
        onCancel={() => setDialog(null)}>
        <p className="alert alert--info">{NEGATIVE_REMINDER}</p>
        <label className="field">
          <span>Motif du refus</span>
          <select value={rejectReason} onChange={(e) => setRejectReason(e.target.value)}>
            <option value="">Choisissez un motif…</option>
            {reasons.map((x) => <option key={x.code} value={x.code}>{x.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Précision pour l’auteur (facultatif)</span>
          <textarea rows={3} maxLength={500} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
        </label>
      </AdminModal>

      <AdminModal open={Boolean(dialog?.report)} title="Traiter le signalement" subtitle={dialog?.report ? dialog.report.reasonLabel : ''}
        submitLabel="Marquer comme traité" busy={busy} error={dialogError}
        onSubmit={() => act(() => resolveReviewReport(r.id, dialog.report.id, resolution), 'Signalement traité.')}
        onCancel={() => setDialog(null)}>
        <p>L’avis reste en ligne. S’il enfreint les règles, refusez-le avec le motif correspondant.</p>
        <label className="field">
          <span>Décision (facultatif)</span>
          <input type="text" maxLength={500} value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="Ex. : avis vérifié, achat réel" />
        </label>
      </AdminModal>
    </section>
  );
};

export default ReviewAdminDetailPage;
