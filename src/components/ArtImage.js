import { framingVars } from '../lib/images/framing';

// Affiche l'image réelle (avec son cadrage desktop / mobile) si elle existe,
// sinon un visuel de remplacement en CSS.
// srcSet / sizes : vignettes des cartes et grilles (facultatif) ; sans elles, seule l'image `image` est chargée.
// priority : image principale de la page (LCP) — chargée tout de suite et en priorité haute (fetchpriority="high").
const ArtImage = ({ image, placeholder, alt = '', className = '', eager = false, priority = false, framing, defaultFraming, srcSet, sizes }) =>
  image ? (
    <div className={`art framed ${className}`} style={framingVars(framing, defaultFraming)}>
      <div className="framed__inner">
        <img
          src={image}
          srcSet={srcSet || undefined}
          sizes={srcSet ? sizes : undefined}
          alt={alt}
          className="framed__img"
          loading={eager || priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : undefined}
          decoding="async"
        />
      </div>
    </div>
  ) : (
    <div
      className={`art art--${placeholder} ${className}`}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
    />
  );

export default ArtImage;
