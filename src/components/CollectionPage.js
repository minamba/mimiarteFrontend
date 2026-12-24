import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { Link } from '../lib/i18n/router';
import ArtImage from './ArtImage';
import { cardSizes } from '../lib/images/media';
import Icon from './Icons';
import ComingSoon from './ComingSoon';
import ZoomViewer from './ZoomViewer';
import { fetchCollections } from '../lib/actions/collectionActions';
import { fetchArtworks } from '../lib/actions/artworkActions';
import { exhibitionBySlug } from '../lib/content/exhibitions';
import useFavorites from '../lib/hooks/useFavorites';
import useOverlayNav from '../lib/hooks/useOverlayNav';
import useReveal from '../lib/hooks/useReveal';
import { useT } from '../lib/i18n/I18nProvider';
import { useFormat } from '../lib/i18n/format';
import { useCardPromotions } from '../lib/hooks/usePromotions';
import { FromPrice } from './promotions/PromoPrice';
import { tk } from '../lib/i18n/keys';
import { heroSlideSizes, heroSlideStyle } from './collection/heroSlide';

// Phrase traduite contenant {name} : le nom est mis en valeur (<em>) à sa place, quel que soit l'ordre des mots de la langue.
const withName = (text, name) => {
  const [before, after = ''] = text.split('{name}');
  return <>{before}<em>{name}</em>{after}</>;
};

const two = (n) => String(n).padStart(2, '0');
const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// Fond du haut de page : les œuvres se succèdent en fondu (la suivante n'apparaît qu'une fois chargée).
const HeroWall = ({ works, current }) => {
  const [shown, setShown] = useState({ now: current, before: null });
  const ready = (i) => setShown((s) => (s.now === i ? s : { now: i, before: s.now }));
  const layer = (i, cls, onLoad) => {
    const w = works[i];
    return (
      <img key={`${cls}-${w.slug}`} className={`chero__slide ${cls}`} src={w.image} srcSet={w.srcSet || undefined}
        sizes={w.srcSet ? heroSlideSizes(w.ratio) : undefined} style={heroSlideStyle(w.framing)} alt="" onLoad={onLoad}
        loading={i === 0 ? 'eager' : undefined} fetchPriority={i === 0 ? 'high' : undefined} decoding="async" />
    );
  };
  return (
    <div className="chero__wall" aria-hidden="true">
      {shown.before != null && shown.before !== shown.now && layer(shown.before, 'is-before')}
      {layer(shown.now, 'is-on')}
      {current !== shown.now && layer(current, 'is-loading', () => ready(current))}
    </div>
  );
};

// Panneau « Les N œuvres » : toutes les œuvres encadrées comme sur un mur de salon ; un clic mène à l'œuvre dans la page.
const Salon = ({ name, works, price, promos, isFavorite, toggle, onPick, onClose }) => {
  const t = useT();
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

  return createPortal(
    <div className="csalon" role="dialog" aria-modal="true" aria-labelledby="csalon-title">
      <button ref={closeRef} type="button" className="cround csalon__close" onClick={onClose} aria-label={t('Fermer')}><Icon name="close" size={20} /></button>
      <header className="csalon__head">
        <p className="ceyebrow ceyebrow--lines">{t('Collection')}</p>
        <h2 id="csalon-title" className="csalon__title">{name}</h2>
      </header>
      <ul className="csalon__wall">
        {works.map((w, i) => (
          <li key={w.slug} className="csalon__piece" style={{ '--ratio': w.ratio, '--n': i }}>
            <button type="button" className="csalon__frame" onClick={() => onPick(i)} aria-label={t('Découvrir {title}', { title: w.title })}>
              <img src={w.image} srcSet={w.srcSet || undefined} sizes={w.srcSet ? cardSizes(w.ratio) : undefined} alt={w.alt}
                className="csalon__img" loading="lazy" decoding="async" />
            </button>
            <div className="csalon__legend">
              <button type="button" className="csalon__label" onClick={() => onPick(i)}>
                {w.title}
                {w.fromPrice != null && <FromPrice as="small" from={w.fromPrice} promo={promos?.artworks.get(w.id)} format={price} />}
              </button>
              <FavButton slug={w.slug} title={w.title} isFavorite={isFavorite} toggle={toggle} className="csalon__fav" />
            </div>
          </li>
        ))}
      </ul>
    </div>,
    document.body,
  );
};

const FavButton = ({ slug, title, isFavorite, toggle, className }) => {
  const t = useT();
  const on = isFavorite(slug);
  return (
    <button type="button" className={`${className} ${on ? 'is-on' : ''}`} onClick={() => toggle(slug)} aria-pressed={on}
      aria-label={`${on ? t('Retirer des favoris') : t('Ajouter aux favoris')} · ${title}`}>
      <Icon name="heart" size={19} />
    </button>
  );
};

// Page d'une collection : grand haut de page où défilent les œuvres, puis une œuvre par écran,
// le panneau « Les N œuvres », la loupe plein écran et l'accès à l'exposition virtuelle.
const CollectionPage = () => {
  const t = useT();
  const { money } = useFormat();
  const price = (value) => (value == null ? null : money(value));
  const promos = useCardPromotions();   // Admin · Promotions : prix remisé des cartes (serveur)
  const { slug } = useParams();
  const dispatch = useDispatch();
  const collections = useSelector((s) => s.collection);
  const artworks = useSelector((s) => s.artwork);
  const { isFavorite, toggle } = useFavorites();
  const [current, setCurrent] = useState(0);
  const [salonOpen, setSalonOpen] = useState(false);
  const [zoom, setZoom] = useState(null);   // index de l'œuvre agrandie
  const worksRef = useRef(null);

  useEffect(() => {
    if (!collections.loaded) dispatch(fetchCollections());
    dispatch(fetchArtworks());
  }, [dispatch, collections.loaded]);

  const raw = collections.items.find((c) => c.slug === slug);
  const ex = useMemo(() => exhibitionBySlug(collections.items, slug, artworks.items), [collections.items, slug, artworks.items]);
  useEffect(() => { document.title = ex ? `${ex.name} · ${t('Collection')} · Mimiarte` : `${t('Collection')} · Mimiarte`; }, [ex, t]);
  useOverlayNav(Boolean(ex));

  const works = useMemo(() => (ex?.hasRealArtworks ? ex.artworks : []), [ex]);
  const count = works.length;
  const slides = useMemo(() => works.filter((w) => w.image), [works]);
  useEffect(() => { setCurrent(0); setZoom(null); setSalonOpen(false); }, [slug]);
  useReveal(worksRef, [slug, count]);

  const step = useCallback((d) => setCurrent((c) => (slides.length ? (c + d + slides.length) % slides.length : 0)), [slides.length]);
  const showZoom = useCallback((i) => setZoom(((i % count) + count) % count), [count]);

  // Flèches du clavier : œuvre précédente / suivante dans la loupe, sinon dans le haut de page (tant qu'il est visible).
  useEffect(() => {
    const onKey = (e) => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d || e.altKey || e.ctrlKey || e.metaKey || /input|textarea|select/i.test(e.target?.tagName)) return;
      if (zoom != null) showZoom(zoom + d);
      else if (!salonOpen && window.scrollY < window.innerHeight * 0.6) step(d);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [zoom, salonOpen, showZoom, step]);

  const goTo = useCallback((i) => {
    setSalonOpen(false);
    const el = document.getElementById(`oeuvre-${works[i]?.slug}`);
    requestAnimationFrame(() => el?.scrollIntoView?.({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }));
  }, [works]);
  const closeSalon = useCallback(() => setSalonOpen(false), []);

  if (!ex) {
    return collections.loaded
      ? <ComingSoon title={tk('Collection introuvable')} />
      : <section className="cpage cpage--loading"><p>{t('Chargement de la collection…')}</p></section>;
  }

  const loadingWorks = !artworks.loaded;
  // « À partir de » de la collection : calculé par le serveur (minimum des œuvres publiées) ; absent = rien affiché.
  const from = raw?.fromPrice ?? null;
  const allWorks = count > 1 ? t('Les {n} œuvres', { n: count }) : t('L’œuvre');
  const slide = slides[current] ?? null;
  const zoomed = zoom != null ? works[zoom] : null;

  return (
    <div className="cpage">
      {/* --- Haut de page : les œuvres en fond, présentation de la collection */}
      <section className="chero" aria-labelledby="collection-title">
        {slide
          ? <HeroWall key={slug} works={slides} current={current} />
          : <div className="chero__wall"><ArtImage image={ex.image} placeholder={ex.placeholder} framing={ex.framing} alt={ex.alt} eager className="chero__cover" /></div>}
        <div className="chero__shade" aria-hidden="true" />

        <div className="chero__crumbrow">
          <nav className="chero__crumbs" aria-label={t('Fil d’Ariane')}>
            <Link to="/">{t('Accueil')}</Link><span aria-hidden="true">/</span>
            <Link to="/collections">{t('Collections')}</Link><span aria-hidden="true">/</span>
            <strong aria-current="page">{ex.name}</strong>
          </nav>
          {count > 0 && (
            <button type="button" className="chero__all" onClick={() => setSalonOpen(true)}>
              <Icon name="grid" size={17} /> <span>{allWorks}</span>
            </button>
          )}
        </div>

        <div className="chero__cover-text">
          <p className="ceyebrow ceyebrow--lines">{t('Collection')}</p>
          <h1 id="collection-title" className="chero__title">{ex.name}</h1>
          <p className="chero__tagline">{t(ex.tagline)}</p>
          {raw?.description && <p className="chero__story">{raw.description}</p>}
          {(count > 0 || from != null) && (
            <p className="chero__meta">
              {count > 0 && <span>{count > 1 ? t('{n} œuvres', { n: count }) : t('{n} œuvre', { n: count })}</span>}
              {from != null && <FromPrice from={from} promo={raw?.id != null ? promos.collections.get(raw.id) : undefined} format={price} />}
              <span>{t('Tirages d’art')}</span>
            </p>
          )}
          <div className="chero__actions">
            {count > 0 && (
              <a href="#oeuvres" className="cbtn cbtn--light" onClick={(e) => { e.preventDefault(); goTo(0); }}>{t('Découvrir la collection')}</a>
            )}
            <Link to={`/expositions/${ex.slug}`} className="cbtn cbtn--ghost"><Icon name="cube" size={18} /> {t('Entrer dans l’exposition')}</Link>
          </div>
        </div>

        {slide && (
          <div className="chero__bottom">
            <button type="button" className="chero__caption" onClick={() => showZoom(works.indexOf(slide))} aria-label={t('Agrandir {title}', { title: slide.title })}>
              <small>Studio Mimiarte</small>
              <span aria-live="polite">{slide.title}</span>
            </button>
            {slides.length > 1 && (
              <div className="chero__controls">
                <div className="chero__count">
                  <b>{two(current + 1)}</b>
                  <span className="chero__track" aria-hidden="true"><i style={{ width: `${((current + 1) / slides.length) * 100}%` }} /></span>
                  <span>{two(slides.length)}</span>
                </div>
                <button type="button" className="cround" onClick={() => step(-1)} aria-label={t('Œuvre précédente')}><Icon name="chevronLeft" size={20} /></button>
                <button type="button" className="cround" onClick={() => step(1)} aria-label={t('Œuvre suivante')}><Icon name="chevronRight" size={20} /></button>
              </div>
            )}
          </div>
        )}
        <span className="chero__scroll" aria-hidden="true" />
      </section>

      {/* --- Les œuvres : une par écran, image et texte en alternance */}
      <section id="oeuvres" className="cworks" aria-labelledby="works-title" ref={worksRef}>
        <h2 id="works-title" className="sr-only">{withName(t('Les œuvres {name}'), ex.name)}</h2>

        {loadingWorks && count === 0 && <p className="cpage__empty container">{t('Chargement des œuvres…')}</p>}
        {!loadingWorks && count === 0 && (
          <div className="cpage__empty container">
            <p>{t('Les œuvres de cette collection arrivent très bientôt.')}</p>
            <Link to={`/expositions/${ex.slug}`} className="link-underline">{t('Découvrir l’exposition en attendant')} <Icon name="arrowRight" size={18} /></Link>
          </div>
        )}

        {works.map((w, i) => (
          <article key={w.slug} id={`oeuvre-${w.slug}`} className="cwork">
            <button type="button" className="cwork__art" data-reveal onClick={() => showZoom(i)} aria-label={t('Agrandir {title}', { title: w.title })} disabled={!w.image}>
              {w.image
                ? <img src={w.image} srcSet={w.srcSet || undefined} sizes={w.srcSet ? '(max-width: 750px) 84vw, 50vw' : undefined}
                    alt={w.alt} loading="lazy" decoding="async" style={{ aspectRatio: w.ratio }} />
                : <ArtImage placeholder={w.placeholder} alt={w.alt} className="cwork__placeholder" />}
            </button>
            <div className="cwork__info" data-reveal>
              <p className="ceyebrow">Studio Mimiarte</p>
              <h3 className="cwork__title">{w.title}</h3>
              {w.note && <p className="cwork__text">{w.note}</p>}
              {w.fromPrice != null && <FromPrice as="p" from={w.fromPrice} promo={promos.artworks.get(w.id)} format={price} className="cwork__price" />}
              <div className="cwork__actions">
                <Link to={`/artworks/${w.slug}`} className="cbtn cbtn--dark">{t('Voir la fiche de l’œuvre')}</Link>
                <FavButton slug={w.slug} title={w.title} isFavorite={isFavorite} toggle={toggle} className="cround cround--fav" />
              </div>
            </div>
          </article>
        ))}

        {count > 1 && (
          <div className="cworks__foot">
            <button type="button" className="cworks__all" onClick={() => setSalonOpen(true)}><Icon name="grid" size={17} /> {allWorks}</button>
            <a href="#collection-title" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' }); }}>{t('Retour en haut')}</a>
          </div>
        )}
      </section>

      {/* --- Invitation à l'exposition */}
      {count > 0 && (
        <section className="cpage__visit">
          <div className="container cpage__visit-inner">
            <div>
              <p className="eyebrow">{t('Exposition virtuelle')}</p>
              <h2 className="cpage__visit-title">{withName(t('Visitez {name} comme dans une galerie'), ex.name)}</h2>
              <p className="cpage__visit-text">{t('Parcourez la salle, approchez chaque œuvre sous son éclairage, puis voyez-la chez vous, à l’échelle réelle.')}</p>
            </div>
            <Link to={`/expositions/${ex.slug}`} className="btn btn--gold"><Icon name="cube" size={18} /> {t('Entrer dans l’exposition')}</Link>
          </div>
        </section>
      )}

      {salonOpen && (
        <Salon name={ex.name} works={works} price={price} promos={promos} isFavorite={isFavorite} toggle={toggle} onPick={goTo} onClose={closeSalon} />
      )}

      {zoomed && (
        <ZoomViewer key={zoomed.slug} src={zoomed.image} alt={zoomed.alt} title={zoomed.title} onClose={() => setZoom(null)}
          actions={count > 1 && (
            <div className="zoomv__nav" role="group" aria-label={t('Œuvres')}>
              <button type="button" onClick={() => showZoom(zoom - 1)} aria-label={t('Œuvre précédente')}><Icon name="chevronLeft" size={18} /></button>
              <button type="button" onClick={() => showZoom(zoom + 1)} aria-label={t('Œuvre suivante')}><Icon name="chevronRight" size={18} /></button>
            </div>
          )} />
      )}
    </div>
  );
};

export default CollectionPage;
