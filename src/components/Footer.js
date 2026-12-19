import { Link } from '../lib/i18n/router';
import { useT } from '../lib/i18n/I18nProvider';
import { tk } from '../lib/i18n/keys';
import Logo from './Logo';
import { openCookieSettings } from '../lib/analytics/consent';
import useBestSellers, { hasSales } from '../lib/hooks/useBestSellers';

const COLUMNS = [
  { id: 'galerie', title: tk('La galerie'), links: [['/collections', tk('Collections')], ['/new', tk('Nouveautés')], ['/best-sellers', tk('Best-sellers')], ['/expositions', tk('Expositions virtuelles')]] },
  { id: 'visite', title: tk('Votre visite'), links: [['/account', tk('Mon compte')], ['/wishlist', tk('Favoris')], ['/contact', tk('Nous contacter')], ['/avis', tk('Avis clients')]] },
  { id: 'infos', title: tk('Informations'), links: [['/legal/cgv', tk('Conditions de vente')], ['/legal/confidentialite', tk('Confidentialité')], ['/legal/mentions-legales', tk('Mentions légales')], ['/legal/cookies', tk('Cookies')]] },
];

// Pied de page du site (maquette « Accueil », 19/12/2026) : logo + 3 colonnes de liens, droits et « Retour en haut ».
// « Gérer les cookies » reste obligatoire : c'est par lui que le visiteur peut changer son choix à tout moment.
const Footer = () => {
  const t = useT();
  // Même entrée que le menu : « Best-sellers » avec de vraies ventes, sinon « Coups de cœur » (/coups-de-coeur).
  const sales = hasSales(useBestSellers());
  const columns = sales ? COLUMNS : COLUMNS.map((col) => ({
    ...col, links: col.links.map((l) => (l[0] === '/best-sellers' ? ['/coups-de-coeur', tk('Coups de cœur')] : l)),
  }));
  return (
    <footer className="sfoot">
      <div className="sfoot__grid">
        <Logo withTagline={false} className="sfoot__logo" />
        {columns.map((col) => (
          <nav key={col.id} className="sfoot__col" aria-label={t(col.title)}>
            <p className="sfoot__head">{t(col.title)}</p>
            {col.links.map(([to, label]) => <Link key={to} to={to}>{t(label)}</Link>)}
            {col.id === 'infos' && (
              <button type="button" className="sfoot__cookies" onClick={openCookieSettings}>{t('Gérer les cookies')}</button>
            )}
          </nav>
        ))}
      </div>
      <div className="sfoot__credits">
        <span>© {new Date().getFullYear()} Mimiarte</span>
        <button type="button" className="sfoot__top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>{t('Retour en haut')}</button>
      </div>
    </footer>
  );
};

export default Footer;
