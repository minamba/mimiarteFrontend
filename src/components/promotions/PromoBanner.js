import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Link } from '../../lib/i18n/router';
import { splitLangPath } from '../../lib/i18n/languages';
import { useT } from '../../lib/i18n/I18nProvider';
import { remaining, usePromoBanner } from '../../lib/hooks/usePromotions';
import Icon from '../Icons';
import './promotions.css';

// Bandeau des promotions, sous la barre de navigation (Admin · Promotions, case « Afficher dans le bandeau »).
// Plusieurs promotions actives : elles défilent en fondu (une toutes les 5 s), en pause au survol, au focus clavier,
// avec le bouton pause, et sans défilement automatique si le visiteur a demandé moins d'animations.
// Toutes les promotions sont empilées dans la même case : la hauteur du bandeau est celle du texte le plus long, elle
// ne change donc pas d'une promotion à l'autre (aucun saut de la page pendant le défilement).
export const ROTATION_MS = 5000;

// Adresse construite par le site (bonne langue, vrais chemins des routes : /collections/…, /artworks/…) à partir des
// slugs renvoyés par le serveur ; à défaut, le lien du serveur s'il mène à une collection ou à une œuvre.
export const bannerPath = (item) => {
  if (item?.collectionSlug) return `/collections/${encodeURIComponent(item.collectionSlug)}`;
  if (item?.artworkSlug) return `/artworks/${encodeURIComponent(item.artworkSlug)}`;
  if (typeof item?.link !== 'string' || !item.link.startsWith('/')) return null;
  const m = splitLangPath(item.link).rest.match(/^\/(collections|artworks|oeuvres)\/([^/?#]+)\/?$/);
  if (!m) return null;
  return `/${m[1] === 'collections' ? 'collections' : 'artworks'}/${m[2]}`;
};

// Pages sans bandeau : admin, aperçu et exposition virtuelle plein écran (elles n'ont pas la navigation du site,
// la garde est là par sécurité).
export const bannerHiddenOn = (pathname) => {
  if (/^\/(admin|auth|apercu-exposition)(\/|$)/.test(pathname ?? '')) return true;
  return /^\/expositions\/[^/]+/.test(splitLangPath(pathname).rest);
};

const REDUCED = '(prefers-reduced-motion: reduce)';
const useReducedMotion = () => {
  const [reduced, setReduced] = useState(() => typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia(REDUCED).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(REDUCED);
    const on = () => setReduced(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  return reduced;
};

// Temps restant (vraie date de fin, mis à jour chaque minute) ; rien une fois la date passée.
const Countdown = ({ endsAt }) => {
  const t = useT();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  const left = remaining(endsAt, now);
  if (!left) return null;
  return (
    <span className="promobar__countdown" role="timer" aria-live="off">
      {left.days > 0
        ? t('Fin de l’offre dans {days} j {hours} h', { days: left.days, hours: left.hours })
        : t('Fin de l’offre dans {hours} h {minutes} min', { hours: left.hours, minutes: left.minutes })}
    </span>
  );
};

// Code promo du bandeau : le code en évidence et un bouton « Copier » (hors du lien : jamais un bouton dans un lien).
const CopyCode = ({ code, active }) => {
  const t = useT();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return undefined;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);
  const copy = () => {
    const done = () => setCopied(true);
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(done, () => {});
  };
  return (
    <button type="button" className="promobar__code" onClick={copy} tabIndex={active ? undefined : -1}
      aria-label={t('Copier le code {code}', { code })}>
      <span className="promobar__code-value">{code}</span>
      <span className="promobar__code-action" aria-live="polite">{copied ? t('Copié') : t('Copier')}</span>
    </button>
  );
};

const BannerItem = ({ item, active }) => {
  const t = useT();
  const path = bannerPath(item);
  const body = (
    <>
      <span className="promobar__mark" aria-hidden="true" />
      <span className="promobar__text">{item.text}</span>
      {item.endsAt && <Countdown endsAt={item.endsAt} />}
      {path && !item.code && <span className="promobar__cta">{t('Voir l’offre')} <Icon name="arrowRight" size={13} /></span>}
    </>
  );
  return (
    <div className={`promobar__item ${active ? 'is-active' : ''}`} aria-hidden={!active} data-promo={item.id}>
      {path
        ? <Link to={path} className="promobar__link" tabIndex={active ? undefined : -1}>{body}</Link>
        : <span className="promobar__link">{body}</span>}
      {item.code && <CopyCode code={item.code} active={active} />}
    </div>
  );
};

const PromoBanner = () => {
  const t = useT();
  const { pathname } = useLocation();
  const items = usePromoBanner();
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [stopped, setStopped] = useState(false);
  const count = items.length;
  const current = count ? index % count : 0;
  const auto = count > 1 && !reduced && !stopped;
  const paused = !auto || hovered || focused;

  useEffect(() => {
    if (paused) return undefined;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), ROTATION_MS);
    return () => clearInterval(id);
  }, [paused, count]);

  if (!count || bannerHiddenOn(pathname)) return null;
  const go = (step) => setIndex((i) => (i + step + count) % count);

  return (
    <div className={`promobar ${reduced ? 'promobar--still' : ''}`} role="region" aria-roledescription={t('carrousel')}
      aria-label={t('Offres en cours')}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}>
      <div className="promobar__inner">
        {count > 1 && (
          <button type="button" className="promobar__btn promobar__btn--prev" onClick={() => go(-1)} aria-label={t('Offre précédente')}>
            <Icon name="chevronLeft" size={14} />
          </button>
        )}
        {/* Annonce polie de la promotion affichée quand le défilement est arrêté (survol, focus, pause, mouvement réduit) ;
            pendant le défilement automatique, aucune annonce toutes les 5 s (recommandation WAI-ARIA des carrousels). */}
        <div className="promobar__track" aria-live={paused ? 'polite' : 'off'} aria-atomic="true">
          {items.map((item, i) => <BannerItem key={item.id ?? i} item={item} active={i === current} />)}
        </div>
        {count > 1 && (
          <span className="promobar__controls">
            <button type="button" className="promobar__btn promobar__btn--next" onClick={() => go(1)} aria-label={t('Offre suivante')}>
              <Icon name="chevronRight" size={14} />
            </button>
            {!reduced && (
              <button type="button" className="promobar__btn promobar__btn--pause" onClick={() => setStopped((s) => !s)}
                aria-pressed={stopped} aria-label={stopped ? t('Reprendre le défilement des offres') : t('Mettre en pause le défilement des offres')}>
                {stopped ? <Icon name="play" size={12} /> : <span className="promobar__pause" aria-hidden="true" />}
              </button>
            )}
          </span>
        )}
      </div>
    </div>
  );
};

export default PromoBanner;
