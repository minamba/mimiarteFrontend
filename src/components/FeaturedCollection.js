import { useSelector } from 'react-redux';
import { Link } from '../lib/i18n/router';
import { mediaUrl } from '../lib/images/media';
import ArtImage from './ArtImage';
import { useRef } from 'react';
import useParallax from '../lib/hooks/useParallax';
import useWideImage, { useImageRatio } from '../lib/hooks/useWideImage';
import Icon from './Icons';
import { featuredCollection as f } from '../lib/content/homeContent';
import { useT } from '../lib/i18n/I18nProvider';

const FeaturedCollection = () => {
  const t = useT();
  const custom = useSelector((s) => s.media.homeImages.featured);
  const preview = useSelector((s) => s.media.preview['home:featured']);   // aperçu de l'éditeur
  const image = preview?.src ?? mediaUrl(custom?.imagePath) ?? f.image;
  const framing = preview?.framing ?? custom?.framing;
  const parallaxRef = useParallax();
  const safeRef = useRef(null);
  const wide = useWideImage(safeRef, image);
  const ratio = useImageRatio(image);   // sur téléphone, la zone prend les proportions exactes de la photo

  return (
  <section className="featured featured--parallax" aria-labelledby="featured-title" ref={parallaxRef}>
    <div className="featured__media" style={ratio ? { '--img-ratio': ratio } : undefined}>
      {/* Fond flouté tiré de la même image : comble les bords quand le tableau est affiché en entier */}
      {image && <div className="featured__backdrop" style={{ backgroundImage: `url("${image}")` }} aria-hidden="true" />}
      {/* Zone sûre : s'arrête avant le coin du panneau noir, pour ne jamais cacher une partie du tableau */}
      <div className={`featured__safe ${wide ? 'is-wide' : ''}`} ref={safeRef}>
        <ArtImage image={image} placeholder={f.placeholder} alt={preview?.alt || custom?.altText || t(f.alt)} framing={framing} />
      </div>
    </div>
    <div className="featured__body">
      <p className="eyebrow eyebrow--line">{t(f.eyebrow)}</p>
      <h2 id="featured-title" className="featured__title">{f.title}</h2>
      <p className="featured__text">{t(f.text)}</p>
      <div className="featured__actions">
        <Link to={`/expositions/${f.exhibition}`} className="btn btn--gold">
          <Icon name="cube" size={18} /> {t('Entrer dans l’exposition')}
        </Link>
        <Link to={f.cta.to} className="btn btn--outline">
          {t(f.cta.label)} <Icon name="arrowRight" size={18} className="btn__arrow" />
        </Link>
      </div>
    </div>
  </section>
  );
};

export default FeaturedCollection;
