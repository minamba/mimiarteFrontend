import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import store from './lib/stores/store';
import App from './App';

const renderApp = () =>
  render(
    <Provider store={store}>
      <MemoryRouter>
        <App />
      </MemoryRouter>
    </Provider>
  );

test('affiche le hero et les collections sur la page d’accueil', async () => {
  renderApp();
  // Le site attend de connaître son mode (ouvert / maintenance) avant de s'afficher.
  expect(await screen.findByRole('heading', { level: 1, name: /l’art d’exception/i })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /explorer les collections/i })).toHaveAttribute('href', '/collections');
  expect(screen.getByRole('heading', { name: /nos collections/i })).toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: /^abstrait$/i })[0]).toHaveAttribute('href', '/collections/abstrait');
});
