import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import rootReducer from '../../lib/reducers/rootReducer';
import { BaseApp } from './index';

// Les VRAIES routes du site : /suivi/:jeton, /avis/:jeton, /desinscription et /commande/paiement-test sont derrière la
// porte (TokenRouteGate) : rien n'est rendu tant que l'adresse réelle du document n'est pas la page à jeton.
jest.mock('../../components/site/SiteModeGate', () => ({
  __esModule: true,
  default: ({ children }) => children,
  SiteModeBanner: () => null,
}));
jest.mock('../../components', () => {
  const Empty = () => null;
  return {
    Navbar: Empty, Hero: Empty, CollectionsSection: Empty, FeaturedCollection: Empty, ExhibitionsSection: Empty,
    Footer: Empty, ComingSoon: () => <p>introuvable</p>,
  };
});
jest.mock('../../components/home/HomeSections', () => ({ SelectionSection: () => null, ArtAtHome: () => null, VisitBanner: () => null, CraftSection: () => null }));
jest.mock('../../components/orders/TrackOrderPage', () => () => <p>page-suivi</p>);
jest.mock('../../components/reviews/ReviewOrderPage', () => ({ mode }) => <p>{`page-avis-${mode}`}</p>);
jest.mock('../../components/site/UnsubscribePage', () => () => <p>page-desinscription</p>);
jest.mock('../../components/checkout/CheckoutResultPages', () => ({
  CheckoutDonePage: () => <p>page-merci</p>,
  CheckoutCancelledPage: () => null,
  TestPaymentPage: () => <p>page-paiement-test</p>,
}));

const renderAt = (path) => render(
  <Provider store={createStore(rootReducer)}>
    <MemoryRouter initialEntries={[path]}><BaseApp /></MemoryRouter>
  </Provider>,
);

afterEach(() => window.history.replaceState(null, '', '/'));

const CASES = [
  ['/suivi/x', 'page-suivi'],
  ['/en/suivi/x', 'page-suivi'],
  ['/avis/x', 'page-avis-token'],
  ['/desinscription', 'page-desinscription'],
  ['/commande/paiement-test', 'page-paiement-test'],
];

test.each(CASES)('routeur sur %s, document encore sur /artworks/aube : porte fermée', (path, marker) => {
  window.history.replaceState(null, '', '/artworks/aube');
  renderAt(path);
  expect(screen.queryByText(marker)).toBeNull();
});

test.each(CASES)('document réellement sur %s : la page s’affiche', (path, marker) => {
  window.history.replaceState(null, '', path);
  renderAt(path);
  expect(screen.getByText(marker)).toBeInTheDocument();
});

test('la confirmation (/commande/merci) n’est pas une page à jeton : affichée normalement', () => {
  window.history.replaceState(null, '', '/artworks/aube');
  renderAt('/commande/merci');
  expect(screen.getByText('page-merci')).toBeInTheDocument();
});
