import { Link } from '../lib/i18n/router';
import { useT } from '../lib/i18n/I18nProvider';
import Logo from './Logo';
import { openCookieSettings } from '../lib/analytics/consent';

const Footer = () => {
  const t = useT();
  return (
    <footer className="footer">
      <div className="footer__inner container">
        <div>
          <Logo withTagline={false} className="footer__logo" />
          <p className="footer__tagline">The Art of Living</p>
        </div>
        <nav className="footer__links" aria-label={t('Informations légales')}>
          <Link to="/contact">{t('Contact')}</Link>
          <Link to="/avis">{t('Avis clients')}</Link>
          <Link to="/legal/mentions-legales">{t('Mentions légales')}</Link>
          <Link to="/legal/cgv">{t('CGV')}</Link>
          <Link to="/legal/confidentialite">{t('Confidentialité')}</Link>
          <Link to="/legal/cookies">{t('Cookies')}</Link>
        </nav>
      </div>
      {/* Ligne du bas : droits à gauche, réglage des cookies à droite (le menu du haut tient ainsi sur une ligne). */}
      <div className="footer__copy container">
        <div className="footer__bottom">
          <span>© {new Date().getFullYear()} Mimiarte</span>
          <button type="button" className="footer__cookies" onClick={openCookieSettings}>{t('Gérer les cookies')}</button>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
