import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Navigate } from 'react-router-dom';
import { handleAuthCallback } from '../../lib/actions/authActions';
import { isAdmin } from '../../lib/reducers/authReducer';
import logo from '../../assets/logo-header.png';

// Retour du serveur d'identité (/auth/callback?code=…) : échange le code contre les jetons.
const AuthCallbackPage = () => {
  const dispatch = useDispatch();
  const auth = useSelector((s) => s.auth);
  const started = useRef(false);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      dispatch(handleAuthCallback());
    }
  }, [dispatch]);

  if (auth.initialized && auth.accessToken) {
    // Connexion depuis l'icône du header : un admin va directement à l'administration.
    const target = auth.returnTo === '/account' && isAdmin(auth) ? '/admin' : auth.returnTo ?? '/admin';
    return <Navigate to={target} replace />;
  }

  return (
    <div className="login">
      <div className="login__card">
        <img src={logo} alt="Mimiarte" className="login__logo" />
        {auth.error ? (
          <>
            <div className="alert alert--error" role="alert">❌ {auth.error}</div>
            <Link to="/admin/login" className="abtn abtn--primary login__submit">Réessayer</Link>
          </>
        ) : (
          <p className="login__sub">Connexion en cours…</p>
        )}
      </div>
    </div>
  );
};

export default AuthCallbackPage;
