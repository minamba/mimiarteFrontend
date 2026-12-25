import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom';
import { signout } from '../../lib/actions/authActions';
import { fetchCollections } from '../../lib/actions/collectionActions';
import logo from '../../assets/logo-header.png';
import { AdminAccessProvider, useAdminAccess } from './AdminAccess';
import { permissionForPath } from './users/permissions';
import ReviewsMenuBadge from './reviews/ReviewsMenuBadge';
import useTableLabels from '../../lib/hooks/useTableLabels';

// Exporté pour les tests (ex. entrée « Expositions 3D » selon le droit « expositions »).
export const menu = [
  { group: 'Catalogue' },
  { to: '/admin/collections', label: 'Collections', ready: true },
  { to: '/admin/artworks', label: 'Œuvres', ready: true },
  { to: '/admin/themes', label: 'Thèmes', ready: true },
  { group: 'Ventes' },
  { to: '/admin/orders', label: 'Commandes', ready: true },
  { to: '/admin/customers', label: 'Clients', ready: true },
  { to: '/admin/avis', label: 'Avis', ready: true, badge: 'avis' },   // compteur « à modérer »
  { to: '/admin/pricing', label: 'Tarifs', ready: true },
  { to: '/admin/livraison', label: 'Livraison', ready: true },   // tarifs de livraison par pays (droit « tarifs »)
  { to: '/admin/promotions', label: 'Promotions', ready: true },   // promotions et bandeau du site (droit « promotions »)
  { to: '/admin/codes-promo', label: 'Codes promo', ready: true },   // codes saisis au panier (même droit « promotions »)
  { group: 'Site' },
  { to: '/admin/home', label: 'Page d’accueil', ready: true },
  { to: '/admin/expositions', label: 'Expositions 3D', ready: true },
  { to: '/admin/sons', label: 'Son d’ambiance', ready: true },   // sons d'ambiance des expositions (droit « expositions »)
  { to: '/admin/mode', label: 'Mode', ready: true },
  { to: '/admin/frequentation', label: 'Fréquentation', ready: true },
  // Admin · E-mails (comme School IA : « Mails » avec ses signatures, puis « Historique des mails » à côté).
  { group: 'Communication' },
  { to: '/admin/emails/messagerie', label: 'Messagerie', ready: true },   // Ma boîte + Support (School IA, Mails › Messagerie)
  { to: '/admin/emails', label: 'E-mails', ready: true, end: true },
  { to: '/admin/emails/historique', label: 'Historique des e-mails', ready: true },
  { to: '/admin/emails/signatures', label: 'Signature', ready: true },   // super-admin seul (users/permissions.js)
  { to: '/admin/reseaux', label: 'Réseaux', ready: true },   // stats et planning des réseaux sociaux (droit « reseaux »)
  { group: 'Équipe' },
  { to: '/admin/roles', label: 'Rôles', ready: true },
];

// Menu selon les droits (Admin · Utilisateurs et rôles) : une entrée n'apparaît que si la personne a le droit
// de la section ; un groupe sans entrée visible disparaît. Si les droits sont illisibles (Api pas à jour),
// tout le menu reste affiché sauf « Rôles » : le serveur protège de toute façon chaque section.
export const visibleMenu = (items, access, isSuperAdminClaim = false) => {
  const allowed = (m) => {
    if (m.group) return true;
    const permission = permissionForPath(m.to ?? '');
    if (access.error) return permission !== null || isSuperAdminClaim;
    return access.loaded && access.can(permission);
  };
  const kept = items.filter(allowed);
  return kept.filter((m, i) => !m.group || (kept[i + 1] && !kept[i + 1].group));
};

const AdminLayout = () => (
  <AdminAccessProvider>
    <AdminShell />
  </AdminAccessProvider>
);

// Page interdite par les droits : message, et lien vers la première section permise.
const NoAccess = ({ first }) => (
  <section className="apage">
    <div className="empty">
      <p className="empty__title">Section non autorisée</p>
      <p>Votre rôle ne donne pas accès à cette section. Demandez-le au super-admin si vous en avez besoin.</p>
      {first && <Link className="abtn abtn--primary" to={first.to}>Aller à {first.label}</Link>}
    </div>
  </section>
);

const AdminShell = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const access = useAdminAccess();
  const { user, signingOut } = useSelector((s) => s.auth);
  const isSuperAdmin = access.loaded && !access.error ? access.isSuperAdmin : Boolean(user?.roles?.includes('SuperAdmin'));
  const items = visibleMenu(menu, access, Boolean(user?.roles?.includes('SuperAdmin')));
  const first = items.find((m) => !m.group && m.ready);
  // En quittant l'admin (« ← Voir le site »), on relit les collections sans les dépubliées : le site public ne doit pas
  // garder en mémoire la liste de l'admin.
  useEffect(() => () => { dispatch(fetchCollections()); }, [dispatch]);

  // Garde de la page ouverte (la vraie protection est côté serveur).
  const permission = permissionForPath(location.pathname);
  const denied = access.loaded && !access.error && !access.can(permission);
  let content = <Outlet />;
  if (!access.loaded) content = <p className="state">Chargement…</p>;
  else if (denied && location.pathname === '/admin/collections' && first && first.to !== location.pathname) {
    content = <Navigate to={first.to} replace />;   // page d'accueil de l'admin non permise : première section permise
  } else if (denied) content = <NoAccess first={first} />;

  // Téléphone : le menu est un tiroir ouvert par le bouton de la barre du haut, refermé à chaque changement de page.
  const [menuOpen, setMenuOpen] = useState(false);
  const toggleRef = useRef(null);
  const mainRef = useRef(null);
  useTableLabels(mainRef);   // tableaux en fiches sur téléphone
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setMenuOpen(false); toggleRef.current?.focus(); } };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('admin-menu-open');
    return () => { document.removeEventListener('keydown', onKey); document.body.classList.remove('admin-menu-open'); };
  }, [menuOpen]);
  const current = items.find((m) => !m.group && m.to && location.pathname.startsWith(m.to) && (!m.end || location.pathname === m.to));

  return (
    <div className={`admin ${menuOpen ? 'is-menu-open' : ''}`} data-clarity-mask="True">
      <header className="admin__topbar">
        <Link to="/admin" className="admin__topbar-brand" aria-label="Administration Mimiarte">
          <img src={logo} alt="Mimiarte" />
        </Link>
        <span className="admin__topbar-title">{current?.label ?? 'Administration'}</span>
        <button ref={toggleRef} type="button" className="admin__burger" aria-expanded={menuOpen} aria-controls="admin-menu"
          aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'} onClick={() => setMenuOpen((o) => !o)}>
          <span aria-hidden="true" /><span aria-hidden="true" /><span aria-hidden="true" />
        </button>
      </header>
      {menuOpen && <button type="button" className="admin__overlay" aria-label="Fermer le menu" onClick={() => setMenuOpen(false)} />}
      <aside id="admin-menu" className={`admin__sidebar ${menuOpen ? 'is-open' : ''}`}>
        <Link to="/admin" className="admin__brand" aria-label="Administration Mimiarte">
          <img src={logo} alt="Mimiarte" />
          <span>Administration</span>
        </Link>
        <nav className="admin__nav" aria-label="Menu d’administration">
          {items.map((m) =>
            m.group ? (
              <p key={m.group} className="admin__nav-group">{m.group}</p>
            ) : m.ready ? (
              <NavLink key={m.label} to={m.to} end={m.end} className="admin__nav-link">
                {m.label}
                {m.badge === 'avis' && <ReviewsMenuBadge />}
              </NavLink>
            ) : (
              <span key={m.label} className="admin__nav-link is-disabled" title="Bientôt disponible">
                {m.label} <small>bientôt</small>
              </span>
            )
          )}
        </nav>

        <div className="admin__user">
          <p className="admin__user-email" title={user?.email}>{user?.email}</p>
          <p className="admin__user-role">{isSuperAdmin ? 'Super admin' : access.role?.name ?? 'Admin'}</p>
          <button type="button" className="admin__logout" onClick={() => dispatch(signout())} disabled={signingOut}>
            {signingOut ? 'Déconnexion…' : 'Se déconnecter'}
          </button>
        </div>
        <Link to="/" className="admin__back">← Voir le site</Link>
      </aside>

      <div className="admin__main" ref={mainRef}>
        {content}
      </div>
    </div>
  );
};

export default AdminLayout;
