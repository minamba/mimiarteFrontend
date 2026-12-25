import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import { isAdmin } from '../../lib/reducers/authReducer';
import { getMyAccess } from '../../lib/api/userAdminApi';
import { getMailboxCounters } from '../../lib/api/mailboxApi';
import './AdminDock.css';

// Petit menu flottant en bas à droite, pour le super-admin et les administrateurs, sur tout le site et dans l'admin :
// ma boîte mail (avec les non-lus), l'administration, le planning des publications des réseaux.
const REFRESH_MS = 120000;

// Pages sans le menu : expositions plein écran, aperçu, connexion.
export const dockHiddenOn = (pathname) =>
  /^\/(auth|apercu-exposition)(\/|$)/.test(pathname) || /^(\/[a-z]{2})?\/expositions\/[^/]+/.test(pathname);

export const canSeeDock = (access) => Boolean(access?.isSuperAdmin || access?.role?.systemKey === 'administrateur');

const Glyph = ({ children }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
    strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>
);

const AdminDock = () => {
  const auth = useSelector((s) => s.auth);
  const admin = isAdmin(auth);
  const { pathname } = useLocation();
  const [allowed, setAllowed] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (!admin) { setAllowed(false); return undefined; }
    let alive = true;
    getMyAccess().then(({ data }) => { if (alive) setAllowed(canSeeDock(data)); }).catch(() => { if (alive) setAllowed(false); });
    return () => { alive = false; };
  }, [admin]);

  useEffect(() => {
    if (!allowed) return undefined;
    let alive = true;
    const load = () => getMailboxCounters('moi')
      .then(({ data }) => { if (alive) setUnread(Number(data?.unread) || 0); })
      .catch(() => {});
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => { alive = false; clearInterval(id); };
  }, [allowed, pathname]);

  if (!allowed || dockHiddenOn(pathname)) return null;
  return (
    <nav className="admin-dock" aria-label="Raccourcis administration">
      <Link to="/admin/emails/messagerie" className="admin-dock__btn admin-dock__btn--mail"
        aria-label={unread ? `Ma boîte mail, ${unread} non lu${unread > 1 ? 's' : ''}` : 'Ma boîte mail'} title="Ma boîte mail">
        <Glyph><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" /></Glyph>
        {unread > 0 && <span className="admin-dock__badge" aria-hidden="true">{unread > 99 ? '99+' : unread}</span>}
      </Link>
      <Link to="/admin" className="admin-dock__btn admin-dock__btn--admin" aria-label="Administration" title="Administration">
        <Glyph><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.3 7.5 9.5 4.3-1.2 7.5-4.9 7.5-9.5V6Z" /><rect x="9" y="11" width="6" height="5" rx="1" /><path d="M10.2 11V9.6a1.8 1.8 0 0 1 3.6 0V11" /></Glyph>
      </Link>
      <Link to="/admin/reseaux?tab=planning" className="admin-dock__btn admin-dock__btn--planning"
        aria-label="Planning des publications" title="Planning des publications">
        <Glyph><rect x="3.5" y="5" width="17" height="15.5" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /><path d="M8 14h2M12 14h2M16 14h.5M8 17.5h2M12 17.5h2" /></Glyph>
      </Link>
    </nav>
  );
};

export default AdminDock;
