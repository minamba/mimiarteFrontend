import { useEffect, useRef, useState } from 'react';
import { Link } from '../../lib/i18n/router';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { mediaUrl } from '../../lib/images/media';
import { reportReview } from '../../lib/api/reviewApi';
import { getErrorMessage } from '../../lib/api/errors';
import AdminModal from '../admin/users/AdminModal';
import Icon from '../Icons';
import { StarRating } from './Stars';

// Date d'un avis dans la langue du visiteur (« 10 décembre 2026 », « 10 December 2026 »…).
export const useReviewDate = () => {
  const { date } = useFormat();
  return (value) => (value ? date(value, { day: 'numeric', month: 'long', year: 'numeric' }) : '');
};

// Photo en grand (Échap ou clic hors de l'image pour fermer, focus rendu au déclencheur).
export const PhotoLightbox = ({ photos, index, onClose, onIndex }) => {
  const t = useT();
  const closeRef = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && photos.length > 1) onIndex((index + 1) % photos.length);
      if (e.key === 'ArrowLeft' && photos.length > 1) onIndex((index - 1 + photos.length) % photos.length);
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.(); };
  }, [index, photos.length, onClose, onIndex]);

  return (
    <div className="rv-lightbox" role="dialog" aria-modal="true" aria-label={t('Photo {n} sur {total}', { n: index + 1, total: photos.length })} onClick={onClose}>
      <img src={mediaUrl(photos[index].url)} alt={t('L’œuvre chez le client, vue {n} sur {total}', { n: index + 1, total: photos.length })} onClick={(e) => e.stopPropagation()} />
      {photos.length > 1 && (
        <p className="rv-lightbox__count" aria-hidden="true">{index + 1} / {photos.length}</p>
      )}
      <button ref={closeRef} type="button" className="rv-lightbox__close" onClick={onClose} aria-label={t('Fermer')}><Icon name="close" /></button>
    </div>
  );
};

// Formulaire court « Signaler cet avis » (raison, précision, e-mail facultatif).
export const ReportDialog = ({ review, reasons, onClose }) => {
  const t = useT();
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);

  const submit = () => {
    if (done) { onClose(); return; }
    if (!reason) { setError(t('Choisissez la raison du signalement.')); return; }
    setBusy(true);
    setError(null);
    reportReview(review.id, { reason, details: details.trim() || null, email: email.trim() || null })
      .then(({ data }) => setDone(data?.message ?? t('Merci, votre signalement a été transmis.')))
      .catch((e) => setError(getErrorMessage(e)))
      .finally(() => setBusy(false));
  };

  return (
    <AdminModal open title={t('Signaler cet avis')} subtitle={t('Avis de {author}', { author: review.author })} error={error}
      submitLabel={done ? t('Fermer') : t('Envoyer le signalement')} busy={busy} busyLabel={t('Envoi…')} onSubmit={submit} onCancel={onClose}>
      {done ? <p className="alert alert--success" role="status">{done}</p> : (
        <>
          <fieldset className="rv-report__reasons">
            <legend>{t('Pourquoi signalez-vous cet avis ?')}</legend>
            {(reasons ?? []).map((r) => (
              <label key={r.code} className="rv-report__reason">
                <input type="radio" name="rv-report-reason" value={r.code} checked={reason === r.code} onChange={() => setReason(r.code)} />
                <span>{r.label}</span>
              </label>
            ))}
          </fieldset>
          <label className="field">
            <span>{t('Précisez (facultatif)')}</span>
            <textarea rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} />
          </label>
          <label className="field">
            <span>{t('Votre e-mail (facultatif, pour vous répondre)')}</span>
            <input type="email" value={email} maxLength={256} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
          </label>
        </>
      )}
    </AdminModal>
  );
};

// Un avis publié : étoiles, titre, texte, photos, auteur, dates, « Achat vérifié », œuvre, réponse de Mimiarte.
const ReviewCard = ({ review, showArtwork = true, reportReasons }) => {
  const t = useT();
  const reviewDate = useReviewDate();
  const [photo, setPhoto] = useState(null);
  const [reporting, setReporting] = useState(false);
  const r = review;
  const art = r.artwork;

  return (
    <article className="rv-card" aria-labelledby={`rv-${r.id}-author`}>
      <header className="rv-card__head">
        <StarRating value={r.rating} size={17} />
        <span className="rv-card__verified">
          <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m5 12.5 4.2 4.2L19 7" /></svg>
          {t('Achat vérifié')}
        </span>
      </header>
      {r.title && <h3 className="rv-card__title">{r.title}</h3>}
      <div className="rv-card__body">{r.body.split(/\n+/).map((p, i) => <p key={i}>{p}</p>)}</div>

      {r.photos?.length > 0 && (
        <ul className="rv-card__photos" aria-label={t('Photos du client')}>
          {r.photos.map((p, i) => (
            <li key={p.id}>
              <button type="button" className="rv-card__photo" onClick={() => setPhoto(i)} aria-label={t('Agrandir la photo {n}', { n: i + 1 })}>
                <img src={mediaUrl(p.url)} alt="" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <footer className="rv-card__foot">
        <p className="rv-card__author" id={`rv-${r.id}-author`}>
          <strong>{r.author}</strong>{r.city ? <span> · {r.city}</span> : null}
        </p>
        <p className="rv-card__dates">
          {t('Avis du {date}', { date: reviewDate(r.createdAt) })}
          {r.experienceAt && <> · {t('Livraison du {date}', { date: reviewDate(r.experienceAt) })}</>}
          {r.updatedAt && <> · {t('modifié le {date}', { date: reviewDate(r.updatedAt) })}</>}
        </p>
        {showArtwork && art && (
          <p className="rv-card__artwork">
            {art.image && <img src={mediaUrl(art.image)} alt="" loading="lazy" />}
            <span>
              {art.slug ? <Link to={`/artworks/${art.slug}`}>{art.title}</Link> : art.title}
              {r.finishLabel && <small>{t(r.finishLabel)}</small>}
            </span>
          </p>
        )}
      </footer>

      {r.reply && (
        <div className="rv-card__reply">
          <p className="rv-card__reply-head">{t('Réponse de Mimiarte')}{r.reply.at && <> · {reviewDate(r.reply.at)}</>}</p>
          {r.reply.text.split(/\n+/).map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )}

      <button type="button" className="rv-card__report" onClick={() => setReporting(true)}>{t('Signaler cet avis')}</button>

      {photo != null && <PhotoLightbox photos={r.photos} index={photo} onIndex={setPhoto} onClose={() => setPhoto(null)} />}
      {reporting && <ReportDialog review={r} reasons={reportReasons} onClose={() => setReporting(false)} />}
    </article>
  );
};

export default ReviewCard;
