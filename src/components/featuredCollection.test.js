import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { combineReducers, legacy_createStore as createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import FeaturedCollection from './FeaturedCollection';

const renderWith = (items) => {
  const store = createStore(combineReducers({
    media: (s = { homeImages: {}, preview: {}, loaded: true }) => s,
    collection: (s = { items, loaded: true }) => s,
  }));
  return render(<Provider store={store}><MemoryRouter><FeaturedCollection /></MemoryRouter></Provider>);
};

test('vitrine : la collection choisie dans l’admin remplit la section de l’accueil', () => {
  renderWith([
    { id: 1, name: 'Horizons', slug: 'horizons', isShowcase: false },
    { id: 2, name: 'Alluvions', slug: 'alluvions', description: 'Ce que l’eau laisse derrière elle.', isShowcase: true },
  ]);
  expect(screen.getByRole('heading', { name: 'Alluvions' })).toBeInTheDocument();
  expect(screen.getByText('Collection à la une')).toBeInTheDocument();
  expect(screen.getByText('Ce que l’eau laisse derrière elle.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Entrer dans l’exposition/ })).toHaveAttribute('href', '/expositions/alluvions');
  expect(screen.getByRole('link', { name: /Découvrir la collection/ })).toHaveAttribute('href', '/collections/alluvions');
});

test('sans vitrine : le contenu par défaut', () => {
  renderWith([{ id: 1, name: 'Alluvions', slug: 'alluvions', isShowcase: false }]);
  expect(screen.getByRole('heading', { name: 'Alluvions' })).toBeInTheDocument();   // contenu par défaut : Alluvions (18/12/2026)
});
