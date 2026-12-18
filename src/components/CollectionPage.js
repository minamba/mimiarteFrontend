import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { Link } from '../lib/i18n/router';
import ArtImage from './ArtImage';
import { cardSizes } from '../lib/images/media';
import Icon from './Icons';
import ComingSoon from './ComingSoon';
import { fetchCollections } from '../lib/actions/collectionActions';
import { fetchArtworks } from '../lib/actions/artworkActions';
import { exhibitionBySlug } from '../lib/content/exhibitions';
import { useT } from '../lib/i18n/I18nProvider';
import { useFormat } from '../lib/i18n/format';
import { tk } from '../lib/i18n/keys';

// Phrase traduite contenant {name} : le nom est mis en valeur (<em>) à sa place, quel que soit l'ordre des mots de la langue.
const withName = (text, name) => {
  const [before, after = ''] = text.split('{name}');
  return <>{before}<em>{name}</em>{after}</>;
};

// Page d'une collection : présentation, accès à l'exposition virtuelle et grille des œuvres publiées.
const CollectionPage = () => {
  const t = useT();
  const { money } = useFormat();
  const price = (value) => (value == null ? null : money(value));
  const { slug } = useParams();
  const dispatch = useDispatch();
  const collections = useSelector((s) => s.collection);
  const artworks = useSelector((s) => s.artwork);

  useEffect(() => {
    if (!collections.loaded) dispatch(fetchCollections());
    dispatch(fetchArtworks());
  }, [dispatch, collections.loaded]);

  const raw = collections.items.find((c) => c.slug === slug);
  const ex = exhibitionBySlug(collections.items, slug, artworks.items);
  useEffect(() => { document.title = ex ? `${ex.name} · ${t('Collection')} · Mimiarte` : `${t('Collection')} · Mimiarte`; }, [ex, t]);

  if (!ex) {
    return collections.loaded
      ? <ComingSoon title={tk('Collection introuvable')} />
      : <section className="cpage cpage--loading"><p>{t('Chargement de la collection…')}</p></section>;
  }

  const works = ex.hasRealArtworks ? ex.artworks : [];
  const loadingWorks = !artworks.loaded;
  // « À partir de » de la collection : calculé par le serveur (minimum des œuvres publiées) ; absent = rien affiché.
  const from = raw?.fromPrice ?? null;

  return (
    <div className="cpage">
      {/* --- En-tête : couverture, présentation, accès à l'exposition */}
      <section className="cpage__hero" aria-labelledby="collection-title">
        <div className="cpage__cover">
          <ArtImage image={ex.image} placeholder={ex.placeholder} framing={ex.framing} alt={ex.alt} eager className="cpage__cover-img" />
        </div>
        <div className="cpage__shade" aria-hidden="true" />
        <div className="container cpage__intro">
          <nav className="cpage__crumbs" aria-label={t('Fil d’Ariane')}>
            <Link to="/">{t('Accueil')}</Link><span aria-hidden="true">/</span>
            <Link to="/collections">{t('Collections')}</Link><span aria-hidden="true">/</span>
            <span aria-current="page">{ex.name}</span>
          </nav>
          <p className="eyebrow eyebrow--line">{t('Collection')}</p>
          <h1 id="collection-title" className="cpage__title">{ex.name}</h1>
          <p className="cpage__tagline">{t(ex.tagline)}</p>
          {raw?.description && <p className="cpage__text">{raw.description}</p>}
          <p className="cpage__meta">
            {works.length > 0 && <span>{works.length > 1 ? t('{n} œuvres', { n: works.length }) : t('{n} œuvre', { n: works.length })}</span>}
            {from != null && <span>{t('À partir de {price}', { price: price(from) })}</span>}
            <span>{t('Tirages d’art')}</span>
          </p>
          <div className="cpage__actions">
            <Link to={`/expositions/${ex.slug}`} className="btn btn--gold"><Icon name="cube" size={18} /> {t('Entrer dans l’exposition')}</Link>
            {works.length > 0 && <a href="#oeuvres" className="btn btn--outline">{t('Voir les œuvres')} <Icon name="arrowRight" size={18} className="btn__arrow" /></a>}
          </div>
        </div>
      </section>

      {/* --- Les œuvres */}
      <section id="oeuvres" className="cpage__works" aria-labelledby="works-title">
        <div className="container">
          <header className="cpage__works-head">
            <div>
              <p className="eyebrow eyebrow--line cpage__works-eyebrow">{t('La collection')}</p>
              <h2 id="works-title" className="cpage__works-title">{withName(t('Les œuvres {name}'), ex.name)}</h2>
            </div>
            {works.length > 0 && <p className="cpage__works-count">{works.length > 1 ? t('{n} œuvres disponibles', { n: works.length }) : t('{n} œuvre disponible', { n: works.length })}</p>}
          </header>

          {loadingWorks && <p className="cpage__empty">{t('Chargement des œuvres…')}</p>}
          {!loadingWorks && works.length === 0 && (
            <div className="cpage__empty">
              <p>{t('Les œuvres de cette collection arrivent très bientôt.')}</p>
              <Link to={`/expositions/${ex.slug}`} className="link-underline">{t('Découvrir l’exposition en attendant')} <Icon name="arrowRight" size={18} /></Link>
            </div>
          )}

          {works.length > 0 && (
            <ul className="cpage__grid">
              {works.map((w, i) => (
                <li key={w.slug} className="cpage__item" style={{ '--i': i, '--r': w.ratio }}>
                  <Link to={`/artworks/${w.slug}`} className="artcard">
                    <span className="artcard__frame" style={{ aspectRatio: w.ratio }}>
                      <ArtImage image={w.image} placeholder={w.placeholder} framing={w.framing} alt={w.alt} srcSet={w.srcSet} sizes={cardSizes(w.ratio)} className="artcard__img" />
                    </span>
                    <span className="artcard__body">
                      <span className="artcard__title">{w.title}</span>
                      <span className="artcard__tech">{t(w.technique)}</span>
                      {w.fromPrice != null && <span className="artcard__price">{t('À partir de {price}', { price: price(w.fromPrice) })}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* --- Invitation à l'exposition */}
      {works.length > 0 && (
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
    </div>
  );
};

export default CollectionPage;
