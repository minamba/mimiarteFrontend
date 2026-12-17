import { framingVars } from '../lib/images/framing';

// Affiche l'image réelle (avec son cadrage desktop / mobile) si elle existe,
// sinon un visuel de remplacement en CSS.
const ArtImage = ({ image, placeholder, alt = '', className = '', eager = false, framing, defaultFraming }) =>
  image ? (
    <div className={`art framed ${className}`} style={framingVars(framing, defaultFraming)}>
      <div className="framed__inner">
        <img
          src={image}
          alt={alt}
          className="framed__img"
          loading={eager ? 'eager' : 'lazy'}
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
