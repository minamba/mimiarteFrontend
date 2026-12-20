import { useRef } from 'react';
import { useSelector } from 'react-redux';
import { Link } from '../lib/i18n/router';
import { mediaUrl } from '../lib/images/media';
import ArtImage from './ArtImage';
import Icon from './Icons';
import useReveal from '../lib/hooks/useReveal';
import { featuredCollection as f } from '../lib/content/homeContent';
import { useT } from '../lib/i18n/I18nProvider';

// Texte de la vitrine : la description de la collection, coupée proprement si elle est longue.
const clip = (text, max = 220) => {
  const s = (text ?? '').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 40)).replace(/[,;:.]$/, '')}…`;
};

// Accueil · « Collection à la une » : image à gauche, texte à droite sur fond sombre.
// Classes hfeat / hfeat__media : mesurées par l'éditeur d'images de l'admin (ImageEditor) — garder les noms.
const FeaturedCollection = () => {
  const t = useT();
  const custom = useSelector((s) => s.media.homeImages.featured);
  const preview = useSelector((s) => s.media.preview['home:featured']);   // aperçu de l'éditeur
  // Image et collection en vitrine CONNUES (réponses de l'Api reçues, ou en échec) : avant, rien n'est dessiné, pour ne
  // jamais montrer le contenu par défaut une seconde avant le bon (signalement de l'utilisateur, 20/12/2026).
  const known = useSelector((s) => Boolean(preview) || ((s.media.loaded || Boolean(s.media.error))
    && (s.collection?.loaded || Boolean(s.collection?.error))));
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
  const collectionUrl = showcase ? `/collections/${slug}` : f.cta.to;
  const ref = useRef(null);
  useReveal(ref, [title, known]);

  if (!known) {
    return (
      <section className="hfeat" aria-busy="true" ref={ref}>
        <div className="hfeat__media" />
        <div className="hwriting" />
      </section>
    );
  }

  return (
    <section className="hfeat" aria-labelledby="featured-title" ref={ref}>
      <div className="hfeat__media">
        <ArtImage image={image} placeholder={showcase ? slug : f.placeholder} alt={alt} framing={framing} className="hfeat__img" />
      </div>
      <div className="hwriting" data-reveal>
        <p className="eyebrow">{showcase ? t('Collection à la une') : t(f.eyebrow)}</p>
        <h2 id="featured-title" className="htitle hfeat__title"><em>{title}</em></h2>
        {text && <p>{text}</p>}
        <div className="hfeat__actions">
          <Link to={collectionUrl} className="btn btn--gold">{t(f.cta.label)}</Link>
          {exhibition && (
            <Link to={`/expositions/${exhibition}`} className="btn btn--outline hfeat__expo">
              <Icon name="cube" size={18} /> {t('Entrer dans l’exposition')}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
};

export default FeaturedCollection;
