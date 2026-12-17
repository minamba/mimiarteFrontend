import { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, useSearchParams } from 'react-router-dom';
import { Link } from '../../lib/i18n/router';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { tk } from '../../lib/i18n/keys';
import ArtImage from '../ArtImage';
import Icon from '../Icons';
import ComingSoon from '../ComingSoon';
import ZoomViewer from '../ZoomViewer';
import { ModelRoom, ROOMS, WALLS, dimensionsFor, matCm } from '../exhibition/SituationView';
import { fetchArtworks } from '../../lib/actions/artworkActions';
import { fetchCollections } from '../../lib/actions/collectionActions';
import { addToCart } from '../../lib/actions/cartActions';
import { toArtwork } from '../../lib/content/exhibitions';
import { placeholderFor } from '../../lib/content/homeData';
import { mediaUrl } from '../../lib/images/media';
import useFavorites from '../../lib/hooks/useFavorites';
import useArtworkOffer from '../../lib/hooks/useArtworkOffer';
import useSiteMode, { MODE_TEXTS, reopenText } from '../../lib/hooks/useSiteMode';
import { ApproxPrice } from '../common/ApproxPrice';
import ArtworkReviewsSection, { RatingSummaryLink, useArtworkReviews } from '../reviews/ArtworkReviews';
import {
  FRAME_TONES, DELIVERY_TEXT, defaultSelection, nextSelection, describeSelection, findPrice, sizeLabel,
} from '../../lib/content/printOptions';

// Vues de la galerie : l'œuvre seule (avec l'encadrement choisi), un détail de la matière, puis deux mises en situation.
const VIEWS = [
  { id: 'oeuvre', label: tk('L’œuvre') },
  { id: 'detail', label: tk('Détail de la matière') },
  { id: 'salon', label: tk('Dans un salon'), room: 'salon' },
  { id: 'chambre', label: tk('Dans une chambre'), room: 'chambre' },
];

// L'œuvre accrochée au mur, avec le cadre choisi (noir, chêne, blanc, chêne foncé, aucun) et le passe-partout.
// Passe-partout : même largeur en cm sur les 4 côtés, convertie en % de la largeur et de la hauteur du cadre.
const FramedArt = ({ art, tone, mat, longCm = 60 }) => {
  const { w, h } = dimensionsFor(art.ratio, longCm);
  const m = matCm(longCm);
  return (
  <div className="pdp__wall">
    <div className={`pdp__frame pdp__frame--${tone} ${mat ? 'has-mat' : ''}`}
      style={{ '--r': art.ratio, '--mx': `${(m / w) * 100}%`, '--my': `${(m / h) * 100}%` }}>
      <ArtImage image={art.image} placeholder={art.placeholder} framing={art.framing} alt={art.alt} eager className={`pdp__art art-var-${art.variant}`} />
    </div>
  </div>
  );
};

const Viewer = ({ view, art, tone, mat, longCm }) => {
  const t = useT();
  const dummy = useRef(null);
  if (view.room) {
    const room = ROOMS.find((r) => r.id === view.room) ?? ROOMS[0];
    return (
      <div className="pdp__room">
        <ModelRoom artwork={art} room={room} wall={WALLS[0]} format={{ long: longCm }} light={1} sceneRef={dummy} frameTone={tone} mat={mat} />
      </div>
    );
  }
  if (view.id === 'detail') {
    return art.image
      ? <div className="pdp__detail" style={{ backgroundImage: `url("${art.image}")` }} role="img" aria-label={t('Détail de la matière de {title}', { title: art.title })} />
      : <div className={`pdp__detail art art--${art.placeholder} art-var-${art.variant}`} aria-hidden="true" />;
  }
  return <FramedArt art={art} tone={tone} mat={mat} longCm={longCm} />;
};

// Fiche d'une œuvre : galerie, options d'impression, prix et ajout au panier.
const ArtworkPage = () => {
  const t = useT();
  const { money, locale } = useFormat();
  const formatPrice = (v) => (v == null ? null : money(v));
  const { slug } = useParams();
  const dispatch = useDispatch();
  const artworks = useSelector((s) => s.artwork);
  const collections = useSelector((s) => s.collection);
  const { isFavorite, toggle } = useFavorites();
  const { offer, loading: offerLoading, error: offerError } = useArtworkOffer(slug);
  const site = useSiteMode();
  const [sel, setSel] = useState(null);
  const [params] = useSearchParams();
  const [view, setView] = useState(VIEWS[0]);
  const [zoom, setZoom] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!artworks.loaded) dispatch(fetchArtworks());
    if (!collections.loaded) dispatch(fetchCollections());
  }, [dispatch, artworks.loaded, collections.loaded]);

  const raw = artworks.items.find((a) => a.slug === slug);
  const collection = raw ? collections.items.find((c) => c.id === raw.collectionId) : null;
  const collectionSlug = raw?.collectionSlug ?? collection?.slug;
  const art = useMemo(() => (raw ? toArtwork(raw, placeholderFor(collectionSlug)) : null), [raw, collectionSlug]);
  // Avis clients publiés sur cette œuvre (note près du titre, section en bas, données structurées).
  const reviews = useArtworkReviews(raw?.id);

  useEffect(() => { document.title = art ? `${art.title} · Mimiarte` : t('Œuvre · Mimiarte'); }, [art, t]);
  // Nouvelle œuvre : vue par défaut ; nouvelle offre : version de base sélectionnée.
  useEffect(() => { setView(VIEWS[0]); setAdded(false); }, [slug]);
  // Choix de départ : celui venu de l'exposition (« Acheter ce modèle ») s'il est valide, sinon la version de base.
  useEffect(() => {
    if (!offer?.supports?.length) { setSel(null); return; }
    const base = defaultSelection(offer);
    const wanted = Object.fromEntries(['support', 'size', 'frame'].filter((k) => params.get(k)).map((k) => [k, params.get(k)]));
    if (!Object.keys(wanted).length) { setSel(base); return; }
    setSel(nextSelection(offer, base, { ...wanted, mat: params.get('mat') || null }));
  }, [offer]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!zoom) return undefined;
    const onKey = (e) => e.key === 'Escape' && setZoom(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [zoom]);
  useEffect(() => {
    if (!added) return undefined;
    const id = setTimeout(() => setAdded(false), 6000);
    return () => clearTimeout(id);
  }, [added]);

  if (!art) {
    return artworks.loaded
      ? <ComingSoon title={t('Œuvre introuvable')} />
      : <section className="pdp pdp--loading container"><p>{t('Chargement de l’œuvre…')}</p></section>;
  }

  const ready = Boolean(offer && sel && offer.supports.length);
  const choice = ready ? describeSelection(offer, sel) : null;
  const price = ready ? findPrice(offer, sel) : null;
  const matPrice = ready && choice.size?.matAllowed && choice.support.mats.length
    ? findPrice(offer, { ...sel, mat: choice.support.mats[0].code }) : null;
  const tone = FRAME_TONES[sel?.frame] ?? 'black';
  const longCm = choice?.size ? Math.max(choice.size.widthCm, choice.size.heightCm) : 60;
  const collectionName = raw.collectionName ?? collection?.name;
  const cover = collection?.coverImagePath ? mediaUrl(collection.coverImagePath) : null;
  const set = (patch) => { setSel((s) => nextSelection(offer, s, patch)); setAdded(false); };
  const viewerProps = { art, tone, mat: Boolean(sel?.mat), longCm };

  const add = () => {
    if (price == null || !site.canBuy) return;
    // « add_to_cart » est mesuré automatiquement par AnalyticsTracker quand le panier grossit.
    dispatch(addToCart({
      artworkId: raw.id,
      slug: art.slug,
      title: art.title,
      image: art.image,
      collection: collectionName,
      options: sel,
      summary: choice.summary,
      unitPrice: price,
    }));
    setAdded(true);
  };

  return (
    <div className="pdp container">
      <nav className="pdp__crumbs" aria-label={t('Fil d’Ariane')}>
        <Link to="/">{t('Accueil')}</Link><span aria-hidden="true">›</span>
        <Link to="/collections">{t('Collections')}</Link><span aria-hidden="true">›</span>
        {collectionSlug && <><Link to={`/collections/${collectionSlug}`}>{collectionName}</Link><span aria-hidden="true">›</span></>}
        <span aria-current="page">{art.title}</span>
      </nav>

      <div className="pdp__grid">
        {/* ---------------- Galerie */}
        <div className="pdp__gallery">
          <div className="pdp__stage">
            <Viewer view={view} {...viewerProps} />
            <button type="button" className={`pdp__fav ${isFavorite(art.slug) ? 'is-on' : ''}`} onClick={() => toggle(art.slug)}
              aria-pressed={isFavorite(art.slug)} aria-label={isFavorite(art.slug) ? t('Retirer des favoris') : t('Ajouter aux favoris')}>
              <Icon name="heart" />
            </button>
            {art.image && (
              <button type="button" className="pdp__zoom" onClick={() => setZoom(true)} aria-label={t('Agrandir : {view}', { view: t(view.label) })}>
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                  <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
                </svg>
              </button>
            )}
          </div>

          <div className="pdp__thumbs" role="group" aria-label={t('Vues de l’œuvre')}>
            {VIEWS.map((v) => (
              <button key={v.id} type="button" className={`pdp__thumb ${v.id === view.id ? 'is-active' : ''}`}
                onClick={() => setView(v)} aria-pressed={v.id === view.id} aria-label={t(v.label)} title={t(v.label)}>
                <span className="pdp__thumb-inner" aria-hidden="true">
                  <Viewer view={v} {...viewerProps} />
                </span>
              </button>
            ))}
          </div>

          <div className="pdp__acc">
            <details open>
              <summary>{t('À propos de l’œuvre')}</summary>
              <div className="pdp__acc-body">
                {art.description ? art.description.split(/\n+/).map((p) => <p key={p}>{p}</p>) : <p>{t('Une œuvre de la collection {name}.', { name: collectionName })}</p>}
                {raw.technique && <p className="pdp__muted">{t('Technique :')} {raw.technique}</p>}
                {choice && <p className="pdp__muted">{t(choice.support.label)} : {t(choice.support.description)}</p>}
              </div>
            </details>
            <details>
              <summary>{t('Matériaux et finitions')}</summary>
              <div className="pdp__acc-body">
                {offer?.supports.map((s) => <p key={s.code}><strong>{t(s.label)}.</strong> {t(s.description)}</p>)}
                <p className="pdp__muted">{t('Passe-partout : il fait partie du format du cadre ; l’image est donc un peu plus petite que les dimensions annoncées.')}</p>
              </div>
            </details>
            <details>
              <summary>{t('Livraison et retours')}</summary>
              <div className="pdp__acc-body">
                {DELIVERY_TEXT.map((text) => <p key={text}>{t(text)}</p>)}
              </div>
            </details>
          </div>
        </div>

        {/* ---------------- Informations et achat */}
        <div className="pdp__info">
          {collectionName && <p className="eyebrow eyebrow--line pdp__eyebrow">{t('Collection {name}', { name: collectionName })}</p>}
          <h1 className="pdp__title">{art.title}</h1>
          <RatingSummaryLink data={reviews} />
          <p className="pdp__price" aria-live="polite">
            {price != null ? formatPrice(price) : (offerLoading ? '…' : t('Prix sur demande'))}
            {price != null && <ApproxPrice value={price} className="pdp__approx" />}
          </p>
          {art.description && <p className="pdp__lead">{art.note || art.description}</p>}

          {offerError && <p className="alert alert--error" role="alert">{offerError}</p>}
          {!offerLoading && offer && !offer.supports.length && (
            <p className="alert alert--info">{t('Cette œuvre n’est pas encore disponible à la vente.')}</p>
          )}

          {ready && (
            <>
              <div className="pdp__selects">
                <label className="pdp__field">
                  <span>{t('Support d’impression')}</span>
                  <span className="pdp__select">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true">
                      <path d="m12 4 8 4-8 4-8-4 8-4Z" /><path d="m4 12 8 4 8-4M4 16l8 4 8-4" />
                    </svg>
                    <select value={sel.support} onChange={(e) => set({ support: e.target.value })}>
                      {offer.supports.map((s) => <option key={s.code} value={s.code}>{t(s.label)}</option>)}
                    </select>
                  </span>
                </label>
                <label className="pdp__field">
                  <span>{t('Dimensions')}</span>
                  <span className="pdp__select">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                      <path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />
                    </svg>
                    <select value={sel.size} onChange={(e) => set({ size: e.target.value })}>
                      {choice.support.sizes.map((z) => <option key={z.code} value={z.code}>{sizeLabel(z, locale)}</option>)}
                    </select>
                  </span>
                </label>
              </div>
              {!choice.size.exact && (
                <p className="pdp__note">{t('Format le plus proche des proportions de l’œuvre : l’image est très légèrement recadrée.')}</p>
              )}

              <fieldset className="pdp__frames">
                <legend>{t('Encadrement')}</legend>
                <div className={`pdp__frame-list ${choice.support.frames.length > 3 ? 'pdp__frame-list--many' : ''}`}>
                  {choice.support.frames.map((f) => (
                    <button key={f.code} type="button" className={`pdp__frame-opt ${f.code === sel.frame ? 'is-active' : ''}`}
                      aria-pressed={f.code === sel.frame} onClick={() => set({ frame: f.code })}>
                      <span className={`pdp__swatch pdp__swatch--${FRAME_TONES[f.code] ?? 'none'}`} aria-hidden="true" />
                      <span className="pdp__frame-name">{t(f.label)}</span>
                      {f.code === sel.frame && <span className="pdp__check" aria-hidden="true">✓</span>}
                    </button>
                  ))}
                </div>
              </fieldset>

              {matPrice != null && (
                <label className="pdp__mat">
                  <input type="checkbox" checked={Boolean(sel.mat)}
                    onChange={(e) => set({ mat: e.target.checked ? choice.support.mats[0].code : null })} />
                  <span>
                    <strong>{t(choice.support.mats[0].label)}</strong>
                    <small>
                      {t('L’œuvre respire dans une large marge blanche, comme en galerie')}
                      {matPrice > (findPrice(offer, { ...sel, mat: null }) ?? 0) ? ` (+${formatPrice(matPrice - findPrice(offer, { ...sel, mat: null }))})` : ''}.
                    </small>
                  </span>
                </label>
              )}

              <p className="pdp__summary">{t(choice.summary)}</p>

              {!site.canBuy && (
                <p className="alert alert--info" role="status">
                  {[site.message || (MODE_TEXTS[site.mode]?.banner ? t(MODE_TEXTS[site.mode].banner) : t('Les commandes sont momentanément suspendues.')), reopenText(site.reopenAt)].filter(Boolean).join(' ')}
                </p>
              )}
              <button type="button" className="pdp__cta" onClick={add} disabled={price == null || !site.canBuy}>
                <Icon name="cart" size={22} />
                <span>{t('Ajouter au panier')}</span>
                {price != null && <span className="pdp__cta-price">— {formatPrice(price)}</span>}
                <Icon name="arrowRight" size={22} className="pdp__cta-arrow" />
              </button>
              {added && (
                <p className="pdp__added" role="status">
                  <span>✓ {t('Ajouté à votre panier.')}</span>
                  <Link to="/cart">{t('Voir le panier')}</Link>
                </p>
              )}
            </>
          )}

          <ul className="pdp__trust">
            <li><Icon name="truck" size={24} /> {t('Livraison offerte')}</li>
            <li><Icon name="shield" size={24} /> {t('Œuvre garantie')}</li>
            <li>
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18" /></svg>
              {t('Paiement sécurisé (Stripe)')}
            </li>
          </ul>

          {collectionSlug && (
            <Link to={`/expositions/${collectionSlug}`} className="pdp__expo">
              <ArtImage image={cover} placeholder={placeholderFor(collectionSlug)} framing={collection?.coverFraming} className="pdp__expo-img" />
              <span className="pdp__expo-shade" aria-hidden="true" />
              <span className="pdp__expo-text">
                <small>{t('Découvrir l’exposition')}</small>
                <em>{collectionName}</em>
              </span>
              <span className="pdp__expo-go" aria-hidden="true"><Icon name="arrowRight" size={20} /></span>
            </Link>
          )}
        </div>
      </div>

      <ArtworkReviewsSection art={art} data={reviews} />

      {zoom && view.id === 'oeuvre' && art.image && (
        <ZoomViewer src={art.image} alt={art.alt || art.title} title={art.title} onClose={() => setZoom(false)} />
      )}
      {zoom && !(view.id === 'oeuvre' && art.image) && (
        <div className="pdp__lightbox" role="dialog" aria-modal="true" aria-label={t('{title} — {view}, en plein écran', { title: art.title, view: t(view.label) })} onClick={() => setZoom(false)}>
          {/* La vue sélectionnée, en grand : l'œuvre seule en pleine définition, sinon le détail ou la pièce choisis */}
          {view.id === 'oeuvre'
            ? <img src={art.image} alt={art.alt} />
            : (
              <div className={`pdp__lightbox-stage pdp__lightbox-stage--${view.id}`} onClick={(e) => e.stopPropagation()}>
                <Viewer view={view} {...viewerProps} />
              </div>
            )}
          <button type="button" className="pdp__lightbox-close" onClick={() => setZoom(false)} aria-label={t('Fermer')}><Icon name="close" /></button>
        </div>
      )}
    </div>
  );
};

export default ArtworkPage;
