import { useEffect, useId, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Link } from '../../lib/i18n/router';
import { useT } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';
import {
  getMyReviewForm, getReviewFormByToken, submitMyReview, submitReviewByToken, toReviewForm,
} from '../../lib/api/reviewApi';
import { getErrorMessage } from '../../lib/api/errors';
import { mediaUrl } from '../../lib/images/media';
import { prepareImage, ImagePrepareError } from '../../lib/images/prepareImage';
import ReviewsInfo, { DEFAULT_POLICY } from './ReviewsInfo';
import { StarInput, StarRating } from './Stars';
import { useReviewDate } from './ReviewCard';

const STATUS_TEXT = {
  en_attente: tk('En attente de relecture : votre avis sera publié après vérification par notre équipe.'),
  publie: tk('Publié sur le site.'),
  refuse: tk('Non publié.'),
};

// Formulaire d'un avis pour UNE œuvre de la commande (création ou modification).
export const ReviewForm = ({ item, policy, author, onSubmit, onCancel }) => {
  const t = useT();
  const p = { ...DEFAULT_POLICY, ...(policy ?? {}) };
  const existing = item.review;
  const uid = useId();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');
  const [city, setCity] = useState(existing?.city ?? '');
  const [consent, setConsent] = useState(false);
  const [kept, setKept] = useState(existing?.photos ?? []);
  const [added, setAdded] = useState([]);
  const [preparing, setPreparing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [touched, setTouched] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => () => added.forEach((a) => URL.revokeObjectURL(a.previewUrl)), []);   // eslint-disable-line react-hooks/exhaustive-deps

  const length = body.trim().length;
  const photoCount = kept.length + added.length;
  const problems = [];
  if (!rating) problems.push(t('Choisissez une note de 1 à 5 étoiles.'));
  if (length < p.minBody) problems.push(t('Votre avis doit contenir au moins {min} caractères.', { min: p.minBody }));
  if (!consent) problems.push(t('Cochez la case de consentement à la publication.'));

  const addPhotos = async (files) => {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    if (photoCount + list.length > p.maxPhotos) { setError(t('Vous pouvez joindre {max} photos au plus.', { max: p.maxPhotos })); return; }
    setPreparing(true);
    setError(null);
    try {
      const ready = [];
      // Compression dans le navigateur : WebP, 1 600 px au plus (bien plus léger à envoyer).
      for (const f of list) ready.push(await prepareImage(f, { maxWidth: 1600, maxSide: 1600, quality: 0.82 }));
      setAdded((a) => [...a, ...ready]);
    } catch (e) {
      setError(e instanceof ImagePrepareError ? e.message : t('Cette photo n’a pas pu être préparée.'));
    } finally {
      setPreparing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const removeAdded = (i) => setAdded((a) => {
    URL.revokeObjectURL(a[i].previewUrl);
    return a.filter((_, j) => j !== i);
  });

  const submit = (e) => {
    e.preventDefault();
    setTouched(true);
    if (problems.length) { setError(problems[0]); return; }
    setBusy(true);
    setError(null);
    const form = toReviewForm({ rating, title: title.trim(), body: body.trim(), city: city.trim(), consent, keepPhotoIds: kept.map((k) => k.id), newPhotos: added });
    onSubmit(item.artworkId, form)
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setBusy(false));
  };

  const ratingLabel = `${uid}-note`;
  const bodyHelp = `${uid}-aide`;
  return (
    <form className="rv-form" onSubmit={submit} noValidate aria-label={t('Votre avis sur « {title} »', { title: item.title })}>
      <div className="rv-form__row">
        <p id={ratingLabel} className="rv-form__label">{t('Votre note')} <span aria-hidden="true">*</span></p>
        <StarInput value={rating} onChange={setRating} labelledBy={ratingLabel} invalid={touched && !rating} disabled={busy} />
      </div>

      <label className="field">
        <span>{t('Titre de votre avis')} <small>{t('(facultatif)')}</small></span>
        <input type="text" value={title} maxLength={p.maxTitle} onChange={(e) => setTitle(e.target.value)} placeholder={t('En quelques mots')} />
      </label>

      <label className="field">
        <span>{t('Votre avis')} <span aria-hidden="true">*</span></span>
        <textarea rows={6} value={body} maxLength={p.maxBody} required aria-describedby={bodyHelp}
          aria-invalid={touched && length < p.minBody ? true : undefined}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t('La qualité de l’impression, le rendu des couleurs, le cadre, l’emballage, la livraison…')} />
        <small id={bodyHelp} className={`rv-form__count ${length > 0 && length < p.minBody ? 'is-short' : ''}`}>
          {t('{length} / {max} caractères — {min} au minimum', { length, max: p.maxBody, min: p.minBody })}
        </small>
      </label>

      <label className="field rv-form__city">
        <span>{t('Votre ville')} <small>{t('(facultatif, publiée avec votre avis)')}</small></span>
        <input type="text" value={city} maxLength={80} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" />
      </label>

      <div className="rv-form__photos">
        <p className="rv-form__label">{t('Photos de l’œuvre chez vous')} <small>{t('(facultatif, {max} au plus)', { max: p.maxPhotos })}</small></p>
        <ul className="rv-form__thumbs">
          {kept.map((ph) => (
            <li key={`k${ph.id}`}>
              <img src={mediaUrl(ph.url)} alt="" />
              {ph.hidden && <span className="rv-form__hidden">{t('Masquée par Mimiarte')}</span>}
              <button type="button" onClick={() => setKept((k) => k.filter((x) => x.id !== ph.id))} aria-label={t('Retirer cette photo')}>×</button>
            </li>
          ))}
          {added.map((ph, i) => (
            <li key={ph.previewUrl}>
              <img src={ph.previewUrl} alt="" />
              <button type="button" onClick={() => removeAdded(i)} aria-label={t('Retirer la nouvelle photo {n}', { n: i + 1 })}>×</button>
            </li>
          ))}
        </ul>
        {photoCount < p.maxPhotos && (
          <label className="abtn abtn--ghost abtn--sm rv-form__add">
            {preparing ? t('Préparation…') : t('Ajouter une photo')}
            <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only"
              disabled={preparing || busy} onChange={(e) => addPhotos(e.target.files)} />
          </label>
        )}
      </div>

      <label className="rv-form__consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={touched && !consent ? true : undefined} />
        <span>
          {city.trim()
            ? t('J’accepte que mon avis soit publié sur mimiarte.com avec mon prénom et l’initiale de mon nom ({author}), ma ville ({city}) et mes photos.', { author, city: city.trim() })
            : t('J’accepte que mon avis soit publié sur mimiarte.com avec mon prénom et l’initiale de mon nom ({author}) et mes photos.', { author })}
          {' '}<span aria-hidden="true">*</span>
        </span>
      </label>

      <p className="rv-form__note">
        {t('Votre avis sera relu par notre équipe avant publication, sous {days} jours ouvrés, qu’il soit positif ou négatif.', { days: p.moderationDays })}
        {' '}{t('Aucune contrepartie n’est offerte en échange d’un avis.')}
      </p>

      {error && <p className="alert alert--error" role="alert">{error}</p>}

      <div className="rv-form__actions">
        {onCancel && <button type="button" className="abtn abtn--ghost" onClick={onCancel} disabled={busy}>{t('Annuler')}</button>}
        <button type="submit" className="abtn abtn--primary" disabled={busy || preparing}>
          {busy ? t('Envoi…') : existing ? t('Envoyer mon avis modifié') : t('Envoyer mon avis')}
        </button>
      </div>
    </form>
  );
};

// Un bloc par œuvre : vignette, nom, finition, puis le formulaire ou l'avis déjà envoyé (avec son statut).
const ReviewBlock = ({ item, policy, author, canReview, submit }) => {
  const t = useT();
  const reviewDate = useReviewDate();
  const [current, setCurrent] = useState(item);
  const [editing, setEditing] = useState(!item.review);
  const [thanks, setThanks] = useState(null);
  const review = current.review;

  const onSubmit = (artworkId, form) => submit(artworkId, form).then(({ data }) => {
    setCurrent((c) => ({ ...c, review: data.review }));
    setThanks(data.message ?? t('Merci, votre avis sera publié après relecture.'));
    setEditing(false);
  });

  return (
    <section className="rv-block" aria-labelledby={`rv-block-${item.artworkId}`}>
      <header className="rv-block__head">
        {item.image ? <img className="rv-block__thumb" src={mediaUrl(item.image)} alt="" /> : <span className="rv-block__thumb rv-block__thumb--empty" aria-hidden="true" />}
        <div>
          <h2 id={`rv-block-${item.artworkId}`} className="rv-block__title">{item.title}</h2>
          {item.finishLabel && <p className="rv-block__line">{t(item.finishLabel)}</p>}
          {item.sizeLabel && <p className="rv-block__line">{item.sizeLabel}</p>}
        </div>
      </header>

      {thanks && !editing && (
        <div className="rv-thanks" role="status">
          <p className="rv-thanks__title">{t('Merci, votre avis sera publié après relecture.')}</p>
          <p>{t('Notre équipe le relit sous {days} jours ouvrés. Vous pouvez revenir sur cette page pour le modifier.', { days: policy?.moderationDays ?? DEFAULT_POLICY.moderationDays })}</p>
        </div>
      )}

      {review && !editing && (
        <div className={`rv-mine rv-mine--${review.status}`}>
          <p className="rv-mine__status"><strong>{review.statusLabel}</strong> — {STATUS_TEXT[review.status] ? t(STATUS_TEXT[review.status]) : ''}</p>
          {review.status === 'refuse' && review.rejectReason && (
            <p className="rv-mine__reason">{t('Motif :')} {review.rejectReason}{review.rejectNote ? ` (${review.rejectNote})` : ''} {t('Vous pouvez modifier votre avis : il sera relu à nouveau.')}</p>
          )}
          <StarRating value={review.rating} size={16} />
          {review.title && <p className="rv-mine__title">{review.title}</p>}
          <p className="rv-mine__body">{review.body}</p>
          <p className="rv-mine__date">{t('Envoyé le {date}', { date: reviewDate(review.createdAt) })}{review.updatedAt && <> · {t('modifié le {date}', { date: reviewDate(review.updatedAt) })}</>}</p>
          {canReview && (
            <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => { setThanks(null); setEditing(true); }}>{t('Modifier mon avis')}</button>
          )}
          {review.status === 'publie' && canReview && <p className="rv-mine__hint">{t('Une modification repasse votre avis en relecture avant sa nouvelle publication.')}</p>}
        </div>
      )}

      {editing && canReview && (
        <ReviewForm item={current} policy={policy} author={author} onSubmit={onSubmit}
          onCancel={review ? () => setEditing(false) : null} />
      )}
    </section>
  );
};

// Page « Donner votre avis » : par le lien signé de l'e-mail (/avis/:jeton) ou depuis l'espace client
// (/account/commandes/:numero/avis). Un bloc par œuvre de la commande.
const ReviewOrderPage = ({ mode = 'token' }) => {
  const t = useT();
  const reviewDate = useReviewDate();
  const { jeton, numero } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    document.title = t('Donner votre avis · Mimiarte');
    // Page privée : jamais indexée.
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [t]);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    (mode === 'account' ? getMyReviewForm(numero) : getReviewFormByToken(jeton))
      .then(({ data: d }) => { if (alive) setData(d); })
      .catch((e) => {
        if (!alive) return;
        setError(e?.response?.status === 404
          ? (mode === 'account' ? tk('Commande introuvable.') : tk('Ce lien d’avis n’est pas valide. Vérifiez qu’il est complet dans votre e-mail.'))
          : getErrorMessage(e));
      });
    return () => { alive = false; };
  }, [mode, jeton, numero]);

  const submit = (artworkId, form) => (mode === 'account' ? submitMyReview(numero, artworkId, form) : submitReviewByToken(jeton, artworkId, form));

  const content = (
    <>
      <header className="rv-order__head">
        <p className="eyebrow eyebrow--line">{t('Avis client')}</p>
        <h1 className="rv-order__title">{t('Donner votre')} <em>{t('avis')}</em></h1>
        {data && (
          <p className="rv-order__meta">
            {t('Commande {number}', { number: data.orderNumber })}
            {data.deliveredAt && <> · {t('livrée le {date}', { date: reviewDate(data.deliveredAt) })}</>}
          </p>
        )}
      </header>
      {error && <p className="alert alert--error" role="alert">{t(error)}</p>}
      {!data && !error && <p className="acct__state">{t('Chargement de votre commande…')}</p>}
      {data && (
        <>
          {!data.canReview && <p className="alert alert--info" role="status">{data.reason}</p>}
          {data.canReview && data.items.length > 1 && (
            <p className="rv-order__lead">{t('Votre commande contient {count} œuvres : vous pouvez donner un avis sur chacune.', { count: data.items.length })}</p>
          )}
          {data.items.map((item) => (
            <ReviewBlock key={item.artworkId} item={item} policy={data.policy} author={data.author} canReview={data.canReview} submit={submit} />
          ))}
          <ReviewsInfo policy={data.policy} compact />
        </>
      )}
    </>
  );

  return mode === 'account' ? (
    <div className="rv-order rv-order--account">
      <Link to={`/account/commandes/${encodeURIComponent(numero)}`} className="acct__back">← {t('Ma commande')}</Link>
      {content}
    </div>
  ) : (
    <section className="rv-order container">{content}</section>
  );
};

export default ReviewOrderPage;
