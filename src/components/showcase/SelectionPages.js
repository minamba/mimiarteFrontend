import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate } from '../../lib/i18n/router';
import Icon from '../Icons';
import { ModelRoom, ROOMS, WALLS } from '../exhibition/SituationView';
import { fetchArtworks } from '../../lib/actions/artworkActions';
import useFavorites from '../../lib/hooks/useFavorites';
import useReveal from '../../lib/hooks/useReveal';
import useBestSellers, { hasSales } from '../../lib/hooks/useBestSellers';
import { bestSellerList, coupsDeCoeurSelection } from './showcaseData';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { useCardPromotions } from '../../lib/hooks/usePromotions';
import { FromPrice } from '../promotions/PromoPrice';

// Pages « Nos coups de cœur » et « Best-sellers » (maquette « Sélections », 19/12/2026).
// Coups de cœur : une œuvre à l'honneur (en situation / l'œuvre seule) puis les autres coups de cœur.
// Best-sellers : un podium (3 premières) puis la suite du classement — uniquement avec de vraies ventes ;
// sans vente, /best-sellers renvoie vers /coups-de-coeur et le menu propose « Coups de cœur ».

const PODIUM = 3;
// Pièce montrée au survol d'une carte (tour à tour) : salon, chambre, salle à manger, salon au mur sauge.
const TILE_SCENES = [['salon', 'ivoire'], ['chambre', 'ivoire'], ['salle', 'ivoire'], ['salon', 'sauge']];
// Format montré dans les pièces : indicatif (aucune taille annoncée), 70 cm de grand côté.
const SCENE_FORMAT = { long: 70, hidden: true };
const sceneOf = (i) => {
  const [roomId, wallId] = TILE_SCENES[i % TILE_SCENES.length];
  return { room: ROOMS.find((r) => r.id === roomId) ?? ROOMS[0], wall: WALLS.find((w) => w.id === wallId) ?? WALLS[0] };
};

// Texte de l'œuvre : sa description, coupée proprement à la fin d'une phrase si elle est longue.
export const essayText = (text, max = 280) => {
  const s = (text ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  return end > 80 ? cut.slice(0, end + 1) : `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '')}…`;
};

const useArtworks = () => {
  const dispatch = useDispatch();
  const state = useSelector((s) => s.artwork);
  useEffect(() => { if (!state.loaded && !state.loading) dispatch(fetchArtworks()); }, [dispatch, state.loaded, state.loading]);
  return state;
};
const useTitle = (title) => useEffect(() => { document.title = `${title} · Mimiarte`; }, [title]);

export const Fav = ({ work, className = '' }) => {
  const t = useT();
  const { isFavorite, toggle } = useFavorites();
  const on = isFavorite(work.slug);
  return (
    <button type="button" className={`sel__like ${className} ${on ? 'is-on' : ''}`} onClick={() => toggle(work.slug)} aria-pressed={on}
      aria-label={`${on ? t('Retirer des favoris') : t('Ajouter aux favoris')} · ${work.title}`}>
      <Icon name="heart" size={19} />
    </button>
  );
};

export const CollectionLink = ({ work }) => {
  const t = useT();
  if (!work.collection) return null;
  return work.collectionSlug
    ? <Link to={`/collections/${work.collectionSlug}`} className="sel__category">{t('Collection {name}', { name: work.collection })}</Link>
    : <span className="sel__category">{t('Collection {name}', { name: work.collection })}</span>;
};

export const Price = ({ work }) => {
  const { money } = useFormat();
  const promos = useCardPromotions();   // Admin · Promotions : une seule lecture partagée (cache 60 s)
  return work.fromPrice != null ? <FromPrice from={work.fromPrice} promo={promos.artworks.get(work.id)} format={money} className="sel__price" /> : null;
};

// L'œuvre seule, encadrée sur un fond clair.
const Still = ({ work }) => (
  <span className="sel__still">
    <img src={work.image} srcSet={work.srcSet || undefined} sizes={work.srcSet ? '(max-width: 760px) 90vw, 30vw' : undefined}
      alt={work.alt} loading="lazy" decoding="async" />
  </span>
);

const Scene = ({ work, index }) => {
  const ref = useRef(null);
  const { room, wall } = sceneOf(index);
  return (
    <span className="sel__room">
      <ModelRoom artwork={work} room={room} wall={wall} format={SCENE_FORMAT} sceneRef={ref} frameTone="black" mat={false} />
    </span>
  );
};

// Carte : l'œuvre seule ; au survol (souris), l'œuvre accrochée dans une pièce (chargée au premier survol seulement).
const Tile = ({ work, index, rank, onInspect }) => {
  const t = useT();
  const [hovered, setHovered] = useState(false);
  return (
    <article className="sel__tile" data-reveal style={{ '--n': index % 4 }}>
      <button type="button" className="sel__view" onClick={() => onInspect(work)} onMouseEnter={() => setHovered(true)} onFocus={() => setHovered(true)}
        aria-label={t('Aperçu de {title}', { title: work.title })}>
        <Still work={work} />
        {hovered && <Scene work={work} index={index} />}
        {rank && <span className="sel__rank"><sup>{t('N°')}</sup> {rank}</span>}
      </button>
      <Fav work={work} className="sel__like--tile" />
      <div className="sel__legend">
        <CollectionLink work={work} />
        <h3><Link to={`/artworks/${work.slug}`}>{work.title}</Link></h3>
        <Price work={work} />
      </div>
    </article>
  );
};

// Œuvre à l'honneur : la pièce ou l'œuvre seule (bouton), son texte, son prix.
const Feature = ({ work, onInspect }) => {
  const t = useT();
  const [inRoom, setInRoom] = useState(true);
  return (
    <section className="sel__feature" aria-labelledby="feature-title">
      <div className="sel__scenebox">
        <button type="button" className="sel__sceneview" onClick={() => onInspect(work)} aria-label={t('Agrandir {title}', { title: work.title })}>
          {inRoom ? <Scene work={work} index={0} /> : <Still work={work} />}
        </button>
        <div className="sel__switcher" role="group" aria-label={t('Affichage')}>
          <button type="button" aria-pressed={inRoom} onClick={() => setInRoom(true)}>{t('En situation')}</button>
          <button type="button" aria-pressed={!inRoom} onClick={() => setInRoom(false)}>{t('L’œuvre')}</button>
        </div>
      </div>
      <div className="sel__essay">
        <p className="sel__kicker">{t('À l’honneur')}</p>
        <h2 id="feature-title">{work.title}</h2>
        <CollectionLink work={work} />
        {work.description && <p className="sel__text">{essayText(work.description)}</p>}
        <strong><Price work={work} /></strong>
        <div className="sel__acts">
          <Link to={`/artworks/${work.slug}`} className="sel__cta">{t('Découvrir l’œuvre')}</Link>
          <Fav work={work} />
        </div>
      </div>
    </section>
  );
};

// Aperçu d'une œuvre (clic sur une carte) : grande image, texte, prix, lien vers la fiche.
export const Inspect = ({ work, onClose }) => {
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
    <div className="sel__modal" onClick={onClose}>
      <div className="sel__panel" role="dialog" aria-modal="true" aria-labelledby="inspect-title" onClick={(e) => e.stopPropagation()}>
        <button ref={closeRef} type="button" className="sel__exit" onClick={onClose} aria-label={t('Fermer')}><Icon name="close" size={20} /></button>
        <img className="sel__big" src={work.image} alt={work.alt} />
        <div className="sel__essay">
          <CollectionLink work={work} />
          <h2 id="inspect-title">{work.title}</h2>
          {work.description && <p className="sel__text">{essayText(work.description)}</p>}
          <strong><Price work={work} /></strong>
          <div className="sel__acts">
            <Link to={`/artworks/${work.slug}`} className="sel__cta">{t('Voir la fiche')}</Link>
            <Fav work={work} />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

const Intro = ({ kicker, title, accent, text }) => (
  <header className="sel__intro">
    <p className="sel__kicker">{kicker}</p>
    <h1>{title} <em>{accent}</em></h1>
    {text && <p>{text}</p>}
  </header>
);

const More = ({ to, label }) => {
  const t = useT();
  return (
    <div className="sel__more">
      {to && <Link to={to} className="sel__cta">{label}</Link>}
      <Link to="/collections" className="sel__line">{t('Explorer toutes les collections')}</Link>
    </div>
  );
};

const Empty = () => {
  const t = useT();
  return <p className="sel__empty">{t('Notre sélection arrive très bientôt.')}</p>;
};

const useInspect = () => {
  const [work, setWork] = useState(null);
  const close = useCallback(() => setWork(null), []);
  return { work, open: setWork, close };
};

// ------------------------------------------------------------------ Nos coups de cœur
export const CoupsDeCoeurPage = () => {
  const t = useT();
  const artworks = useArtworks();
  const ranking = useBestSellers();
  const { honor: first, others } = useMemo(() => coupsDeCoeurSelection(artworks.items), [artworks.items]);
  // Sélection de l'équipe (coups de cœur ou œuvre à l'honneur) ou, à défaut, simplement les plus récentes.
  const editorial = artworks.items.some((a) => (a.isFeatured || a.isHonored) && a.isPublished !== false && a.imagePath);
  const inspect = useInspect();
  const ref = useRef(null);
  useReveal(ref, [others.length, first?.slug]);
  useTitle(t('Nos coups de cœur'));
  const n = (first ? 1 : 0) + others.length;

  return (
    <div className="sel" ref={ref}>
      <Intro kicker={t('Sélection de la galerie')} title={t('Nos')} accent={t('coups de cœur')}
        text={!n ? null : editorial
          ? (n > 1 ? t('{n} œuvres choisies par la galerie, pour la lumière, la matière ou le souvenir qu’elles éveillent.', { n })
            : t('Une œuvre choisie par la galerie, pour la lumière, la matière ou le souvenir qu’elle éveille.'))
          : t('Les dernières œuvres entrées dans la galerie, en attendant notre prochaine sélection.')} />
      {!artworks.loaded && <p className="sel__empty">{t('Chargement des œuvres…')}</p>}
      {artworks.loaded && !n && <Empty />}
      {first && <Feature work={first} onInspect={inspect.open} />}
      {others.length > 0 && (
        <section className="sel__second" aria-labelledby="others-title">
          <h2 id="others-title">{t('Les autres')} <em>{t('coups de cœur')}</em></h2>
          <div className="sel__wall">
            {others.map((w, i) => <Tile key={w.slug} work={w} index={i + 1} onInspect={inspect.open} />)}
          </div>
        </section>
      )}
      <More to={hasSales(ranking) ? '/best-sellers' : null} label={t('Voir les best-sellers')} />
      {inspect.work && <Inspect work={inspect.work} onClose={inspect.close} />}
    </div>
  );
};

// ------------------------------------------------------------------ Best-sellers
export const BestSellersPage = () => {
  const t = useT();
  const artworks = useArtworks();
  const ranking = useBestSellers();
  const { mode, works } = useMemo(() => bestSellerList(artworks.items, ranking), [artworks.items, ranking]);
  const inspect = useInspect();
  const ref = useRef(null);
  useReveal(ref, [works.length, mode]);
  useTitle(t('Best-sellers'));
  const loading = !artworks.loaded || ranking === undefined;

  // Pas (ou plus) de ventes réelles : la page n'a rien à classer, on montre les coups de cœur.
  if (!loading && mode !== 'ventes') return <Navigate to="/coups-de-coeur" replace />;

  const podium = works.slice(0, PODIUM);
  const rest = works.slice(PODIUM);
  return (
    <div className="sel" ref={ref}>
      <Intro kicker={t('Le classement de la galerie')} title={t('Nos')} accent={t('meilleures ventes')}
        text={loading ? null : t('Les œuvres les plus commandées ces {days} derniers jours.', { days: ranking?.periodDays ?? 90 })} />
      {loading && <p className="sel__empty">{t('Chargement des œuvres…')}</p>}
      {!loading && (
        <>
          <section className={`sel__wall sel__podium sel__podium--${podium.length}`} aria-label={t('Les premières places')}>
            {podium.map((w, i) => <Tile key={w.slug} work={w} index={i} rank={i + 1} onInspect={inspect.open} />)}
          </section>
          {rest.length > 0 && (
            <section className="sel__second" aria-labelledby="rest-title">
              <h2 id="rest-title">{t('La suite du')} <em>{t('classement')}</em></h2>
              <div className="sel__wall sel__wall--four">
                {rest.map((w, i) => <Tile key={w.slug} work={w} index={i + PODIUM} rank={i + PODIUM + 1} onInspect={inspect.open} />)}
              </div>
            </section>
          )}
          <More to="/coups-de-coeur" label={t('Voir les coups de cœur')} />
        </>
      )}
      {inspect.work && <Inspect work={inspect.work} onClose={inspect.close} />}
    </div>
  );
};
