import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import TokenRouteGate from './TokenRouteGate';

// Le routeur peut afficher la route à jeton AVANT le déchargement de l'ancien document : la porte ne rend rien (ni appel
// API, ni texte) tant que l'adresse réelle du document n'est pas la page à jeton.

const Page = ({ onMount }) => { onMount(); return <p>Prenomtemoin</p>; };
const renderRoute = (routerPath, onMount) => render(
  <MemoryRouter initialEntries={[routerPath]}>
    <Routes>
      <Route path="/suivi/:jeton" element={<TokenRouteGate><Page onMount={onMount} /></TokenRouteGate>} />
      <Route path="/en/avis/:jeton" element={<TokenRouteGate><Page onMount={onMount} /></TokenRouteGate>} />
      <Route path="/desinscription" element={<TokenRouteGate><Page onMount={onMount} /></TokenRouteGate>} />
    </Routes>
  </MemoryRouter>,
);

afterEach(() => window.history.replaceState(null, '', '/'));

test.each(['/suivi/x', '/en/avis/x', '/desinscription'])('routeur sur %s, document encore sur /artworks/aube : rien rendu, rien appelé', (path) => {
  window.history.replaceState(null, '', '/artworks/aube');
  const onMount = jest.fn();
  renderRoute(path, onMount);
  expect(screen.queryByText('Prenomtemoin')).toBeNull();
  expect(onMount).not.toHaveBeenCalled();
});

test('document réellement sur la page à jeton : la page s’affiche', () => {
  window.history.replaceState(null, '', '/suivi/x');
  const onMount = jest.fn();
  renderRoute('/suivi/x', onMount);
  expect(screen.getByText('Prenomtemoin')).toBeInTheDocument();
  expect(onMount).toHaveBeenCalled();
});

test('préfixe de langue et casse : /EN/Avis/x affiché quand le document y est', () => {
  window.history.replaceState(null, '', '/EN/Avis/x');
  const onMount = jest.fn();
  renderRoute('/en/avis/x', onMount);
  expect(screen.getByText('Prenomtemoin')).toBeInTheDocument();
});
