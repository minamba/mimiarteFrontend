import { render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import rootReducer from '../../../lib/reducers/rootReducer';
import { ADMIN_ARTWORKS_FETCH_SUCCESS } from '../../../lib/actions/adminArtworkActions';
import { COLLECTIONS_FETCH_SUCCESS } from '../../../lib/actions/collectionActions';
import ArtworksAdminPage from './ArtworksAdminPage';
import CollectionsAdminPage from './CollectionsAdminPage';

// Store sans saga : les pages s'affichent à partir des données préchargées, sans appel réseau.
const makeStore = () => {
  const store = createStore(rootReducer);
  store.dispatch({ type: COLLECTIONS_FETCH_SUCCESS, payload: [
    { id: 7, slug: 'horizons', name: 'Horizons', sortOrder: 1, themeCount: 0 },
    { id: 2, slug: 'abstrait', name: 'Abstrait', sortOrder: 2, themeCount: 1, coverImagePath: '/media/c.webp', isPublished: false },
  ] });
  store.dispatch({ type: ADMIN_ARTWORKS_FETCH_SUCCESS, payload: [
    { id: 1, collectionId: 7, collectionName: 'Horizons', title: 'Lumière du soir', price: 159, sortOrder: 1, isPublished: true, imagePath: '/media/a.webp' },
    { id: 2, collectionId: 7, collectionName: 'Horizons', title: 'Dunes d’or', price: 179, sortOrder: 2, isPublished: false },
    { id: 3, collectionId: 2, collectionName: 'Abstrait', title: 'Écume', sortOrder: 1, isPublished: true, imagePath: '/media/b.webp' },
  ] });
  return store;
};

// Élément de liste qui contient un texte donné (sans parcourir le DOM à la main).
const itemWith = (text) => screen.getAllByRole('listitem').find((li) => li.textContent.includes(text));

const renderAt = (url, path, element) => render(
  <Provider store={makeStore()}>
    <MemoryRouter initialEntries={[url]}><Routes><Route path={path} element={element} /></Routes></MemoryRouter>
  </Provider>,
);

test('les œuvres d’une collection s’affichent dans l’ordre, avec leur statut et le tri', () => {
  renderAt('/admin/artworks?collection=7', '/admin/artworks', <ArtworksAdminPage />);
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Horizons');
  const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
  expect(titles).toEqual(['Lumière du soir', 'Dunes d’or']);
  expect(screen.getByText('Brouillon')).toBeInTheDocument();
  // Une œuvre sans image ne peut pas être publiée.
  const draft = itemWith('Dunes d’or');
  expect(within(draft).getByRole('button', { name: 'Publier' })).toBeDisabled();
  expect(screen.getByRole('button', { name: /avancer « lumière du soir »/i })).toBeDisabled();
  expect(screen.getByRole('button', { name: /reculer « lumière du soir »/i })).toBeEnabled();
});

test('la liste des collections montre les œuvres en ligne, les brouillons et l’absence de couverture', () => {
  renderAt('/admin/collections', '/admin/collections', <CollectionsAdminPage />);
  const horizons = itemWith('Horizons');
  expect(within(horizons).getByText('1 œuvre en ligne')).toBeInTheDocument();
  expect(within(horizons).getByText('1 brouillon')).toBeInTheDocument();
  expect(within(horizons).getByText('Sans couverture')).toBeInTheDocument();
  expect(within(horizons).getByRole('link', { name: 'Œuvres' })).toHaveAttribute('href', '/admin/artworks?collection=7');
});

test('une collection se publie ou se dépublie comme une œuvre', () => {
  renderAt('/admin/collections', '/admin/collections', <CollectionsAdminPage />);
  const horizons = itemWith('Horizons');
  expect(within(horizons).getByRole('button', { name: 'Dépublier' })).toBeEnabled();
  expect(within(horizons).queryByText('Hors ligne')).not.toBeInTheDocument();
  const abstrait = itemWith('Abstrait');
  expect(within(abstrait).getByText('Hors ligne')).toBeInTheDocument();
  expect(within(abstrait).getByRole('button', { name: 'Publier' })).toBeEnabled();
});
