import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getMyAccess } from '../../lib/api/userAdminApi';
import { getErrorMessage } from '../../lib/api/errors';

// Droits de la personne connectée dans l'admin (GET /api/admin/access/me), partagés par toutes les pages.
// Sert à masquer les entrées de menu et les boutons non autorisés ; la vraie protection est côté serveur.
const NONE = { loaded: false, loading: false, error: null, isSuperAdmin: false, role: null, permissions: [], userId: null };

export const buildAccess = (state, reload = () => {}) => {
  const permissions = state.permissions ?? [];
  const can = (permission) => {
    if (permission === null) return Boolean(state.isSuperAdmin);   // réservé au super-admin
    if (permission === undefined) return true;                    // aucune exigence
    return Boolean(state.isSuperAdmin) || permissions.includes(permission);
  };
  return { ...state, permissions, can, reload };
};

const AdminAccessContext = createContext(buildAccess(NONE));

export const AdminAccessProvider = ({ children, initial }) => {
  const [state, setState] = useState(initial ? { ...NONE, ...initial, loaded: true } : { ...NONE, loading: true });

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    return getMyAccess()
      .then(({ data }) => setState({ ...NONE, ...data, loaded: true }))
      .catch((e) => setState({ ...NONE, loaded: true, error: getErrorMessage(e) }));
  }, []);

  useEffect(() => {
    if (!initial) load();
  }, [initial, load]);

  const value = useMemo(() => buildAccess(state, load), [state, load]);
  return <AdminAccessContext.Provider value={value}>{children}</AdminAccessContext.Provider>;
};

export const useAdminAccess = () => useContext(AdminAccessContext);
