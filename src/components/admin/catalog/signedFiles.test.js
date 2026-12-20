import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import rootReducer from '../../../lib/reducers/rootReducer';
import { AdminAccessProvider } from '../AdminAccess';
import SignedFilesCard, { SIGNED_FILES_PERMISSION } from './SignedFilesCard';
import * as artworkApi from '../../../lib/api/artworkApi';
import { PERMISSIONS, normalizePermissions } from '../users/permissions';

jest.mock('../../../lib/api/artworkApi');

const STATE = {
  artworkId: 1, hasHd: true, hdWidth: 4000, hdHeight: 3000, required: ['M', 'G'],
  tranches: [
    { tranche: 'P', required: false, present: false },
    { tranche: 'M', required: true, present: true, sha256: 'abcdef0123456789', shortSha: 'abcdef012345', width: 4000, height: 3000, bytes: 1, date: '2026-12-20T07:00:00Z' },
    { tranche: 'G', required: true, present: false },
  ],
};

const renderCard = (access) => render(
  <Provider store={createStore(rootReducer)}>
    <AdminAccessProvider initial={access}><SignedFilesCard artwork={{ id: 1 }} /></AdminAccessProvider>
  </Provider>,
);

beforeEach(() => {
  artworkApi.getArtworkSignedFiles.mockResolvedValue({ data: STATE });
});

test('la clé du droit existe côté front, identique au serveur', () => {
  expect(SIGNED_FILES_PERMISSION).toBe('fichiers-signes');
  expect(PERMISSIONS.map((p) => p.key)).toContain('fichiers-signes');
  expect(normalizePermissions(['fichiers-signes'])).toEqual(['fichiers-signes']);
});

test('sans le droit, la carte est absente et rien n’est demandé au serveur', () => {
  renderCard({ isSuperAdmin: false, permissions: ['oeuvres'] });
  expect(screen.queryByTestId('signed-files-card')).toBeNull();
  expect(artworkApi.getArtworkSignedFiles).not.toHaveBeenCalled();
});

test('avec le droit, la carte montre les tranches requises, présentes et manquantes', async () => {
  renderCard({ isSuperAdmin: false, permissions: ['oeuvres', 'fichiers-signes'] });
  expect(await screen.findByText(/manquantes/)).toHaveTextContent('manquantes : G');
  expect(screen.getByText('abcdef012345')).toBeInTheDocument();
  expect(screen.getByLabelText('Fichier signé G')).toBeInTheDocument();
  expect(screen.getByLabelText(/Remplacer l’image du site/)).toBeInTheDocument();
});

test('le super-admin voit la carte d’office', async () => {
  renderCard({ isSuperAdmin: true, permissions: [] });
  expect(await screen.findByTestId('signed-files-card')).toBeInTheDocument();
});
