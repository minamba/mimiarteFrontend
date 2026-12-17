import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Outlet, useLocation } from 'react-router-dom';
import { Link, NavLink, useNavigate } from '../../lib/i18n/router';
import { loginRedirect, refreshSession } from '../../lib/actions/authActions';
import { fetchAccount } from '../../lib/actions/accountActions';
import { isAdmin, isAuthenticated } from '../../lib/reducers/authReducer';
import { displayFirstName } from '../../lib/reducers/accountReducer';
import { accountUrls } from '../../lib/auth/oidc';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';
import { longDate } from './format';

const TABS = [
  { to: '/account', label: tk('Mes informations'), end: true },
  { to: '/account/adresses', label: tk('Mes adresses') },
  { to: '/account/commandes', label: tk('Mes commandes') },
  { to: '/account/preferences', label: tk('Préférences e-mail') },
  { to: '/account/securite', label: tk('Sécurité') },
];

// Espace client : réservé au client connecté (sinon, envoi vers la connexion puis retour ici).
const AccountLayout = () => {
  const { t, lang } = useI18n();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useSelector((s) => s.auth);
  const account = useSelector((s) => s.account);
  const started = useRef(false);
  const signedIn = isAuthenticated(auth);

  useEffect(() => { document.title = `${t('Mon compte')} · Mimiarte`; }, [t]);

  // Non connecté : formulaire de connexion du serveur d'identité.
  useEffect(() => {
    if (auth.initialized && !signedIn && !auth.error && !started.current) {
      started.current = true;
      dispatch(loginRedirect(location.pathname));
    }
  }, [auth.initialized, auth.error, signedIn, dispatch, location.pathname]);

  // Fiche du client (créée au premier passage).
  useEffect(() => {
    if (signedIn && !account.loaded && !account.loading && !account.error) dispatch(fetchAccount());
  }, [signedIn, account.loaded, account.loading, account.error, dispatch]);

  // Retour du lien « confirmer mon adresse » : nouveau jeton pour afficher l'adresse comme confirmée.
  useEffect(() => {
    if (!signedIn || !new URLSearchParams(location.search).has('confirmed')) return;
    dispatch(refreshSession());
    navigate(location.pathname, { replace: true });
  }, [signedIn, location.search, location.pathname, dispatch, navigate]);

  if (!auth.initialized || !signedIn) {
    return (
      <section className="acct acct--center container">
        {auth.error
          ? <p className="alert alert--error" role="alert">{auth.error}</p>
          : <p className="acct__state">{t('Redirection vers la connexion…')}</p>}
      </section>
    );
  }

  const profile = account.profile;
  const firstName = displayFirstName(account, auth);
  const email = profile?.email ?? auth.user?.email;
  const confirmed = profile ? profile.emailConfirmed : auth.user?.emailVerified;

  return (
    <div className="acct container" data-clarity-mask="True">
      <header className="acct__head">
        <div>
          <p className="eyebrow eyebrow--line acct__eyebrow">{t('Mon compte')}</p>
          <h1 className="acct__title">{t('Bonjour')}{firstName ? <> <em>{firstName}</em></> : ''}.</h1>
          <p className="acct__meta">
            <span>{email}</span>
            {profile?.createdAt && <span>{t('Client depuis le {date}', { date: longDate(profile.createdAt, lang) })}</span>}
          </p>
        </div>
        {isAdmin(auth) && <Link to="/admin" className="abtn abtn--ghost">{t('Administration')}</Link>}
      </header>

      {profile && !confirmed && (
        <div className="acct__notice" role="status">
          <p>
            <strong>{t('Confirmez votre adresse e-mail.')}</strong> {t('Nous vous avons envoyé un lien à {email}.', { email })}
            {' '}{t('Il nous permet de vous joindre au sujet de vos commandes.')}
          </p>
          <a href={accountUrls.resendConfirmation(email)} className="abtn abtn--ghost abtn--sm">{t('Renvoyer le lien')}</a>
        </div>
      )}

      <div className="acct__body">
        <nav className="acct__tabs" aria-label={t('Mon compte')}>
          {TABS.map((tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.end} className={({ isActive }) => `acct__tab ${isActive ? 'is-active' : ''}`}>
              {t(tab.label)}
            </NavLink>
          ))}
        </nav>

        <section className="acct__panel">
          {account.error && !profile && (
            <div className="alert alert--error" role="alert">
              {account.error}{' '}
              <button type="button" className="acct__retry" onClick={() => dispatch(fetchAccount())}>{t('Réessayer')}</button>
            </div>
          )}
          {!profile && !account.error && <p className="acct__state">{t('Chargement de votre compte…')}</p>}
          {profile && <Outlet />}
        </section>
      </div>
    </div>
  );
};

export default AccountLayout;
