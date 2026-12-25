import { Suspense } from 'react';
import { useSelector } from 'react-redux';
import lazy from '../lib/lazyWithReload';
import { isAdmin } from '../lib/reducers/authReducer';

// Menu flottant des administrateurs : son code (dossier admin) n'est téléchargé que pour un compte Admin connecté,
// jamais pour les visiteurs (le site public reste léger).
const AdminDock = lazy(() => import('./admin/AdminDock'));

const AdminDockGate = () => {
  const admin = useSelector((s) => isAdmin(s.auth));
  if (!admin) return null;
  return <Suspense fallback={null}><AdminDock /></Suspense>;
};

export default AdminDockGate;
