import { render, act } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import ScrollToTop, { shouldScrollTop, withoutLang } from './ScrollToTop';

test('règle : nouvelle page → en haut ; retour, ancre, langue ou paramètres seuls → position gardée', () => {
  const go = (over) => shouldScrollTop({ previous: '/collections', pathname: '/collections/alluvions', hash: '', navigationType: 'PUSH', ...over });
  expect(go({})).toBe(true);
  expect(go({ navigationType: 'REPLACE' })).toBe(true);
  expect(go({ navigationType: 'POP' })).toBe(false);                              // bouton « Retour »
  expect(go({ hash: '#livraison' })).toBe(false);                                // ancre gérée par la page
  expect(go({ previous: '/collections/alluvions', pathname: '/en/collections/alluvions' })).toBe(false);   // langue seule
  expect(go({ previous: null })).toBe(false);                                     // premier affichage
  expect(withoutLang('/en')).toBe('/');
  expect(withoutLang('/entreprise')).toBe('/entreprise');
});

test('composant : en arrivant sur une collection, la page remonte en haut', () => {
  window.scrollTo = jest.fn();
  let navigate;
  const Grab = () => { navigate = useNavigate(); return null; };
  render(<MemoryRouter initialEntries={['/collections']}><ScrollToTop /><Grab /></MemoryRouter>);
  expect(window.scrollTo).not.toHaveBeenCalled();
  act(() => navigate('/collections/alluvions'));
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  window.scrollTo.mockClear();
  act(() => navigate('/collections/alluvions?tri=prix'));
  expect(window.scrollTo).not.toHaveBeenCalled();
});
