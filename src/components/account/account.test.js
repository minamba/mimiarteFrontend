import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import rootReducer from '../../lib/reducers/rootReducer';
import { AUTH_USER_LOADED } from '../../lib/actions/authActions';
import { ACCOUNT_FETCH_SUCCESS } from '../../lib/actions/accountActions';
import AccountMenu from '../AccountMenu';
import AccountLayout from './AccountLayout';
import ProfilePage from './ProfilePage';
import PreferencesPage from './PreferencesPage';

const session = {
  accessToken: 'jeton',
  expiresAt: new Date(Date.now() + 3600e3).toISOString(),
  user: { id: 'u1', email: 'camille@example.fr', firstName: 'Camille', emailVerified: false, roles: ['Customer'] },
};
const profile = {
  email: 'camille@example.fr', emailConfirmed: false, firstName: 'Camille', lastName: 'Martin',
  phone: null,
  offersEmail: true, offersEmailUpdatedAt: '2026-12-14T09:00:00Z', createdAt: '2026-12-14T09:00:00Z',
};

// Store sans saga : les pages s'affichent à partir des données préchargées, sans appel réseau.
const makeStore = (signedIn = true) => {
  const store = createStore(rootReducer);
  store.dispatch({ type: AUTH_USER_LOADED, payload: signedIn ? session : null });
  if (signedIn) store.dispatch({ type: ACCOUNT_FETCH_SUCCESS, payload: profile, meta: { userId: 'u1' } });
  return store;
};

const renderAccount = (url, store) => render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route path="/account" element={<AccountLayout />}>
            <Route index element={<ProfilePage />} />
            <Route path="preferences" element={<PreferencesPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
);

test('l’espace client accueille le client par son prénom et rappelle de confirmer l’adresse', () => {
  renderAccount('/account', makeStore());
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Bonjour Camille.');
  expect(screen.getByText('Confirmez votre adresse e-mail.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Renvoyer le lien' }).getAttribute('href')).toContain('/Account/ResendConfirmation?email=camille%40example.fr');
  expect(screen.getByRole('link', { name: 'Mes informations' })).toHaveClass('is-active');
});

test('« Enregistrer » s’active après une modification et le nom est obligatoire ; les adresses ont leur onglet', () => {
  const store = makeStore();
  renderAccount('/account', store);
  const save = screen.getByRole('button', { name: 'Enregistrer' });
  expect(save).toBeDisabled();
  expect(screen.queryByLabelText('Adresse')).not.toBeInTheDocument();
  // Onglet « Mes adresses » et lien depuis le formulaire.
  const links = screen.getAllByRole('link', { name: 'Mes adresses' });
  expect(links).toHaveLength(2);
  links.forEach((l) => expect(l).toHaveAttribute('href', '/account/adresses'));

  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: ' ' } });
  expect(save).toBeEnabled();
  fireEvent.click(save);
  expect(screen.getByRole('alert')).toHaveTextContent('Le prénom et le nom sont obligatoires.');
  expect(store.getState().account.saving).toBe(false);
});

test('les préférences montrent le consentement aux offres en cours', () => {
  renderAccount('/account/preferences', makeStore());
  expect(screen.getByRole('checkbox', { name: /nouvelles collections et offres/i })).toBeChecked();
  expect(screen.getByText(/Vous recevez nos nouveautés et offres depuis le 14 décembre 2026/)).toBeInTheDocument();
  expect(screen.getByText(/dès que votre adresse e-mail sera confirmée/)).toBeInTheDocument();
});

test('le menu du compte propose la connexion et l’inscription aux visiteurs', () => {
  render(
    <Provider store={makeStore(false)}>
      <MemoryRouter><AccountMenu /></MemoryRouter>
    </Provider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Se connecter ou créer un compte' }));
  expect(screen.getByRole('button', { name: 'Se connecter' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Créer un compte' })).toBeInTheDocument();
});
