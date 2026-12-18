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

// Texte de la vitrine : la description de la collection, coupée proprement si elle est longue.
const clip = (text, max = 220) => {
  const s = (text ?? '').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 40)).replace(/[,;:.]$/, '')}…`;
};

const FeaturedCollection = () => {
  const t = useT();
  const custom = useSelector((s) => s.media.homeImages.featured);
  const preview = useSelector((s) => s.media.preview['home:featured']);   // aperçu de l'éditeur
  // LA COLLECTION EN VITRINE (bouton « Vitrine » de Admin › Collections, demande de l'utilisateur 2026-12-18) : titre,
  // texte, image et liens viennent d'elle. Aucune vitrine choisie : le contenu par défaut (homeContent).
  const showcase = useSelector((s) => s.collection?.items?.find((c) => c.isShowcase));
  // Image : celle de la BANNIÈRE (Page d'accueil, ou fenêtre « Vitrine » : choix d'une œuvre et recadrage) ;
  // à défaut, la couverture de la collection en vitrine.
  const banner = mediaUrl(custom?.imagePath);
  const cover = !banner && showcase?.coverImagePath ? mediaUrl(showcase.coverImagePath) : null;
  const image = preview?.src ?? banner ?? cover ?? mediaUrl(f.image);
  const framing = preview?.framing ?? (banner ? custom?.framing : cover ? showcase.coverFraming : undefined);
  const title = showcase?.name ?? f.title;
  const text = showcase ? clip(showcase.description) : t(f.text);
  const slug = showcase?.slug ?? f.exhibition;
  // Exposition : celle de la vitrine ; sans vitrine, f.exhibition (null = bouton masqué : l'exposition d'Alluvions
  // n'est pas encore publiée, pas de lien vers une page qui ne la montre pas).
  const exhibition = showcase ? showcase.slug : f.exhibition;
  const alt = preview?.alt || (banner ? custom?.altText : null) || (cover ? showcase.coverAlt || showcase.name : null) || t(f.alt);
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
        <ArtImage image={image} placeholder={showcase ? slug : f.placeholder} alt={alt} framing={framing} />
      </div>
    </div>
    <div className="featured__body">
      <p className="eyebrow eyebrow--line">{showcase ? t('Collection à la une') : t(f.eyebrow)}</p>
      <h2 id="featured-title" className="featured__title">{title}</h2>
      {text && <p className="featured__text">{text}</p>}
      <div className="featured__actions">
        {exhibition && (
          <Link to={`/expositions/${exhibition}`} className="btn btn--gold">
            <Icon name="cube" size={18} /> {t('Entrer dans l’exposition')}
          </Link>
        )}
        <Link to={showcase ? `/collections/${slug}` : f.cta.to} className="btn btn--outline">
          {t(f.cta.label)} <Icon name="arrowRight" size={18} className="btn__arrow" />
        </Link>
      </div>
    </div>
  </section>
  );
};

export default FeaturedCollection;
