import { useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from '../lib/i18n/router';
import { mediaUrl } from '../lib/images/media';
import { framingVars, DEFAULT_FRAMINGS } from '../lib/images/framing';
import Icon from './Icons';
import { hero, reassurance } from '../lib/content/homeContent';
import { useT } from '../lib/i18n/I18nProvider';
import heroJpg from '../assets/hero5.jpg';
import heroWebp from '../assets/hero5.webp';
import PromoHero from './promotions/PromoHero';
import { usePromotionsHome } from '../lib/hooks/usePromotions';

// Hero plein écran. Image modifiable dans l'admin (Page d'accueil) ; sinon visuel « salon » par défaut.
// Tant que l'on ne sait pas quelle image afficher (réponse de l'Api attendue), AUCUNE image : le visuel par défaut
// n'apparaît plus une seconde avant l'image choisie dans l'admin (signalement de l'utilisateur, 20/12/2026).
// Le visuel par défaut ne sert que si aucune image n'a été choisie, ou si l'Api ne répond pas.
// Visuel promo (Admin · Promotions, « Afficher à la place ») : remplace le héros tant qu'il est affiché et dans ses dates ;
// sans réponse de l'Api des promotions, AUCUNE image (pas d'éclair du héros normal avant le visuel promo).
const Hero = () => {
  const promo = usePromotionsHome();
  if (promo.known && promo.visual) return <PromoHero visual={promo.visual} countdown={promo.countdown} />;
  return <StandardHero promoKnown={promo.known} />;
};

const StandardHero = ({ promoKnown = true }) => {
  const t = useT();
  const custom = useSelector((s) => s.media.homeImages.hero);
  const known = useSelector((s) => s.media.loaded || Boolean(s.media.error));
  const preview = useSelector((s) => s.media.preview['home:hero']);   // aperçu de l'éditeur
  const customSrc = preview?.src ?? mediaUrl(custom?.imagePath);
  const framing = preview?.framing ?? custom?.framing;
  const alt = preview?.alt || custom?.altText || t(hero.alt);
  const showImage = promoKnown && (Boolean(customSrc) || known);
  const [shown, setShown] = useState(null);   // image déjà chargée : apparition en fondu, jamais à moitié dessinée

  return (
  <section className="hero" aria-labelledby="hero-title">
    <div className="framed hero__frame" style={framingVars(framing, DEFAULT_FRAMINGS.hero)}>
      <div className="framed__inner">
        {showImage && (
          <picture key={customSrc ?? 'default'}>
            {!customSrc && <source srcSet={heroWebp} type="image/webp" />}
            <img
              src={customSrc ?? heroJpg}
              alt={alt}
              className={`hero__bg framed__img ${shown === (customSrc ?? 'default') ? 'is-loaded' : ''}`}
              width="1672"
              height="941"
              fetchPriority="high"
              decoding="async"
              onLoad={() => setShown(customSrc ?? 'default')}
              // Image déjà en cache (chargée avant que l'écouteur soit posé) : affichée tout de suite.
              ref={(el) => { const key = customSrc ?? 'default'; if (el?.complete && el.naturalWidth && shown !== key) setShown(key); }}
            />
          </picture>
        )}
      </div>
    </div>
    <div className="hero__shade" />

    <div className="hero__content">
      <p className="eyebrow">{t(hero.eyebrow)}</p>
      <h1 id="hero-title" className="hero__title">
        {hero.title.map((line) => (
          <span key={line} className="hero__line"><span className="hero__ink">{t(line)}</span></span>
        ))}
        <em className="hero__accent">
          <span className="hero__line hero__line--accent"><span className="hero__ink">{t(hero.titleAccent)}</span></span>
          {/* Coup de pinceau doré qui se dessine sous le mot */}
          <svg className="hero__brush" viewBox="0 0 320 40" preserveAspectRatio="none" aria-hidden="true">
            <path className="hero__brush-main" d="M6 26 C 60 14, 130 12, 190 18 S 290 30, 314 16" />
            <path className="hero__brush-hair" d="M14 31 C 80 21, 150 19, 210 24 S 285 33, 306 23" />
          </svg>
        </em>
      </h1>
      <p className="hero__text">{t(hero.text)}</p>
      <Link to={hero.cta.to} className="btn btn--gold">
        {t(hero.cta.label)} <Icon name="arrowRight" size={18} className="btn__arrow" />
      </Link>

      <ul className="hero__reassurance">
        {reassurance.map((r) => (
          <li key={r.label}>
            <Icon name={r.icon} size={20} className="gold" /> {t(r.label)}
          </li>
        ))}
      </ul>
    </div>

    {/* Coup de pinceau doré qui ouvre sur la section suivante */}
    <svg className="hero__wave" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true">
      <path className="hero__wave-fill" d="M0 58 C 240 20, 520 6, 820 30 S 1260 70, 1440 40 L 1440 90 L 0 90 Z" />
      <path className="hero__wave-stroke" d="M0 58 C 240 20, 520 6, 820 30 S 1260 70, 1440 40" />
    </svg>
  </section>
  );
};

export default Hero;
