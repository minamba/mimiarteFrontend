import { useEffect, useState } from 'react';
import { Link } from '../../lib/i18n/router';
import { mediaUrl } from '../../lib/images/media';
import { PromoCountdown } from './PromoPrice';
import './promotions.css';

const MOBILE = '(max-width: 640px)';
const isMobile = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(MOBILE).matches;

// Visuel promo à la place du héros (Admin · Promotions) : image ou vidéo (muette, en boucle, lecture auto, image d'affiche),
// version téléphone si elle existe (sinon recadrage centré de la version ordinateur). Dimensions réservées (pas de CLS),
// chargée en priorité. Fichier servi tel qu'envoyé (aucune recompression).
const PromoHero = ({ visual, countdown }) => {
  const [mobile, setMobile] = useState(isMobile);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(MOBILE);
    const on = () => setMobile(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);

  const useMobile = mobile && Boolean(visual.mobileUrl);
  const src = mediaUrl(useMobile ? visual.mobileUrl : visual.desktopUrl);
  const poster = mediaUrl(useMobile ? (visual.mobilePosterUrl || visual.posterUrl) : visual.posterUrl);
  const width = (useMobile ? visual.mobileWidth : visual.width) || 1920;
  const height = (useMobile ? visual.mobileHeight : visual.height) || 1080;

  const media = visual.mediaKind === 'video'
    ? (
      <video key={src} className="promo-hero__media" width={width} height={height} poster={poster || undefined}
        autoPlay muted loop playsInline preload="metadata" aria-label={visual.alt || undefined}>
        <source src={src} type={src?.endsWith('.webm') ? 'video/webm' : 'video/mp4'} />
      </video>
    )
    : (
      <picture>
        {visual.mobileUrl && <source media={MOBILE} srcSet={mediaUrl(visual.mobileUrl)} width={visual.mobileWidth} height={visual.mobileHeight} />}
        <img className="promo-hero__media" src={mediaUrl(visual.desktopUrl)} alt={visual.alt || ''}
          width={visual.width || 1920} height={visual.height || 1080} fetchPriority="high" decoding="async" />
      </picture>
    );

  return (
    <section className="hero promo-hero" aria-label={visual.alt || undefined} data-promo-visual={visual.id}>
      {visual.link ? <Link to={visual.link} className="promo-hero__link">{media}</Link> : media}
      {countdown && <PromoCountdown endsAt={countdown.endsAt} mention={countdown.mention} className="promo-hero__countdown" />}
    </section>
  );
};

export default PromoHero;
