import { forwardRef, useCallback } from 'react';
import {
  Link as RouterLink, NavLink as RouterNavLink, Navigate as RouterNavigate, useNavigate as useRouterNavigate,
} from 'react-router-dom';
import { useLang } from './I18nProvider';
import { localizePath } from './languages';

// Mêmes composants que react-router-dom, mais les adresses internes gardent la langue courante :
// <Link to="/cart"> mène à /de/cart sur le site allemand. Les pages publiques importent d'ici.
const useLocalize = () => {
  const lang = useLang();
  return useCallback((to) => {
    if (typeof to === 'string') return localizePath(to, lang);
    if (to && typeof to === 'object' && typeof to.pathname === 'string') return { ...to, pathname: localizePath(to.pathname, lang) };
    return to;
  }, [lang]);
};

export const Link = forwardRef(({ to, ...rest }, ref) => <RouterLink ref={ref} to={useLocalize()(to)} {...rest} />);
Link.displayName = 'Link';

export const NavLink = forwardRef(({ to, ...rest }, ref) => <RouterNavLink ref={ref} to={useLocalize()(to)} {...rest} />);
NavLink.displayName = 'NavLink';

export const Navigate = ({ to, ...rest }) => <RouterNavigate to={useLocalize()(to)} {...rest} />;

export const useNavigate = () => {
  const navigate = useRouterNavigate();
  const localize = useLocalize();
  return useCallback((to, opts) => (typeof to === 'number' ? navigate(to) : navigate(localize(to), opts)), [navigate, localize]);
};

export { useLocalize };
