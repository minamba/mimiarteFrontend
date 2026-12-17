import { Link } from '../lib/i18n/router';
import { useI18n } from '../lib/i18n/I18nProvider';
import logo from '../assets/logo-header.png';

// Logo Mimiarte (version recadrée et allégée de src/assets/logo.png). Sous-titre sur deux lignes : coupure choisie
// en français, coupure naturelle (largeur limitée) dans les autres langues.
const Logo = ({ withTagline = true, onClick, className = '' }) => {
  const { lang, t } = useI18n();
  return (
    <Link to="/" className={`logo ${className}`} onClick={onClick} aria-label={t('Mimiarte, retour à l’accueil')}>
      <img src={logo} alt="Mimiarte" className="logo__img" width="900" height="156" />
      {withTagline && (
        <span className={`logo__tagline ${lang === 'fr' ? '' : 'logo__tagline--wrap'}`} aria-hidden="true">
          {lang === 'fr' ? <>Galerie d’art<br />contemporain</> : t('Galerie d’art contemporain')}
        </span>
      )}
    </Link>
  );
};

export default Logo;
