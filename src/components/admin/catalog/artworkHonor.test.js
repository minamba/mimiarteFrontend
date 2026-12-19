import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import rootReducer from '../../../lib/reducers/rootReducer';
import { ADMIN_ARTWORKS_FETCH_SUCCESS } from '../../../lib/actions/adminArtworkActions';
import { COLLECTIONS_FETCH_SUCCESS } from '../../../lib/actions/collectionActions';
import { setArtworkHonor } from '../../../lib/api/artworkApi';
import ArtworksAdminPage from './ArtworksAdminPage';

// Admin › Œuvres : bouton étoile « À l'honneur » (demande de l'utilisateur, 19/12/2026) — une seule œuvre à la fois,
// le serveur la retire des autres (PUT /api/artworks/{id}/honor), puis la liste est rechargée.

jest.mock('../../../lib/api/artworkApi', () => ({ ...jest.requireActual('../../../lib/api/artworkApi'), setArtworkHonor: jest.fn() }));

const openAdminPage = () => {
  const store = createStore(rootReducer);
  store.dispatch({ type: COLLECTIONS_FETCH_SUCCESS, payload: [{ id: 7, slug: 'horizons', name: 'Horizons', sortOrder: 1, themeCount: 0 }] });
  store.dispatch({ type: ADMIN_ARTWORKS_FETCH_SUCCESS, payload: [
    { id: 1, collectionId: 7, collectionName: 'Horizons', title: 'Lumière du soir', sortOrder: 1, isPublished: true, imagePath: '/a.webp', isHonored: true },
    { id: 2, collectionId: 7, collectionName: 'Horizons', title: 'Dunes d’or', sortOrder: 2, isPublished: true, imagePath: '/b.webp' },
    { id: 3, collectionId: 7, collectionName: 'Horizons', title: 'Brouillon', sortOrder: 3, isPublished: false },
  ] });
  const dispatched = [];
  const original = store.dispatch;
  store.dispatch = (action) => { dispatched.push(action.type); return original(action); };
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/admin/artworks?collection=7']}><Routes><Route path="/admin/artworks" element={<ArtworksAdminPage />} /></Routes></MemoryRouter>
    </Provider>,
  );
  return dispatched;
};
const card = (text) => screen.getAllByRole('listitem').find((li) => li.textContent.includes(text));

beforeEach(() => setArtworkHonor.mockReset());

test('étoile : l’œuvre à l’honneur est signalée ; en choisir une autre appelle le serveur puis recharge la liste', async () => {
  setArtworkHonor.mockResolvedValue({ data: { id: 2, honored: true } });
  const dispatched = openAdminPage();
  expect(within(card('Lumière du soir')).getByText('★ À l’honneur')).toBeInTheDocument();
  expect(within(card('Lumière du soir')).getByRole('button', { name: 'Retirer « Lumière du soir » de l’honneur' })).toHaveAttribute('aria-pressed', 'true');

  fireEvent.click(within(card('Dunes d’or')).getByRole('button', { name: 'Mettre « Dunes d’or » à l’honneur' }));
  await waitFor(() => expect(setArtworkHonor).toHaveBeenCalledWith(2, true));
  await waitFor(() => expect(dispatched.filter((t) => /FETCH/.test(t) && /ARTWORK/.test(t)).length).toBeGreaterThan(1));
});

test('étoile : retirer l’honneur ; une œuvre en brouillon ne peut pas être mise à l’honneur ; erreur affichée', async () => {
  setArtworkHonor.mockRejectedValue({ response: { data: { message: 'Œuvre introuvable.' } } });
  openAdminPage();
  expect(within(card('Brouillon')).getByRole('button', { name: 'Mettre « Brouillon » à l’honneur' })).toBeDisabled();
  fireEvent.click(within(card('Lumière du soir')).getByRole('button', { name: 'Retirer « Lumière du soir » de l’honneur' }));
  await waitFor(() => expect(setArtworkHonor).toHaveBeenCalledWith(1, false));
  expect(await screen.findByText(/Œuvre introuvable\./)).toBeInTheDocument();
});
