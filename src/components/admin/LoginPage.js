import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';
import { loginRedirect, signout } from '../../lib/actions/authActions';
import { isAdmin } from '../../lib/reducers/authReducer';
import logo from '../../assets/logo-header.png';

// Page d'entrée de l'admin. La saisie du mot de passe se fait sur le serveur d'identité :
// on y redirige automatiquement, sauf s'il y a un message à afficher (erreur, session expirée…).
const LoginPage = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const auth = useSelector((s) => s.auth);
  const from = location.state?.from ?? '/admin';
  const started = useRef(false);

  const notAdmin = Boolean(auth.accessToken) && !auth.user?.roles?.includes('Admin');
  const hasMessage = Boolean(auth.error || auth.notice || notAdmin);

  useEffect(() => {
    if (auth.initialized && !isAdmin(auth) && !hasMessage && !auth.loading && !started.current) {
      started.current = true;
      dispatch(loginRedirect(from));
    }
  }, [auth, hasMessage, from, dispatch]);

  if (isAdmin(auth)) return <Navigate to={from} replace />;

  return (
    <div className="login">
      <div className="login__card">
        <img src={logo} alt="Mimiarte" className="login__logo" />
        <h1 className="login__title">Administration</h1>

        {!hasMessage && <p className="login__sub">Redirection vers la page de connexion…</p>}

        {auth.notice && <div className="alert alert--info" role="status">{auth.notice}</div>}
        {auth.error && <div className="alert alert--error" role="alert">❌ {auth.error}</div>}
        {notAdmin && (
          <div className="alert alert--error" role="alert">
            ❌ Le compte {auth.user?.email} n’a pas accès à l’administration.
          </div>
        )}

        {hasMessage && (
          notAdmin ? (
            <button type="button" className="abtn abtn--primary login__submit" onClick={() => dispatch(signout())}>
              Se connecter avec un autre compte
            </button>
          ) : (
            <button type="button" className="abtn abtn--primary login__submit" onClick={() => dispatch(loginRedirect(from))} disabled={auth.loading}>
              Se connecter
            </button>
          )
        )}
      </div>
    </div>
  );
};

export default LoginPage;
