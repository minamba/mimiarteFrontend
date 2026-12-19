import { useRef } from 'react';
import { useSelector } from 'react-redux';
import { Link } from '../lib/i18n/router';
import ArtImage from './ArtImage';
import { homeCollections } from '../lib/content/homeData';
import useReveal from '../lib/hooks/useReveal';
import { useT } from '../lib/i18n/I18nProvider';

// Accueil · « Nos collections » : grille 3 × 2 de grandes vignettes (couverture recadrée dans l'admin + nom).
// Classes hcol__* : mesurées par l'éditeur d'images de l'admin (ImageEditor, HomeMediaPage) — garder les noms.
const CollectionsSection = () => {
  const t = useT();
  const apiItems = useSelector((s) => s.collection.items);
  const preview = useSelector((s) => s.media.preview);   // aperçu de l'éditeur
  const collections = homeCollections(apiItems, preview);
  const ref = useRef(null);
  useReveal(ref, [collections.length]);

  return (
    <section className="hsec hsec--paper hcol" aria-labelledby="collections-title" ref={ref}>
      <div className="hwrap">
        <h2 id="collections-title" className="htitle">{t('Nos')} <em>{t('Collections')}</em></h2>
        {/* Aucune collection (Api vide ou injoignable) : pas de grille, pas de lien vers une collection disparue. */}
        {collections.length > 0 && (
          <ul className="hcol__grid">
            {collections.map((c, i) => (
              <li key={c.slug} className={`hcol__item hcol__item--${i + 1}`} data-reveal style={{ '--n': i }}>
                <Link to={`/collections/${c.slug}`} className="hcol__card">
                  <ArtImage image={c.image} placeholder={c.placeholder} alt={c.alt} framing={c.framing} className="hcol__img" />
                  <span className="hcol__name">{c.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link to="/collections" className="hlink">{t('Voir toutes les collections')}</Link>
      </div>
    </section>
  );
};

export default CollectionsSection;
