import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Link, NavLink } from '../lib/i18n/router';
import { splitLangPath } from '../lib/i18n/languages';
import { LanguageChips, LanguageMenu } from '../lib/i18n/LanguageMenu';
import Logo from './Logo';
import Icon from './Icons';
import AccountMenu from './AccountMenu';
import { useSelector } from 'react-redux';
import { navCollections } from '../lib/content/homeData';
import { cartCount as countCart } from '../lib/reducers/cartReducer';
import { useT } from '../lib/i18n/I18nProvider';
import { tk } from '../lib/i18n/keys';
import { useOverlayNavRequested } from '../lib/hooks/useOverlayNav';
import useBestSellers, { hasSales } from '../lib/hooks/useBestSellers';
import PromoBanner from './promotions/PromoBanner';

const links = [
  { to: '/expositions', label: tk('Expositions') },
  { to: '/new', label: tk('Nouveautés') },
];

const Navbar = () => {
  const t = useT();
  const { pathname } = useLocation();
  const isHome = splitLangPath(pathname).rest === '/';
  const overlayRequested = useOverlayNavRequested();
  // Entrée qui suit les données : « Best-sellers » quand il y a de vraies ventes, sinon « Coups de cœur ».
  const sales = hasSales(useBestSellers());
  const navLinks = [...links, sales ? { to: '/best-sellers', label: tk('Best-sellers') } : { to: '/coups-de-coeur', label: tk('Coups de cœur') }];
  const [menuOpen, setMenuOpen] = useState(false);
  const [collectionsOpen, setCollectionsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const dropdownRef = useRef(null);
  const apiCollections = useSelector((s) => s.collection.items);
  const cartCount = useSelector((s) => countCart(s.cart));
  const collections = navCollections(apiCollections);

  // Header transparent au-dessus du hero, puis fond noir au défilement.
  // Deux seuils distincts (réduit après 60 px, ré-agrandi sous 8 px) : quand le header rétrécit de 18 px,
  // la page remonte d'autant ; avec un seuil unique, la position repassait sous le seuil, le header se
  // ré-agrandissait, et ainsi de suite (barre « bloquée » qui fait trembler la page).
  useEffect(() => {
    const onScroll = () => setScrolled((was) => (was ? window.scrollY > 8 : window.scrollY > 60));
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Ferme les menus au changement de page.
  useEffect(() => {
    setMenuOpen(false);
    setCollectionsOpen(false);
  }, [pathname]);

  // Ferme le menu Collections au clic extérieur ou avec Échap.
  useEffect(() => {
    if (!collectionsOpen) return undefined;
    const onClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setCollectionsOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setCollectionsOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [collectionsOpen]);

  // Transparent sur l'accueil et sur toute page qui le demande (grand visuel en haut, ex. page d'une collection).
  const overlay = isHome || overlayRequested;
  const solid = !overlay || scrolled || menuOpen;

  return (
    <header className={`navbar ${solid ? 'navbar--solid' : ''} ${overlay ? 'navbar--overlay' : ''} ${scrolled ? 'navbar--scrolled' : ''}`}>
      <span className="navbar__shine" aria-hidden="true" />
      <div className="navbar__inner">
        <Logo />

        <nav
          id="main-nav"
          className={`navbar__nav ${menuOpen ? 'is-open' : ''}`}
          aria-label={t('Navigation principale')}
        >
          <div className="dropdown" ref={dropdownRef}>
            <button
              type="button"
              className="navbar__link dropdown__toggle"
              aria-expanded={collectionsOpen}
              aria-controls="collections-menu"
              onClick={() => setCollectionsOpen((o) => !o)}
            >
              {t('Collections')} <Icon name="chevronDown" size={14} />
            </button>
            <ul id="collections-menu" className={`dropdown__menu ${collectionsOpen ? 'is-open' : ''}`}>
              {collections.map((c) => (
                <li key={c.slug}>
                  <Link to={`/collections/${c.slug}`}>{c.name}</Link>
                </li>
              ))}
              <li className="dropdown__all">
                <Link to="/collections">{t('Toutes les collections')}</Link>
              </li>
            </ul>
          </div>
          {navLinks.map((l) => (
            <NavLink key={l.to} to={l.to} className="navbar__link">
              {t(l.label)}
            </NavLink>
          ))}
          {/* Langues : dans le menu mobile (le menu déroulant est masqué sur petit écran) */}
          <div className="navbar__langs"><LanguageChips /></div>
        </nav>

        <div className="navbar__actions">
          <Link to="/search" className="icon-btn hide-sm" aria-label={t('Rechercher')}>
            <Icon name="search" />
          </Link>
          <Link to="/wishlist" className="icon-btn hide-sm" aria-label={t('Favoris')}>
            <Icon name="heart" />
          </Link>
          <AccountMenu />
          <Link to="/cart" className="icon-btn icon-btn--cart" aria-label={t('Panier, {count} article(s)', { count: cartCount })}>
            <Icon name="cart" />
            <span className="cart-badge">{cartCount}</span>
          </Link>
          <span className="navbar__sep hide-sm" aria-hidden="true" />
          <LanguageMenu className="hide-sm" />
          <button
            type="button"
            className="icon-btn navbar__toggle"
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            aria-label={menuOpen ? t('Fermer le menu') : t('Ouvrir le menu')}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <Icon name={menuOpen ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
      {/* Bandeau des promotions : dans la barre (fixe sur l'accueil, collante ailleurs), il la suit au défilement et
          ne passe jamais dessous ; le menu du téléphone s'ouvre par-dessus. */}
      <PromoBanner />
    </header>
  );
};

export default Navbar;
