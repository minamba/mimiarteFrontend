import { useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from '../../lib/i18n/router';
import Icon from '../Icons';
import { selectionByCollection } from '../showcase/showcaseData';
import useFavorites from '../../lib/hooks/useFavorites';
import useReveal from '../../lib/hooks/useReveal';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { useCardPromotions } from '../../lib/hooks/usePromotions';
import { FromPrice } from '../promotions/PromoPrice';
import { tk } from '../../lib/i18n/keys';
import galleryImage from '../../assets/login-fond.webp';
import salonIvoire from '../../assets/rooms/salon-ivoire.webp';
import salonSauge from '../../assets/rooms/salon-sauge.webp';
import salonTerracotta from '../../assets/rooms/salon-terracotta.webp';
import salonNuit from '../../assets/rooms/salon-nuit.webp';

// Sections de l'accueil ajoutées avec la maquette « Accueil » (19/12/2026) :
// La sélection Mimiarte, L'art chez vous, Entrez dans la galerie, Notre savoir-faire.

export const SELECTION_SIZE = 4;

// « La sélection Mimiarte » : 4 œuvres réparties entre les collections (voir selectionByCollection).
export const useHomeSelection = () => {
  const items = useSelector((s) => s.artwork?.items);
  return useMemo(() => selectionByCollection(items, SELECTION_SIZE), [items]);
};

const FavButton = ({ slug, title, className }) => {
  const t = useT();
  const { isFavorite, toggle } = useFavorites();
  const on = isFavorite(slug);
  return (
    <button type="button" className={`${className} ${on ? 'is-on' : ''}`} onClick={() => toggle(slug)} aria-pressed={on}
      aria-label={`${on ? t('Retirer des favoris') : t('Ajouter aux favoris')} · ${title}`}>
      <Icon name="heart" size={20} />
    </button>
  );
};

// Grille d'œuvres encadrées sur fond clair (titre, « À partir de », cœur) : accueil et « Dans la même collection ».
export const PrintGrid = ({ works, square = false }) => {
  const t = useT();
  const { money } = useFormat();
  const promos = useCardPromotions();   // Admin · Promotions : prix remisé calculé par le serveur
  return (
    <ul className={`hsel__grid ${square ? 'hsel__grid--square' : ''}`}>
      {works.map((w, i) => (
        <li key={w.slug} className="hsel__print" data-reveal style={{ '--n': i }}>
          <Link to={`/artworks/${w.slug}`} className="hsel__link">
            <span className="hsel__mount">
              <img src={w.image} srcSet={w.srcSet || undefined} sizes={w.srcSet ? '(max-width: 1000px) 40vw, 18vw' : undefined}
                alt={w.alt} loading="lazy" decoding="async" />
            </span>
            <strong className="hsel__title">{w.title}</strong>
            {w.fromPrice != null && <FromPrice as="small" from={w.fromPrice} promo={promos.artworks.get(w.id)} format={money} className="hsel__price" />}
          </Link>
          <FavButton slug={w.slug} title={w.title} className="hsel__fav" />
        </li>
      ))}
    </ul>
  );
};

// ------------------------------------------------------------------ La sélection Mimiarte
export const SelectionSection = () => {
  const t = useT();
  const works = useHomeSelection();
  const ref = useRef(null);
  useReveal(ref, [works.length]);
  if (!works.length) return null;

  return (
    <section className="hsec hsel" aria-labelledby="selection-title" ref={ref}>
      <div className="hwrap">
        <h2 id="selection-title" className="htitle">{t('La sélection')} <em>Mimiarte</em></h2>
        <PrintGrid works={works} />
        <Link to="/new" className="hlink">{t('Voir les nouveautés')}</Link>
      </div>
    </section>
  );
};

// ------------------------------------------------------------------ L'art chez vous
export const ROOMS = [
  { key: 'ivoire', label: tk('Mur ivoire'), color: '#ece5d7', src: salonIvoire },
  { key: 'sauge', label: tk('Mur sauge'), color: '#959d86', src: salonSauge },
  { key: 'terracotta', label: tk('Mur terracotta'), color: '#b16c51', src: salonTerracotta },
  { key: 'nuit', label: tk('Mur nuit'), color: '#243348', src: salonNuit },
];

// Œuvre accrochée au départ : la première au format paysage (elle tient mieux au-dessus du canapé), sinon la première.
const firstLandscape = (works) => Math.max(0, works.findIndex((w) => w.ratio >= 1));

export const ArtAtHome = () => {
  const t = useT();
  const works = useHomeSelection();
  const [room, setRoom] = useState(0);
  const [picked, setPicked] = useState(null);
  const ref = useRef(null);
  useReveal(ref, [works.length]);
  if (!works.length) return null;
  const index = picked != null && picked < works.length ? picked : firstLandscape(works);
  const work = works[index];
  const wall = ROOMS[room];

  return (
    <section className="hsec hhome" aria-labelledby="home-title" ref={ref}>
      <div className="hwrap hhome__inner">
        <div className="hhome__text" data-reveal>
          <h2 id="home-title" className="htitle">{t('L’art')} <em>{t('chez vous')}</em></h2>
          <p>{t('Changez la couleur du mur et essayez les œuvres de la sélection au-dessus du canapé.')}</p>
          <div className="hhome__swatches" role="group" aria-label={t('Couleur du mur')}>
            {ROOMS.map((r, i) => (
              <button key={r.key} type="button" className="hhome__swatch" style={{ background: r.color }}
                aria-pressed={i === room} aria-label={t(r.label)} onClick={() => setRoom(i)} />
            ))}
            <span className="hhome__tone">{t(wall.label)}</span>
          </div>
          <div className="hhome__choices" role="group" aria-label={t('Œuvre à essayer')}>
            {works.map((w, i) => (
              <button key={w.slug} type="button" className="hhome__choice" aria-pressed={i === index}
                aria-label={t('Essayer {title}', { title: w.title })} onClick={() => setPicked(i)}>
                <img src={w.image} srcSet={w.srcSet || undefined} sizes={w.srcSet ? '70px' : undefined} alt="" loading="lazy" decoding="async" />
              </button>
            ))}
          </div>
          <Link to={`/artworks/${work.slug}`} className="hlink">{t('Découvrir {title}', { title: work.title })}</Link>
        </div>
        <div className="hhome__scene">
          <img className="hhome__room" src={wall.src} alt="" loading="lazy" decoding="async" width="1920" height="1072" />
          <img className="hhome__hanging" key={work.slug} src={work.image} srcSet={work.srcSet || undefined}
            sizes={work.srcSet ? '(max-width: 1000px) 32vw, 20vw' : undefined} alt={work.alt} decoding="async" />
        </div>
      </div>
    </section>
  );
};

// ------------------------------------------------------------------ Entrez dans la galerie
export const VisitBanner = () => {
  const t = useT();
  const ref = useRef(null);
  useReveal(ref, []);
  return (
    <section className="hvisit" aria-labelledby="visit-title" ref={ref}>
      <img className="hvisit__bg" src={galleryImage} alt="" loading="lazy" decoding="async" />
      <div className="hwriting hvisit__text" data-reveal>
        <p className="eyebrow">{t('Expositions virtuelles')}</p>
        <h2 id="visit-title" className="htitle">{t('Entrez dans')} <em>{t('la galerie')}</em></h2>
        <p>{t('Parcourez les salles en 3D et approchez-vous des œuvres à votre rythme.')}</p>
        <Link to="/expositions" className="btn btn--gold">{t('Choisir une exposition')}</Link>
      </div>
    </section>
  );
};

// ------------------------------------------------------------------ Notre savoir-faire
const CRAFT = [
  { icon: 'paper', title: tk('Papier beaux-arts'), text: tk('Une surface mate pour apprécier les nuances et les détails du dessin.') },
  { icon: 'frame', title: tk('Toile et encadrement'), text: tk('Retrouvez les supports et les finitions disponibles sur la fiche de chaque œuvre.') },
  { icon: 'truck', title: tk('De l’atelier à chez vous'), text: tk('Votre tirage est réalisé à la commande en Europe, puis expédié avec suivi.') },
];

export const CraftSection = () => {
  const t = useT();
  const ref = useRef(null);
  useReveal(ref, []);
  return (
    <section className="hsec hcraft" aria-labelledby="craft-title" ref={ref}>
      <div className="hwrap">
        <h2 id="craft-title" className="htitle">{t('Notre')} <em>{t('savoir-faire')}</em></h2>
        <ul className="hcraft__grid">
          {CRAFT.map((c, i) => (
            <li key={c.title} data-reveal style={{ '--n': i }}>
              <Icon name={c.icon} size={34} className="hcraft__icon" />
              <h3>{t(c.title)}</h3>
              <p>{t(c.text)}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};
