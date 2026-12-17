import { useSelector } from 'react-redux';
import { Link } from '../lib/i18n/router';
import ArtImage from './ArtImage';
import Icon from './Icons';
import { exhibitionList } from '../lib/content/exhibitions';
import { useT } from '../lib/i18n/I18nProvider';

// Légère inclinaison 3D de la carte qui suit la souris (désactivée sur écran tactile et si animations réduites).
const tilt = (e) => {
  const card = e.currentTarget;
  const r = card.getBoundingClientRect();
  card.style.setProperty('--rx', `${(((e.clientY - r.top) / r.height) - 0.5) * -8}deg`);
  card.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width) - 0.5) * 10}deg`);
};
const untilt = (e) => {
  e.currentTarget.style.setProperty('--rx', '0deg');
  e.currentTarget.style.setProperty('--ry', '0deg');
};

// Section « Nos expositions virtuelles » : chaque collection devient une exposition à visiter.
// limit : nombre de cartes (3 sur l'accueil, toutes sur /expositions).
const ExhibitionsSection = ({ limit = 3, asPage = false }) => {
  const t = useT();
  const apiItems = useSelector((s) => s.collection.items);
  const preview = useSelector((s) => s.media.preview);
  const artworks = useSelector((s) => s.artwork.items);
  const all = exhibitionList(apiItems, preview, artworks);
  const items = limit ? all.slice(0, limit) : all;
  const Title = asPage ? 'h1' : 'h2';

  return (
    <section id="expositions" className={`exhibitions ${asPage ? 'exhibitions--page' : ''}`} aria-labelledby="exhibitions-title">
      <div className="container">
        <header className="exhibitions__head">
          <div>
            <p className="eyebrow eyebrow--line exhibitions__eyebrow">{t('Une autre façon de découvrir l’art')}</p>
            <Title id="exhibitions-title" className="exhibitions__title">
              {t('Nos expositions')} <em>{t('virtuelles')}</em>
            </Title>
            <p className="exhibitions__sub">{t('Chaque collection, un univers. Chaque exposition, une expérience.')}</p>
          </div>
          {!asPage && (
            <Link to="/expositions" className="link-underline">
              {t('Toutes les expositions')} <Icon name="arrowRight" size={18} />
            </Link>
          )}
        </header>

        <ul className={`exhibitions__grid exhibitions__grid--${Math.min(items.length, 3)}`}>
          {items.map((ex, i) => (
            <li key={ex.slug} className="exhibitions__item">
              <Link
                to={`/expositions/${ex.slug}`}
                className={`excard ${i === 0 && !asPage ? 'excard--lead' : ''}`}
                onMouseMove={tilt}
                onMouseLeave={untilt}
              >
                <span className="excard__media">
                  <ArtImage image={ex.image} placeholder={ex.placeholder} framing={ex.framing} className="excard__img" />
                </span>
                <span className="excard__chip"><Icon name="cube" size={15} /> {t('Visite 3D')}</span>
                <span className="excard__body">
                  <span className="excard__name">{ex.name}</span>
                  <span className="excard__tagline">{t(ex.tagline)}</span>
                  <span className="excard__meta">
                    {ex.artworks.length > 1 ? t('{n} œuvres exposées', { n: ex.artworks.length }) : t('{n} œuvre exposée', { n: ex.artworks.length })}
                    <span className="excard__enter">{t('Entrer')} <Icon name="arrowRight" size={15} /></span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default ExhibitionsSection;
