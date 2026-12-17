import { useSelector } from 'react-redux';
import { Navigate, useLocation } from 'react-router-dom';
import { isAdmin } from '../../lib/reducers/authReducer';

// Garde des routes /admin. La vraie sécurité est côté API ([Authorize(Roles = "Admin")]) ;
// ceci évite d'afficher un écran vide à un visiteur non connecté.
const RequireAdmin = ({ children }) => {
  const auth = useSelector((s) => s.auth);
  const location = useLocation();

  // Attend la relecture de la session (sinon un rechargement renverrait vers la connexion).
  if (!auth.initialized) return <p className="state" style={{ padding: '2rem' }}>Chargement…</p>;

  if (!isAdmin(auth)) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }
  return children;
};

export default RequireAdmin;
