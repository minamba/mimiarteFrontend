import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from '../../lib/i18n/router';
import ArtImage from '../ArtImage';
import Icon from '../Icons';
import ArtworkGrid from './ArtworkGrid';
import { fetchArtworks } from '../../lib/actions/artworkActions';
import { fetchCollections } from '../../lib/actions/collectionActions';
import { homeCollections } from '../../lib/content/homeData';
import { getBestSellers } from '../../lib/api/artworkApi';
import useFavorites from '../../lib/hooks/useFavorites';
import { NEW_PERIOD_DAYS, bestSellerList, favoriteArtworks, newArtworks } from './showcaseData';
import { useT } from '../../lib/i18n/I18nProvider';

// Œuvres publiées (store « artwork »), chargées une fois.
const useArtworks = () => {
  const dispatch = useDispatch();
  const state = useSelector((s) => s.artwork);
  useEffect(() => { if (!state.loaded && !state.loading) dispatch(fetchArtworks()); }, [dispatch, state.loaded, state.loading]);
  return state;
};

// title : texte déjà traduit.
const useTitle = (title) => useEffect(() => { document.title = `${title} · Mimiarte`; }, [title]);

// En-tête commun des vitrines.
const ShowcaseHead = ({ eyebrow, title, accent, text, count }) => {
  const t = useT();
  return (
  <header className="showcase__head">
    <p className="eyebrow eyebrow--line">{eyebrow}</p>
    <h1 className="showcase__title">{title} {accent && <em>{accent}</em>}</h1>
    {text && <p className="showcase__text">{text}</p>}
    {count > 0 && <p className="showcase__count">{count > 1 ? t('{n} œuvres', { n: count }) : t('{n} œuvre', { n: count })}</p>}
  </header>
  );
};

const Empty = ({ children }) => {
  const t = useT();
  return (
  <div className="cpage__empty showcase__empty">
    {children}
    <Link to="/collections" className="link-underline">{t('Parcourir les collections')} <Icon name="arrowRight" size={18} /></Link>
  </div>
  );
};

// ------------------------------------------------------------------------------------------- Toutes les collections
export const CollectionsIndexPage = () => {
  const t = useT();
  const dispatch = useDispatch();
  const collections = useSelector((s) => s.collection);
  const artworks = useArtworks();
  useTitle(t('Collections'));
  useEffect(() => { if (!collections.loaded) dispatch(fetchCollections()); }, [dispatch, collections.loaded]);

  // Toutes les collections (la grille de l'accueil n'en garde que 6), avec leur nombre d'œuvres en ligne.
  const list = useMemo(() => homeCollections(collections.items.length ? collections.items : null, {}, Infinity), [collections.items]);
  const counts = useMemo(() => artworks.items.filter((a) => a.imagePath).reduce((m, a) => m.set(a.collectionId, (m.get(a.collectionId) ?? 0) + 1), new Map()), [artworks.items]);

  return (
    <section className="showcase container">
      <ShowcaseHead eyebrow={t('La galerie')} title={t('Toutes nos')} accent={t('collections')}
        text={t('Chaque collection est un univers : parcourez-la œuvre par œuvre ou visitez son exposition virtuelle.')} />
      {!collections.loaded && <p className="cpage__empty">{t('Chargement des collections…')}</p>}
      {collections.loaded && list.length === 0 && <Empty><p>{t('De nouvelles œuvres arrivent très bientôt.')}</p></Empty>}
      <ul className="showcase__collections" aria-label={t('Collections')}>
        {list.map((c) => {
          const n = counts.get(c.id) ?? 0;
          return (
            <li key={c.slug}>
              <Link to={`/collections/${c.slug}`} className="collection-card showcase__collection">
                <ArtImage image={c.image} placeholder={c.placeholder} alt={c.alt} framing={c.framing} className="collection-card__img" />
                <span className="collection-card__shine" aria-hidden="true" />
                <span className="collection-card__body">
                  <span className="collection-card__name">{c.name}</span>
                  <span className="showcase__collection-meta">{n > 1 ? t('{n} œuvres', { n }) : n === 1 ? t('{n} œuvre', { n }) : t('Bientôt')}</span>
                  <span className="collection-card__cta" aria-hidden="true">{t('Découvrir')} <Icon name="arrowRight" size={15} /></span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

// ------------------------------------------------------------------------------------------- Nouveautés
export const NewArtworksPage = () => {
  const t = useT();
  const artworks = useArtworks();
  useTitle(t('Nouveautés'));
  const works = useMemo(() => newArtworks(artworks.items), [artworks.items]);

  return (
    <section className="showcase container">
      <ShowcaseHead eyebrow={t('Fraîchement accrochées')} title={t('Les')} accent={t('nouveautés')}
        text={t('Les dernières œuvres entrées dans la galerie ces {days} derniers jours.', { days: NEW_PERIOD_DAYS })} count={works.length} />
      {!artworks.loaded && <p className="cpage__empty">{t('Chargement des œuvres…')}</p>}
      {artworks.loaded && works.length === 0 && <Empty><p>{t('De nouvelles œuvres arrivent très bientôt.')}</p></Empty>}
      {works.length > 0 && <ArtworkGrid works={works} label={t('Nouveautés')} />}
    </section>
  );
};

// ------------------------------------------------------------------------------------------- Best-sellers
export const BestSellersPage = () => {
  const t = useT();
  const artworks = useArtworks();
  const [ranking, setRanking] = useState(undefined);   // undefined : en cours ; null : indisponible
  useEffect(() => {
    let alive = true;
    getBestSellers().then(({ data }) => alive && setRanking(data)).catch(() => alive && setRanking(null));
    return () => { alive = false; };
  }, []);

  const { mode, works } = useMemo(() => bestSellerList(artworks.items, ranking), [artworks.items, ranking]);
  const ranked = mode === 'ventes';
  useTitle(ranked ? t('Best-sellers') : t('Nos coups de cœur'));
  const loading = !artworks.loaded || ranking === undefined;

  return (
    <section className="showcase container">
      {ranked
        ? <ShowcaseHead eyebrow={t('Les plus aimées')} title={t('Nos')} accent={t('best-sellers')}
            text={t('Les œuvres les plus commandées ces {days} derniers jours.', { days: ranking.periodDays ?? 90 })} count={works.length} />
        : <ShowcaseHead eyebrow={t('Sélection de la galerie')} title={t('Nos')} accent={t('coups de cœur')}
            text={t('Les œuvres que nous aimons particulièrement en ce moment.')} count={works.length} />}
      {loading && <p className="cpage__empty">{t('Chargement des œuvres…')}</p>}
      {!loading && works.length === 0 && <Empty><p>{t('Notre sélection arrive très bientôt.')}</p></Empty>}
      {!loading && works.length > 0 && (
        <ArtworkGrid works={works} label={ranked ? t('Best-sellers') : t('Coups de cœur')} badge={ranked ? (_, i) => (i < 3 ? t('N° {n}', { n: i + 1 }) : null) : undefined} />
      )}
    </section>
  );
};

// ------------------------------------------------------------------------------------------- Favoris
export const FavoritesPage = () => {
  const t = useT();
  const artworks = useArtworks();
  const { favorites } = useFavorites();
  useTitle(t('Mes favoris'));
  const works = useMemo(() => favoriteArtworks(artworks.items, favorites), [artworks.items, favorites]);

  return (
    <section className="showcase container">
      <ShowcaseHead eyebrow={t('Votre sélection')} title={t('Mes')} accent={t('favoris')}
        text={t('Les œuvres que vous avez marquées d’un cœur, gardées sur cet appareil.')} count={works.length} />
      {!artworks.loaded && favorites.length > 0 && <p className="cpage__empty">{t('Chargement de vos favoris…')}</p>}
      {(artworks.loaded || favorites.length === 0) && works.length === 0 && (
        <Empty><p>{t('Vous n’avez pas encore de favori. Touchez le cœur sur une œuvre pour la retrouver ici.')}</p></Empty>
      )}
      {works.length > 0 && <ArtworkGrid works={works} label={t('Mes favoris')} />}
    </section>
  );
};
