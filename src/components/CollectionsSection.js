import { useSelector } from 'react-redux';
import { Link } from '../lib/i18n/router';
import ArtImage from './ArtImage';
import Icon from './Icons';
import { homeCollections } from '../lib/content/homeData';
import { useT } from '../lib/i18n/I18nProvider';

const CollectionsSection = () => {
  const t = useT();
  const apiItems = useSelector((s) => s.collection.items);
  const preview = useSelector((s) => s.media.preview);   // aperçu de l'éditeur
  const collections = homeCollections(apiItems, preview);

  return (
  <section className="collections" aria-labelledby="collections-title">
    <div className="container collections__inner">
      <div className="collections__intro">
        <h2 id="collections-title" className="collections__title">
          {t('Nos')} <em>{t('Collections')}</em>
        </h2>
        <span className="collections__rule" aria-hidden="true" />
        <p className="collections__sub">{t('Des univers artistiques variés pour tous les styles d’intérieur.')}</p>
        <Link to="/collections" className="link-underline">
          {t('Voir toutes les collections')} <Icon name="arrowRight" size={18} />
        </Link>
      </div>

      {/* Aucune collection (Api vide ou injoignable) : pas de grille, pas de lien vers une collection disparue. */}
      {collections.length > 0 && (
      <ul className="collections__grid">
        {collections.map((c, i) => (
          <li key={c.slug} className={`collections__item collections__item--${i + 1}`}>
            <Link to={`/collections/${c.slug}`} className="collection-card">
              <ArtImage image={c.image} placeholder={c.placeholder} alt={c.alt} framing={c.framing} className="collection-card__img" />
              <span className="collection-card__shine" aria-hidden="true" />
              <span className="collection-card__body">
                <span className="collection-card__name">{c.name}</span>
                <span className="collection-card__cta" aria-hidden="true">
                  {t('Découvrir')} <Icon name="arrowRight" size={15} />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      )}
    </div>
  </section>
  );
};

export default CollectionsSection;
