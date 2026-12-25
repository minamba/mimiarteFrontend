import { useEffect, useRef } from 'react';
import { useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { Link, Navigate } from '../../lib/i18n/router';
import useSiteMode, { MODE_TEXTS, reopenText } from '../../lib/hooks/useSiteMode';
import { isAdmin } from '../../lib/reducers/authReducer';
import { splitLangPath } from '../../lib/i18n/languages';
import { useT } from '../../lib/i18n/I18nProvider';
import logo from '../../assets/logo-header.png';
import WaitingRoomGate from './WaitingRoomGate';

// Bandeau d'information (vacances, avant-première) ou rappel pour l'équipe quand le site est fermé au public.
// Le bandeau est fixé tout en haut : sa hauteur réelle est publiée dans --sitebanner-h pour décaler la barre de
// navigation (fixe sur l'accueil, collante ailleurs) et la page, afin que rien ne passe dessous.
const useBannerHeight = (ref, visible) => {
  useEffect(() => {
    const root = document.documentElement;
    const el = ref.current;
    if (!visible || !el) { root.style.setProperty('--sitebanner-h', '0px'); return undefined; }
    const publish = () => root.style.setProperty('--sitebanner-h', `${Math.ceil(el.getBoundingClientRect().height)}px`);
    publish();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
    observer?.observe(el);
    window.addEventListener('resize', publish);
    return () => { observer?.disconnect(); window.removeEventListener('resize', publish); root.style.setProperty('--sitebanner-h', '0px'); };
  }, [ref, visible]);
};

export const SiteModeBanner = () => {
  const t = useT();
  const site = useSiteMode();
  const admin = useSelector((s) => isAdmin(s.auth));
  const ref = useRef(null);
  const visible = !site.loading && site.mode !== 'ouvert' && (site.mode !== 'maintenance' || admin);
  useBannerHeight(ref, visible);
  if (!visible) return null;
  const texts = MODE_TEXTS[site.mode] ?? MODE_TEXTS.ouvert;
  if (site.mode === 'maintenance') {
    return admin ? (
      <div ref={ref} className="sitebanner sitebanner--staff" role="status">
        {/* Un seul élément pour le titre et la suite : le bandeau est en flex-wrap, deux éléments séparés passaient à
            la ligne entre eux et la suite commençait par « : » sur téléphone. Le « : » est dans le titre, après une
            espace insécable (signalement d'Adam du 18/12/2026, 390 px). */}
        <span className="sitebanner__text">
          <strong>{t('Site en maintenance :')}</strong> {t('le public voit la page « Bientôt de retour ». Vous le voyez car vous êtes connecté à l’admin.')}
        </span>{' '}
        <Link to="/admin/mode">{t('Changer le mode')}</Link>
      </div>
    ) : null;
  }
  return (
    <div ref={ref} className="sitebanner" role="status">
      <span>{site.message || t(texts.banner)}</span>
      {site.reopenAt && <span className="sitebanner__date"> {reopenText(site.reopenAt)}</span>}
      {admin && <Link className="sitebanner__admin" to="/admin/mode">{t('Changer le mode')}</Link>}
    </div>
  );
};

// Petit tableau qui se peint tout seul : le cadre doré se dessine, puis un pinceau trace horizon, collines et soleil.
// Purement décoratif (aria-hidden) ; figé et complet si l'utilisateur demande moins d'animations.
const PaintingAnimation = () => (
  <svg className="paint" viewBox="0 0 220 150" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="paint-gold" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#f3dca0" /><stop offset="0.5" stopColor="#c9a227" /><stop offset="1" stopColor="#8a6d1f" />
      </linearGradient>
      <linearGradient id="paint-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#3a2a1a" /><stop offset="1" stopColor="#6b4320" />
      </linearGradient>
    </defs>
    <rect className="paint__canvas" x="20" y="14" width="180" height="122" fill="url(#paint-sky)" />
    <rect className="paint__frame" x="12" y="6" width="196" height="138" rx="2" pathLength="1" />
    <rect className="paint__frame paint__frame--inner" x="20" y="14" width="180" height="122" pathLength="1" />
    <circle className="paint__sun" cx="146" cy="52" r="15" pathLength="1" />
    <path className="paint__stroke paint__stroke--far" pathLength="1"
      d="M24 96 C 52 74, 74 70, 98 84 S 146 66, 196 82" />
    <path className="paint__stroke paint__stroke--near" pathLength="1"
      d="M24 116 C 60 98, 92 104, 118 112 S 168 100, 196 108" />
    <path className="paint__stroke paint__stroke--water" pathLength="1" d="M60 126 H 104 M 120 126 H 170" />
    <g className="paint__brush">
      <path d="M0 0 L 26 -26" stroke="#d9c7a3" strokeWidth="3" strokeLinecap="round" />
      <path d="M-3 3 L 3 -3" stroke="url(#paint-gold)" strokeWidth="7" strokeLinecap="round" />
    </g>
  </svg>
);

// Paillettes d'or qui montent doucement dans le fond.
const FLECKS = Array.from({ length: 14 }, (_, i) => i);

// Page affichée au public pendant la maintenance.
export const MaintenancePage = ({ message, reopenAt }) => {
  const t = useT();
  return (
  <main className="maintenance" id="main">
    <div className="maintenance__flecks" aria-hidden="true">
      {FLECKS.map((i) => <span key={i} style={{ '--i': i }} />)}
    </div>
    <div className="maintenance__card">
      <img src={logo} alt="Mimiarte" className="maintenance__logo" />
      <PaintingAnimation />
      <p className="maintenance__kicker">{t('Galerie d’art contemporain')}</p>
      <h1 className="maintenance__title">{t('Bientôt de retour')}<span>.</span></h1>
      <p className="maintenance__text">{message || t('Nous préparons de nouvelles œuvres et quelques améliorations. Revenez très vite.')}</p>
      {reopenAt && <p className="maintenance__date">{reopenText(reopenAt)}</p>}
    </div>
    {/* Accès discret pour l'équipe : pendant la maintenance, seuls les admins peuvent se connecter (refus vérifié par le serveur). */}
    <Link className="maintenance__staff" to="/admin/login">{t('Accès équipe')}</Link>
  </main>
  );
};

// Enveloppe du site public : page de maintenance pour le public, site normal pour l'équipe.
// Pages qui restent accessibles pendant la maintenance (obligation légale : un lien de désinscription marche toujours).
const ALWAYS_OPEN = ['/desinscription'];

const SiteModeGate = ({ children }) => {
  const site = useSiteMode();
  const admin = useSelector((s) => isAdmin(s.auth));
  const authReady = useSelector((s) => Boolean(s.auth?.initialized));
  const { rest: pathname } = splitLangPath(useLocation().pathname);   // adresse sans le préfixe de langue
  // Tant que le mode n'est pas connu (premier chargement, une fraction de seconde), rien n'est affiché :
  // aucune page ne « clignote » avant d'être remplacée par la maintenance. Si l'API ne répond pas, le site s'ouvre.
  if (site.loading && !admin) return <div className="sitegate-wait" aria-busy="true" />;
  // En maintenance, on attend aussi d'avoir relu la session : sinon un admin qui ouvre un nouvel onglet (« Voir ↗ »)
  // était pris pour un visiteur et renvoyé vers « Bientôt de retour » avant même d'être reconnu.
  if (site.mode === 'maintenance' && !admin && !authReady) return <div className="sitegate-wait" aria-busy="true" />;
  if (site.mode === 'maintenance' && !admin && !ALWAYS_OPEN.includes(pathname)) {
    // Adresse tapée à la main (panier, compte, œuvre…) : renvoi forcé à l'accueil, qui affiche la maintenance.
    if (pathname !== '/') return <Navigate to="/" replace />;
    return <MaintenancePage message={site.message} reopenAt={site.reopenAt} />;
  }
  // Salle d'attente (forte affluence) : jamais pour l'équipe ni pour la page de désinscription.
  return (
    <WaitingRoomGate enabled={Boolean(site.waitingRoom)} exempt={admin || ALWAYS_OPEN.includes(pathname)}>
      {children}
    </WaitingRoomGate>
  );
};

export default SiteModeGate;
