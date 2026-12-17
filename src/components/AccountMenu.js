import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { Link } from '../lib/i18n/router';
import { useT } from '../lib/i18n/I18nProvider';
import Icon from './Icons';
import { loginRedirect, signout, signupRedirect } from '../lib/actions/authActions';
import { isAdmin, isAuthenticated } from '../lib/reducers/authReducer';
import { displayFirstName } from '../lib/reducers/accountReducer';

// Icône « compte » du header, avec un menu :
// - non connecté : se connecter ou créer un compte ;
// - connecté : prénom et e-mail, espace client, administration (admins) et déconnexion.
const AccountMenu = () => {
  const t = useT();
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const auth = useSelector((s) => s.auth);
  const account = useSelector((s) => s.account);
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const signedIn = isAuthenticated(auth);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const firstName = signedIn ? displayFirstName(account, auth) : null;
  const label = signedIn ? t('Mon compte ({email})', { email: auth.user?.email }) : t('Se connecter ou créer un compte');

  return (
    <div className="account" ref={ref}>
      <button
        type="button"
        className="icon-btn account__toggle"
        aria-label={label}
        title={signedIn ? t('Mon compte') : t('Se connecter')}
        aria-expanded={open}
        aria-controls="account-menu"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="user" />
        {signedIn && <span className="account__dot" aria-hidden="true" />}
      </button>
      <div id="account-menu" className={`account__menu ${open ? 'is-open' : ''}`}>
        {signedIn ? (
          <>
            <div className="account__who">
              {firstName && <p className="account__hello">{t('Bonjour {name}', { name: firstName })}</p>}
              <p className="account__email" title={auth.user?.email}>{auth.user?.email}</p>
            </div>
            {isAdmin(auth) && <Link to="/admin" className="account__link">{t('Administration')}</Link>}
            <Link to="/account" className="account__link">{t('Mon compte')}</Link>
            <Link to="/account/commandes" className="account__link">{t('Mes commandes')}</Link>
            <button type="button" className="account__link account__logout" onClick={() => dispatch(signout())} disabled={auth.signingOut}>
              {auth.signingOut ? t('Déconnexion…') : t('Se déconnecter')}
            </button>
          </>
        ) : (
          <>
            <p className="account__intro">{t('Suivez vos commandes et retrouvez vos œuvres favorites.')}</p>
            <button type="button" className="account__cta" onClick={() => dispatch(loginRedirect('/account'))} disabled={auth.loading}>
              {t('Se connecter')}
            </button>
            <button type="button" className="account__link account__signup" onClick={() => dispatch(signupRedirect('/account'))} disabled={auth.loading}>
              {t('Créer un compte')}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default AccountMenu;
