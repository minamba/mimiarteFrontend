import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
import { PrintGrid } from '../home/HomeSections';
import galleryImage from '../../assets/login-fond.webp';
import { ModelRoom, ROOMS, WALLS, dimensionsFor, matCm } from '../exhibition/SituationView';
import { fetchArtworks } from '../../lib/actions/artworkActions';
import { fetchCollections } from '../../lib/actions/collectionActions';
import { addToCart } from '../../lib/actions/cartActions';
import { toArtwork } from '../../lib/content/exhibitions';
import { PDP_SIZES, srcSetUrl } from '../../lib/images/media';
import './pdpVignettes.css';
import { placeholderFor } from '../../lib/content/homeData';
import useFavorites from '../../lib/hooks/useFavorites';
import useArtworkOffer from '../../lib/hooks/useArtworkOffer';
import useArtworkBySlug from '../../lib/hooks/useArtworkBySlug';
import { useArtworkPromotion, findPromo } from '../../lib/hooks/usePromotions';
import { PromoPrice, PromoCountdown } from '../promotions/PromoPrice';
import useReveal from '../../lib/hooks/useReveal';
import useSiteMode, { MODE_TEXTS, PAYMENT_MAINTENANCE_TEXT, canAddToCart, isMaintenance, reopenText } from '../../lib/hooks/useSiteMode';
import { ApproxPrice } from '../common/ApproxPrice';
import CommandeIndisponible from '../checkout/CommandeIndisponible';
import { commandeIndisponible } from '../../lib/checkout/commandeDisponible';
import DeliveryTimes, { useDeliveryLines } from '../common/DeliveryTimes';
import ArtworkReviewsSection, { RatingSummaryLink, useArtworkReviews } from '../reviews/ArtworkReviews';
import {
  FRAME_TONES, DELIVERY_TEXT, defaultSelection, nextSelection, describeSelection, findPrice, sizeLabel,
  isFloatingFrame, floatingGeometry,
} from '../../lib/content/printOptions';

// Fiche d'une œuvre (maquette « Fiche produit », 19/12/2026) : galerie (œuvre, détail, 3 pièces), options en boutons,
// histoire de l'œuvre, « L'œuvre chez vous » (pièce, couleur du mur, dimensions), matériaux, avis, exposition, même collection.

const room = (id) => ROOMS.find((r) => r.id === id) ?? ROOMS[0];
// Vues de la galerie : l'œuvre seule (avec l'encadrement choisi), un détail de la matière, puis trois pièces.
export const VIEWS = [
  { id: 'oeuvre', label: tk('L’œuvre') },
  { id: 'detail', label: tk('Détail de la matière') },
  { id: 'salon', label: tk('Dans un salon'), room: 'salon' },
  { id: 'chambre', label: tk('Dans une chambre'), room: 'chambre' },
  { id: 'bureau', label: tk('Dans un bureau'), room: 'bureau' },
];
// Pièces de « L'œuvre chez vous ».
export const SIM_ROOMS = [
  { id: 'salon', label: tk('Salon') },
  { id: 'chambre', label: tk('Chambre') },
  { id: 'bureau', label: tk('Bureau') },
  { id: 'salle', label: tk('Salle à manger') },
];
// Supports : icône et titre de l'encadrement (la toile a un cadre « flottant », à distance de la toile).
const SUPPORT_ICON = { papier: 'frame', toile: 'canvas' };
const RELATED_COUNT = 4;

// L'œuvre accrochée au mur, avec le cadre choisi (noir, chêne, blanc, chêne foncé, aucun) et le passe-partout.
// Passe-partout : même largeur en cm sur les 4 côtés, convertie en % de la largeur et de la hauteur du cadre.
// Toile encadrée (floating) : cadre flottant à l'échelle, baguette puis joint creux sombre autour de la toile.
// main : la grande scène de la galerie (image LCP de la fiche, priorité haute) ; vues miniatures et loupe : chargement différé.
export const FramedArt = ({ art, tone, mat, longCm = 60, floating = false, main = false }) => {
  const { w, h } = dimensionsFor(art.ratio, longCm);
  const m = matCm(longCm);
  const f = floating ? floatingGeometry(w, h) : null;
  const style = f
    ? { '--r': f.ratio, '--jx': f.jointX, '--jy': f.jointY, '--cx': f.canvasX, '--cy': f.canvasY }
    : { '--r': art.ratio, '--mx': `${(m / w) * 100}%`, '--my': `${(m / h) * 100}%` };
  return (
    <div className="pdp__wall">
      <div className={`pdp__frame pdp__frame--${tone} ${mat ? 'has-mat' : ''} ${f ? 'is-floating' : ''}`} style={style}>
        <ArtImage image={art.image} placeholder={art.placeholder} framing={art.framing} alt={art.alt} priority={main}
          srcSet={art.srcSet} sizes={PDP_SIZES} className={`pdp__art art-var-${art.variant}`} />
      </div>
    </div>
  );
};

const Viewer = ({ view, art, tone, mat, longCm, wall, format, floating, main = false }) => {
  const t = useT();
  const dummy = useRef(null);
  if (view.room) {
    return (
      <div className="pdp__room">
        <ModelRoom artwork={art} room={room(view.room)} wall={wall} format={format} light={1} sceneRef={dummy} frameTone={tone} mat={mat} floating={floating} />
      </div>
    );
  }
  if (view.id === 'detail') {
    return art.image
      ? <div className="pdp__detail" style={{ backgroundImage: `url("${art.image}")`, '--detail-thumb': `url("${srcSetUrl(art.srcSet, 800) || art.image}")` }} role="img" aria-label={t('Détail de la matière de {title}', { title: art.title })} />
      : <div className={`pdp__detail art art--${art.placeholder} art-var-${art.variant}`} aria-hidden="true" />;
  }
  return <FramedArt art={art} tone={tone} mat={mat} longCm={longCm} floating={floating} main={main} />;
};

// Fenêtre « Guide des tailles » : chaque format dessiné à l'échelle, pour comparer d'un coup d'œil.
const SizeGuide = ({ sizes, current, onPick, onClose }) => {
  const t = useT();
  const { locale } = useFormat();
  const closeRef = useRef(null);
  useEffect(() => {
    const opener = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; opener?.focus?.(); };
  }, [onClose]);
  const max = Math.max(...sizes.map((z) => Math.max(z.widthCm, z.heightCm)));
  return createPortal(
    <div className="pdp__modal" onClick={onClose}>
      <div className="pdp__dialog" role="dialog" aria-modal="true" aria-labelledby="size-guide-title" onClick={(e) => e.stopPropagation()}>
        <button ref={closeRef} type="button" className="pdp__disc pdp__dialog-close" onClick={onClose} aria-label={t('Fermer')}><Icon name="close" size={20} /></button>
        <h2 id="size-guide-title">{t('Guide des tailles')}</h2>
        <p>{t('Largeur × hauteur, en centimètres.')}</p>
        <ul className="pdp__guide">
          {sizes.map((z) => (
            <li key={z.code}>
              <span className="pdp__guide-box" aria-hidden="true"><i style={{ width: `${(z.widthCm / max) * 80}px`, height: `${(z.heightCm / max) * 80}px` }} /></span>
              <span className="pdp__guide-size">{sizeLabel(z, locale)}</span>
              <button type="button" onClick={() => { onPick(z.code); onClose(); }} aria-pressed={z.code === current}>
                {z.code === current ? t('Sélectionné') : t('Choisir')}
              </button>
            </li>
          ))}
        </ul>
        <a className="pdp__guide-link" href="#chez-vous" onClick={onClose}>{t('Comparer dans une pièce')}</a>
      </div>
    </div>,
    document.body,
  );
};

// Vrai quand l'élément approche de l'écran (600 px d'avance) : la grande image de fond de « L'histoire de l'œuvre »,
// sous la ligne de flottaison, n'est plus téléchargée avant l'image principale (audit conversion du 23/12/2026).
// Sans IntersectionObserver (vieux navigateur, tests) : tout de suite.
const useNearScreen = (ref, key) => {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setNear(true); return undefined; }
    setNear(false);
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setNear(true); io.disconnect(); }
    }, { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, key]);
  return near;
};

// Coin de cadre dessiné (bouton d'encadrement).
const Corner = ({ tone }) => <span className={`pdp__corner pdp__corner--${tone}`} aria-hidden="true" />;

const ArtworkPage = () => {
  const t = useT();
  const deliveryLines = useDeliveryLines();
  const { money, locale } = useFormat();
  const formatPrice = (v) => (v == null ? null : money(v));
  const { slug } = useParams();
  const dispatch = useDispatch();
  const artworks = useSelector((s) => s.artwork);
  const collections = useSelector((s) => s.collection);
  const { isFavorite, toggle } = useFavorites();
  const { offer, loading: offerLoading, error: offerError } = useArtworkOffer(slug);
  const promotion = useArtworkPromotion(slug);   // Admin · Promotions : remise calculée par le serveur
  const site = useSiteMode();
  const [sel, setSel] = useState(null);
  const [params] = useSearchParams();
  const [view, setView] = useState(VIEWS[0]);
  const [zoom, setZoom] = useState(false);
  const [added, setAdded] = useState(false);
  const [guide, setGuide] = useState(false);
  const [simRoom, setSimRoom] = useState(SIM_ROOMS[0].id);
  const [wallId, setWallId] = useState(WALLS[0].id);
  const touch = useRef(null);
  const pageRef = useRef(null);
  const simRef = useRef(null);
  const ctaRef = useRef(null);
  // Le bouton « Ajouter au panier » de la fiche est-il à l'écran ? Sinon, barre d'achat fixe en bas (téléphone).
  // Sans IntersectionObserver (vieux navigateur) : pas de barre, la fiche reste telle quelle.
  const [ctaVisible, setCtaVisible] = useState(true);
  const macroRef = useRef(null);

  // L'œuvre elle-même d'abord (route d'une seule œuvre, tâche 20261223-1240) : l'image principale ne dépend plus du
  // catalogue entier. Catalogue et collections (même collection, nom de la collection) sont lus APRÈS sa réponse,
  // pour laisser passer d'abord sa requête et son image ; déjà chargés (venue d'une grille) : rien n'est relu.
  const listed = artworks.items.find((a) => a.slug === slug);
  const single = useArtworkBySlug(slug, Boolean(listed));
  useEffect(() => {
    if (!listed && !single.done) return;
    if (!artworks.loaded) dispatch(fetchArtworks());
    if (!collections.loaded) dispatch(fetchCollections());
  }, [dispatch, artworks.loaded, collections.loaded, listed, single.done]);

  const raw = listed ?? single.item;
  const collection = raw ? collections.items.find((c) => c.id === raw.collectionId) : null;
  const collectionSlug = raw?.collectionSlug ?? collection?.slug;
  const art = useMemo(() => (raw ? toArtwork(raw, placeholderFor(collectionSlug)) : null), [raw, collectionSlug]);
  // Dans la même collection : les autres œuvres publiées (ordre de l'admin), 4 au plus.
  const related = useMemo(() => (raw ? artworks.items
    .filter((a) => a.collectionId === raw.collectionId && a.slug !== raw.slug && a.isPublished !== false && a.imagePath)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .slice(0, RELATED_COUNT)
    .map((a, i) => toArtwork(a, placeholderFor(collectionSlug), i)) : []), [artworks.items, raw, collectionSlug]);
  // Avis clients publiés sur cette œuvre (note près du titre, section en bas, données structurées).
  const reviews = useArtworkReviews(raw?.id);
  useReveal(pageRef, [slug, Boolean(art), related.length]);
  const macroNear = useNearScreen(macroRef, `${slug}-${Boolean(art)}`);

  useEffect(() => { document.title = art ? `${art.title} · Mimiarte` : t('Œuvre · Mimiarte'); }, [art, t]);
  // Nouvelle œuvre : vue par défaut ; nouvelle offre : version de base sélectionnée.
  useEffect(() => { setView(VIEWS[0]); setAdded(false); setGuide(false); }, [slug]);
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

  const hasOffer = Boolean(offer?.supports?.length && sel);
  useEffect(() => {
    const el = ctaRef.current;
    if (!hasOffer || !el || typeof IntersectionObserver === 'undefined') { setCtaVisible(true); return undefined; }
    const io = new IntersectionObserver(([entry]) => setCtaVisible(Boolean(entry?.isIntersecting)));
    io.observe(el);
    return () => io.disconnect();
  }, [hasOffer, slug, art]);
  // Barre affichée : le bandeau cookies se pose au-dessus d'elle (classe sur <body>, voir App.css).
  // Jamais par-dessus une fenêtre : guide des tailles ou plein écran ouvert = pas de barre (remarque d'Omar, 23/12).
  const buybar = hasOffer && !ctaVisible && !guide && !zoom;
  useEffect(() => {
    if (!buybar) return undefined;
    document.body.classList.add('has-buybar');
    return () => document.body.classList.remove('has-buybar');
  }, [buybar]);
  // Message « commande indisponible » dans la barre : elle est plus haute, le bandeau cookies et le pied de page suivent.
  const tallBuybar = buybar && commandeIndisponible(offer);
  useEffect(() => {
    if (!tallBuybar) return undefined;
    document.body.classList.add('has-buybar-indispo');
    return () => document.body.classList.remove('has-buybar-indispo');
  }, [tallBuybar]);

  const step = useCallback((d) => setView((v) => VIEWS[(VIEWS.findIndex((x) => x.id === v.id) + d + VIEWS.length) % VIEWS.length]), []);
  const closeGuide = useCallback(() => setGuide(false), []);

  if (!art) {
    return artworks.loaded
      ? <ComingSoon title={t('Œuvre introuvable')} />
      : <section className="pdp pdp--loading container"><p>{t('Chargement de l’œuvre…')}</p></section>;
  }

  const ready = Boolean(offer && sel && offer.supports.length);
  const indispo = commandeIndisponible(offer);   // grille de prix illisible côté serveur : prix affichés, achat désactivé
  const choice = ready ? describeSelection(offer, sel) : null;
  const basePrice = ready ? findPrice(offer, sel) : null;
  const promoLine = ready && basePrice != null ? findPromo(promotion, sel) : null;
  const price = promoLine ? promoLine.price : basePrice;   // prix réellement payé (le panier le recalcule côté serveur)
  const priceNoMat = ready ? findPrice(offer, { ...sel, mat: null }) : null;
  const matPrice = ready && choice.size?.matAllowed && choice.support.mats.length
    ? findPrice(offer, { ...sel, mat: choice.support.mats[0].code }) : null;
  const tone = FRAME_TONES[sel?.frame] ?? 'black';
  const longCm = choice?.size ? Math.max(choice.size.widthCm, choice.size.heightCm) : 60;
  const format = choice?.size ? { long: longCm, label: sizeLabel(choice.size, locale) } : { long: longCm, hidden: true };
  const wall = WALLS.find((w) => w.id === wallId) ?? WALLS[0];
  const collectionName = raw.collectionName ?? collection?.name;
  const set = (patch) => { setSel((s) => nextSelection(offer, s, patch)); setAdded(false); };
  const floating = isFloatingFrame(sel?.support, tone, Boolean(sel?.mat));
  const viewerProps = { art, tone, mat: Boolean(sel?.mat), longCm, wall, format, floating };
  // Histoire : la description sans sa première phrase (déjà affichée sous le titre), en paragraphes.
  const lead = art.note || art.description;
  const rest = art.description && art.note && art.description.startsWith(art.note) ? art.description.slice(art.note.length) : art.description;
  const story = (rest || '').split(/\n+/).map((p) => p.trim()).filter(Boolean);

  const add = () => {
    if (indispo || price == null || !canAddToCart(site)) return;   // maintenance : l'ajout reste permis (le paiement, non)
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

  const sizeButtons = (className) => (
    <div className={`pdp__choices pdp__choices--sizes ${className ?? ''}`}>
      {choice.support.sizes.map((z) => (
        <button key={z.code} type="button" className="pdp__opt" aria-pressed={z.code === sel.size} onClick={() => set({ size: z.code })}>
          {sizeLabel(z, locale)}
        </button>
      ))}
    </div>
  );
  const onSwipeEnd = (e) => {
    const x0 = touch.current;
    touch.current = null;
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 55) step(dx < 0 ? 1 : -1);
  };

  return (
    <div className="pdp" ref={pageRef}>
      <nav className="pdp__crumbs" aria-label={t('Fil d’Ariane')}>
        <Link to="/">{t('Accueil')}</Link><span aria-hidden="true">›</span>
        <Link to="/collections">{t('Collections')}</Link><span aria-hidden="true">›</span>
        {collectionSlug && <><Link to={`/collections/${collectionSlug}`}>{collectionName}</Link><span aria-hidden="true">›</span></>}
        <span aria-current="page">{art.title}</span>
      </nav>

      <section id="offre" className="pdp__offer" aria-labelledby="artwork-title">
        {/* ---------------- Galerie */}
        <div className="pdp__gallery">
          <div className="pdp__stage" onKeyDown={(e) => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); }}
            onTouchStart={(e) => { touch.current = e.touches[0].clientX; }} onTouchEnd={onSwipeEnd}>
            <button type="button" className="pdp__view" onClick={() => setZoom(true)} aria-label={t('Agrandir : {view}', { view: t(view.label) })}>
              <Viewer view={view} {...viewerProps} main />
            </button>
            <button type="button" className={`pdp__disc pdp__fav ${isFavorite(art.slug) ? 'is-on' : ''}`} onClick={() => toggle(art.slug)}
              aria-pressed={isFavorite(art.slug)} aria-label={isFavorite(art.slug) ? t('Retirer des favoris') : t('Ajouter aux favoris')}>
              <Icon name="heart" size={20} />
            </button>
            <button type="button" className="pdp__disc pdp__zoom" onClick={() => setZoom(true)} aria-label={t('Plein écran')}>
              <Icon name="overview" size={20} />
            </button>
            <button type="button" className="pdp__nav pdp__nav--prev" onClick={() => step(-1)} aria-label={t('Image précédente')}><Icon name="chevronLeft" size={18} /></button>
            <button type="button" className="pdp__nav pdp__nav--next" onClick={() => step(1)} aria-label={t('Image suivante')}><Icon name="chevronRight" size={18} /></button>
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
          <a className="pdp__try" href="#chez-vous"><Icon name="sofa" size={20} /> {t('Voir l’œuvre chez vous')}</a>
        </div>

        {/* ---------------- Informations et achat */}
        <div className="pdp__info">
          {collectionSlug
            ? <Link to={`/collections/${collectionSlug}`} className="eyebrow pdp__eyebrow">{t('Collection {name}', { name: collectionName })}</Link>
            : collectionName && <p className="eyebrow pdp__eyebrow">{t('Collection {name}', { name: collectionName })}</p>}
          <h1 id="artwork-title" className="pdp__title">{art.title}</h1>
          <RatingSummaryLink data={reviews} />
          <p className="pdp__price" aria-live="polite">
            {promoLine ? <PromoPrice promo={promoLine} format={formatPrice} />
              : (price != null ? formatPrice(price) : (offerLoading ? '…' : t('Prix sur demande')))}
            {price != null && <ApproxPrice value={price} className="pdp__approx" />}
          </p>
          {promoLine && promotion?.endsAt && <PromoCountdown endsAt={promotion.endsAt} />}
          {lead && <p className="pdp__lead">{lead}</p>}

          {offerError && <p className="alert alert--error" role="alert">{offerError}</p>}
          {!offerLoading && offer && !offer.supports.length && (
            <p className="alert alert--info">{t('Cette œuvre n’est pas encore disponible à la vente.')}</p>
          )}

          {ready && (
            <>
              <div className="pdp__opts">
                <h3>{t('Support d’impression')}</h3>
                <div className="pdp__choices pdp__choices--supports">
                  {offer.supports.map((s) => (
                    <button key={s.code} type="button" className="pdp__opt" aria-pressed={s.code === sel.support} onClick={() => set({ support: s.code })}>
                      <Icon name={SUPPORT_ICON[s.code] ?? 'frame'} size={20} /> {t(s.label)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pdp__opts">
                <div className="pdp__labelrow">
                  <h3>{t('Dimensions')}</h3>
                  <button type="button" className="pdp__guide-open" onClick={() => setGuide(true)}>{t('Guide des tailles')}</button>
                </div>
                {sizeButtons()}
              </div>

              <div className="pdp__opts">
                <h3>{sel.support === 'toile' ? t('Encadrement flottant') : t('Encadrement')}</h3>
                <div className="pdp__choices pdp__choices--frames" style={{ '--cols': choice.support.frames.length }}>
                  {choice.support.frames.map((f) => (
                    <button key={f.code} type="button" className="pdp__opt pdp__opt--frame" aria-pressed={f.code === sel.frame} onClick={() => set({ frame: f.code })}>
                      <Corner tone={FRAME_TONES[f.code] ?? 'none'} />
                      <span>{t(f.label)}</span>
                      {f.code === sel.frame && <Icon name="check" size={13} className="pdp__check" />}
                    </button>
                  ))}
                </div>
              </div>

              {matPrice != null && (
                <label className="pdp__mat">
                  <input type="checkbox" checked={Boolean(sel.mat)}
                    onChange={(e) => set({ mat: e.target.checked ? choice.support.mats[0].code : null })} />
                  <span>
                    <strong>{t(choice.support.mats[0].label)}</strong>
                    <small>
                      {t('L’œuvre respire dans une large marge blanche, comme en galerie')}
                      {matPrice > (priceNoMat ?? 0) ? ` (+${formatPrice(matPrice - priceNoMat)})` : ''}.
                    </small>
                  </span>
                </label>
              )}

              {!site.canBuy && (
                <p className="alert alert--info" role="status">
                  {isMaintenance(site) ? t(PAYMENT_MAINTENANCE_TEXT) : [site.message || (MODE_TEXTS[site.mode]?.banner ? t(MODE_TEXTS[site.mode].banner) : t('Les commandes sont momentanément suspendues.')), reopenText(site.reopenAt)].filter(Boolean).join(' ')}
                </p>
              )}
              <CommandeIndisponible visible={indispo} />
              <button ref={ctaRef} type="button" className="pdp__cta" onClick={add} disabled={indispo || price == null || !canAddToCart(site)}>
                <Icon name="cart" size={22} />
                <span>{t('Ajouter au panier')}</span>
                {price != null && <span className="pdp__cta-price">— {formatPrice(price)}</span>}
              </button>
              {added && (
                <p className="pdp__added" role="status">
                  <span>✓ {t('Ajouté à votre panier.')}</span>
                  <Link to="/cart">{t('Voir le panier')}</Link>
                </p>
              )}
              <DeliveryTimes className="pdp__delivery" />
            </>
          )}

          <ul className="pdp__promises">
            <li><Icon name="truck" size={20} /> {t('Livraison offerte dans l’Union européenne')}{' · '}<Link to="/livraison">{t('Livraison internationale')}</Link></li>
            <li><Icon name="diamond" size={20} /> {t('Imprimé à la commande')}</li>
            <li><Icon name="lock" size={20} /> {t('Paiement sécurisé avec Stripe')}</li>
          </ul>
        </div>
      </section>

      {/* ---------------- L'histoire de l'œuvre */}
      <section className="pdp__story" aria-labelledby="story-title">
        <div className="pdp__macro" ref={macroRef} style={art.image && macroNear ? { backgroundImage: `url("${art.image}")`, '--macro-small': `url("${srcSetUrl(art.srcSet, 1200) || art.image}")` } : undefined} role="img"
          aria-label={t('Détail de la matière de {title}', { title: art.title })} />
        <div className="pdp__words" data-reveal>
          <p className="eyebrow">{t('L’histoire de l’œuvre')}</p>
          <h2 id="story-title" className="htitle">{art.title}</h2>
          {story.map((p) => <p key={p}>{p}</p>)}
          {collectionSlug && <Link to={`/collections/${collectionSlug}`} className="hlink">{t('Découvrir la collection {name}', { name: collectionName })}</Link>}
        </div>
      </section>

      {/* ---------------- L'œuvre chez vous */}
      <section id="chez-vous" className="pdp__sim" aria-labelledby="sim-title">
        <div className="pdp__sim-top">
          <h2 id="sim-title" className="htitle">{t('L’œuvre')} <em>{t('chez vous')}</em></h2>
          <div className="pdp__rooms" role="group" aria-label={t('Pièce')}>
            {SIM_ROOMS.map((r) => (
              <button key={r.id} type="button" aria-pressed={r.id === simRoom} onClick={() => setSimRoom(r.id)}>{t(r.label)}</button>
            ))}
          </div>
        </div>
        <div className="pdp__sim-grid">
          <div className="pdp__mock">
            <ModelRoom artwork={art} room={room(simRoom)} wall={wall} format={format} light={1} sceneRef={simRef} frameTone={tone} mat={Boolean(sel?.mat)} floating={floating} />
          </div>
          <div className="pdp__settings">
            <h3>{t('Couleur du mur')}</h3>
            <div className="pdp__paint">
              {WALLS.map((w) => (
                <button key={w.id} type="button" style={{ background: w.color }} aria-label={t(w.label)} aria-pressed={w.id === wall.id} onClick={() => setWallId(w.id)} />
              ))}
              <span>{t(wall.label)}</span>
            </div>
            {ready && (
              <>
                <h3>{t('Dimensions')}</h3>
                {sizeButtons('pdp__choices--sim')}
                <p className="pdp__spec">{t(choice.summary)}</p>
              </>
            )}
            <p className="pdp__note">{t('Aperçu à l’échelle indicative. Les couleurs peuvent varier selon votre écran.')}</p>
            <a className="hlink" href="#offre">{t('Revenir à ma sélection')}</a>
          </div>
        </div>
      </section>

      {/* ---------------- Matériaux et finitions */}
      <section className="pdp__facts" aria-labelledby="facts-title">
        <div>
          <h2 id="facts-title" className="htitle">{t('Matériaux')} <em>{t('et finitions')}</em></h2>
          <p>{t('Un tirage d’art du Studio Mimiarte. Les textures que vous voyez font partie de l’image : le tirage est lisse, sans relief au toucher.')}</p>
        </div>
        <div className="pdp__questions">
          {offer?.supports.map((s) => (
            <details key={s.code}>
              <summary>{t(s.label)}</summary>
              <p>{t(s.description)}</p>
              {s.mats?.length > 0 && <p className="pdp__muted">{t('Passe-partout : il fait partie du format du cadre ; l’image est donc un peu plus petite que les dimensions annoncées.')}</p>}
            </details>
          ))}
          <details>
            <summary>{t('Livraison et retours')}</summary>
            {DELIVERY_TEXT.map((text) => <p key={text}>{t(text)}</p>)}
            <p>{deliveryLines.join(' · ')}.</p>
            <p><Link to="/legal/cgv">{t('Conditions de vente')}</Link></p>
          </details>
          <details>
            <summary>{t('Avis sur la galerie')}</summary>
            <p><Link to="/avis">{t('Lire les avis des clients Mimiarte')}</Link></p>
          </details>
        </div>
      </section>

      <div className="pdp__reviews">
        <ArtworkReviewsSection art={art} data={reviews} />
      </div>

      {/* ---------------- Exposition virtuelle */}
      {collectionSlug && (
        <section className="hvisit pdp__visit" aria-labelledby="visit-title">
          <img className="hvisit__bg" src={galleryImage} alt="" loading="lazy" decoding="async" />
          <div className="hwriting hvisit__text" data-reveal>
            <p className="eyebrow">{t('Exposition virtuelle')}</p>
            <h2 id="visit-title" className="htitle"><em>{collectionName}</em></h2>
            <Link to={`/expositions/${collectionSlug}`} className="btn btn--gold">{t('Entrer dans l’exposition')}</Link>
          </div>
        </section>
      )}

      {/* ---------------- Dans la même collection */}
      {related.length > 0 && (
        <section className="hsec pdp__related" aria-labelledby="related-title">
          <div className="hwrap">
            <h2 id="related-title" className="htitle">{t('Dans la même')} <em>{t('collection')}</em></h2>
            <PrintGrid works={related} square />
          </div>
        </section>
      )}

      {/* ---------------- Barre d'achat (téléphone, 23/12/2026) : visiteurs des publicités arrivés sur la fiche ;
          visible tant que le bouton de la fiche n'est pas à l'écran. Titre, format choisi, prix, même ajout au panier. */}
      {buybar && ready && (
        <div className="pdp__buybar" data-testid="pdp-buybar">
          <CommandeIndisponible visible={indispo} className="pdp__buybar-indispo" />
          <div className="pdp__buybar-info">
            {added ? (
              <span className="pdp__buybar-done" role="status">✓ {t('Ajouté à votre panier.')}</span>
            ) : (
              <>
                <span className="pdp__buybar-title">{art.title}</span>
                <span className="pdp__buybar-meta">
                  {choice.size && <span>{sizeLabel(choice.size, locale)}</span>}
                  {price != null && <strong>{formatPrice(price)}</strong>}
                </span>
              </>
            )}
          </div>
          {added ? (
            <Link to="/cart" className="pdp__buybar-btn">{t('Voir le panier')}</Link>
          ) : (
            <button type="button" className="pdp__buybar-btn" onClick={add} disabled={indispo || price == null || !canAddToCart(site)}>
              {t('Ajouter au panier')}
            </button>
          )}
        </div>
      )}

      {guide && ready && <SizeGuide sizes={choice.support.sizes} current={sel.size} onPick={(code) => set({ size: code })} onClose={closeGuide} />}

      {zoom && view.id === 'oeuvre' && art.image && (
        <ZoomViewer src={art.image} alt={art.alt || art.title} title={art.title} onClose={() => setZoom(false)} />
      )}
      {zoom && !(view.id === 'oeuvre' && art.image) && (
        <div className="pdp__lightbox" role="dialog" aria-modal="true" aria-label={t('{title} — {view}, en plein écran', { title: art.title, view: t(view.label) })} onClick={() => setZoom(false)}>
          {/* La vue sélectionnée, en grand : le détail ou la pièce choisis */}
          <div className={`pdp__lightbox-stage pdp__lightbox-stage--${view.id}`} onClick={(e) => e.stopPropagation()}>
            <Viewer view={view} {...viewerProps} />
          </div>
          <button type="button" className="pdp__lightbox-close" onClick={() => setZoom(false)} aria-label={t('Fermer')}><Icon name="close" /></button>
        </div>
      )}
    </div>
  );
};

export default ArtworkPage;
