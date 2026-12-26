import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import { isAdmin } from '../../lib/reducers/authReducer';
import { getMyAccess } from '../../lib/api/userAdminApi';
import { getMailboxCounters } from '../../lib/api/mailboxApi';
import './AdminDock.css';

// Petit menu flottant en bas au centre, repliable (choix gardé dans ce navigateur), pour le super-admin et les administrateurs, sur tout le site et dans l'admin :
// ma boîte mail (avec les non-lus), l'administration, le planning des publications des réseaux.
const REFRESH_MS = 120000;
const COLLAPSED_KEY = 'mimiarte.dock.replie';
const POSITION_KEY = 'mimiarte.dock.position';
const readPosition = () => {
  try {
    const p = JSON.parse(window.localStorage.getItem(POSITION_KEY));
    return Number.isFinite(p?.x) && Number.isFinite(p?.y) ? p : null;
  } catch { return null; }
};
// Garde le menu entièrement visible (fenêtre redimensionnée, menu replié ou déplié).
const clamp = (p, el) => {
  if (!p || !el) return p;
  const w = el.offsetWidth || 0; const h = el.offsetHeight || 0;
  return {
    x: Math.min(Math.max(8, p.x), Math.max(8, window.innerWidth - w - 8)),
    y: Math.min(Math.max(8, p.y), Math.max(8, window.innerHeight - h - 8)),
  };
};
const readCollapsed = () => { try { return window.localStorage.getItem(COLLAPSED_KEY) === '1'; } catch { return false; } };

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
  const [collapsed, setCollapsed] = useState(readCollapsed);
  // Position libre : centré en bas par défaut ; la poignée ⠿ le déplace, un double-clic dessus le recentre.
  const [pos, setPos] = useState(readPosition);
  const navRef = useRef(null);
  const drag = useRef(null);
  const savePos = (p) => {
    try { if (p) window.localStorage.setItem(POSITION_KEY, JSON.stringify(p)); else window.localStorage.removeItem(POSITION_KEY); } catch { /* navigation privée */ }
  };
  const onPointerDown = (e) => {
    const rect = navRef.current?.getBoundingClientRect();
    if (!rect) return;
    e.preventDefault();
    drag.current = { dx: e.clientX - rect.left, dy: e.clientY - rect.top };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    setPos(clamp({ x: e.clientX - drag.current.dx, y: e.clientY - drag.current.dy }, navRef.current));
  };
  const onPointerUp = () => {
    if (!drag.current) return;
    drag.current = null;
    setPos((p) => { savePos(p); return p; });
  };
  const recenter = () => { setPos(null); savePos(null); };
  const keepInside = useCallback(() => setPos((p) => clamp(p, navRef.current)), []);
  useEffect(() => {
    window.addEventListener('resize', keepInside);
    return () => window.removeEventListener('resize', keepInside);
  }, [keepInside]);
  const toggle = () => setCollapsed((c) => {
    try { window.localStorage.setItem(COLLAPSED_KEY, c ? '0' : '1'); } catch { /* navigation privée */ }
    return !c;
  });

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

  useEffect(() => { keepInside(); }, [collapsed, allowed, keepInside]);

  if (!allowed || dockHiddenOn(pathname)) return null;
  return (
    <nav ref={navRef} dir="ltr" className={`admin-dock ${collapsed ? 'is-collapsed' : ''} ${pos ? 'is-moved' : ''}`} aria-label="Raccourcis administration"
      style={pos ? { left: pos.x, top: pos.y } : undefined}>
      <span className="admin-dock__grip" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp} onDoubleClick={recenter} title="Déplacer (double-clic : recentrer)" aria-hidden="true">
        <svg viewBox="0 0 10 16" width="10" height="16" fill="currentColor" focusable="false">
          <circle cx="2.5" cy="3" r="1.4" /><circle cx="7.5" cy="3" r="1.4" /><circle cx="2.5" cy="8" r="1.4" />
          <circle cx="7.5" cy="8" r="1.4" /><circle cx="2.5" cy="13" r="1.4" /><circle cx="7.5" cy="13" r="1.4" />
        </svg>
      </span>
      <button type="button" className="admin-dock__toggle" onClick={toggle} aria-expanded={!collapsed}
        aria-label={collapsed ? 'Afficher les raccourcis' : 'Réduire les raccourcis'} title={collapsed ? 'Afficher les raccourcis' : 'Réduire'}>
        <Glyph>{collapsed ? <path d="m9 6 6 6-6 6" /> : <path d="m15 6-6 6 6 6" />}</Glyph>
        {collapsed && unread > 0 && <span className="admin-dock__dot" aria-hidden="true" />}
      </button>
      {!collapsed && (<>
      <Link to="/" className="admin-dock__btn admin-dock__btn--home" aria-label="Accueil du site" title="Accueil du site">
        <Glyph><path d="M3.5 11 12 4l8.5 7" /><path d="M6 9.5V20h4.5v-5.5h3V20H18V9.5" /></Glyph>
      </Link>
      <Link to="/account" className="admin-dock__btn admin-dock__btn--account" aria-label="Mon compte" title="Mon compte">
        <Glyph><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20c1.1-3.7 4-5.6 7.5-5.6s6.4 1.9 7.5 5.6" /></Glyph>
      </Link>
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
      </>)}
    </nav>
  );
};

export default AdminDock;
