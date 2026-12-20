import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import AmbientSoundsPage, { nameFromFile } from './AmbientSoundsPage';
import {
  deleteAmbientSound, getAmbientSounds, renameAmbientSound, setCollectionAmbientSound, uploadAmbientSound,
} from '../../../lib/api/ambienceApi';
import { menu } from '../AdminLayout';
import { permissionForPath } from '../users/permissions';

// Admin › Son d'ambiance (demande de l'utilisateur, 20/12/2026) : importer des fonds sonores et les attribuer aux
// collections ; sans son, la collection garde l'ambiance par défaut des expositions.

jest.mock('../../../lib/api/ambienceApi', () => ({
  MAX_SOUND_BYTES: 25 * 1024 * 1024,
  getAmbientSounds: jest.fn(), uploadAmbientSound: jest.fn(), renameAmbientSound: jest.fn(),
  deleteAmbientSound: jest.fn(), setCollectionAmbientSound: jest.fn(),
}));

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  }
});

const ok = (data, status = 200) => Promise.resolve({ data, status });
const DATA = {
  sounds: [{ id: 3, name: 'Pluie sur le fleuve', url: '/media/ambiances/aa.mp3', contentType: 'audio/mpeg', bytes: 2 * 1024 * 1024, createdAt: '2026-12-20T10:00:00Z', collectionIds: [7] }],
  collections: [
    { collectionId: 7, slug: 'alluvions', name: 'Alluvions', soundId: 3 },
    { collectionId: 8, slug: 'horizons', name: 'Horizons', soundId: null },
  ],
};

beforeEach(() => {
  jest.clearAllMocks();
  getAmbientSounds.mockReturnValue(ok(DATA));
});

test('menu : onglet « Son d’ambiance » dans Site, gardé par le droit « expositions »', () => {
  expect(menu.find((m) => m.to === '/admin/sons')?.label).toBe('Son d’ambiance');
  expect(permissionForPath('/admin/sons')).toBe('expositions');
});

test('liste : sons importés (écoute, collections) et son de chaque collection, « Ambiance par défaut » sinon', async () => {
  render(<AmbientSoundsPage />);
  expect(await screen.findByText('Pluie sur le fleuve', { selector: 'strong' })).toBeInTheDocument();
  expect(screen.getByText('Collections : Alluvions')).toBeInTheDocument();
  expect(screen.getByLabelText('Écouter « Pluie sur le fleuve »')).toHaveAttribute('src', expect.stringContaining('/media/ambiances/aa.mp3'));
  expect(screen.getByLabelText('Son d’ambiance de « Alluvions »')).toHaveValue('3');
  expect(screen.getByLabelText('Son d’ambiance de « Horizons »')).toHaveValue('');
  expect(within(screen.getByLabelText('Son d’ambiance de « Horizons »')).getByRole('option', { name: 'Ambiance par défaut' })).toBeInTheDocument();
});

test('attribuer un son à une collection, puis revenir à l’ambiance par défaut', async () => {
  setCollectionAmbientSound.mockReturnValue(ok({}));
  render(<AmbientSoundsPage />);
  fireEvent.change(await screen.findByLabelText('Son d’ambiance de « Horizons »'), { target: { value: '3' } });
  await waitFor(() => expect(setCollectionAmbientSound).toHaveBeenCalledWith(8, 3));
  expect(await screen.findByText('« Horizons » jouera « Pluie sur le fleuve ».')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Son d’ambiance de « Alluvions »'), { target: { value: '' } });
  await waitFor(() => expect(setCollectionAmbientSound).toHaveBeenCalledWith(7, null));
  expect(await screen.findByText('« Alluvions » reprend l’ambiance par défaut.')).toBeInTheDocument();
});

test('importer : nom proposé depuis le fichier, envoi, message ; fichier trop lourd refusé avant l’envoi', async () => {
  uploadAmbientSound.mockReturnValue(ok({ id: 4, name: 'vent roseaux' }, 201));
  render(<AmbientSoundsPage />);
  const input = await screen.findByLabelText('Fichier du son d’ambiance');
  const file = new File(['ID3...'], 'vent_roseaux.mp3', { type: 'audio/mpeg' });
  fireEvent.change(input, { target: { files: [file] } });
  expect(screen.getByPlaceholderText('ex. Pluie fine sur le fleuve')).toHaveValue('vent roseaux');
  fireEvent.click(screen.getByRole('button', { name: 'Importer' }));
  await waitFor(() => expect(uploadAmbientSound).toHaveBeenCalledWith(file, 'vent roseaux', expect.any(Function)));
  expect(await screen.findByText('Son « vent roseaux » importé.')).toBeInTheDocument();

  const big = new File(['x'], 'enorme.wav', { type: 'audio/wav' });
  Object.defineProperty(big, 'size', { value: 26 * 1024 * 1024 });
  fireEvent.change(input, { target: { files: [big] } });
  expect(await screen.findByText(/Fichier trop lourd/)).toBeInTheDocument();
});

test('renommer et supprimer (avec confirmation)', async () => {
  renameAmbientSound.mockReturnValue(ok({}));
  deleteAmbientSound.mockReturnValue(ok(true));
  render(<AmbientSoundsPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Renommer' }));
  fireEvent.change(screen.getByLabelText('Nouveau nom de « Pluie sur le fleuve »'), { target: { value: 'Pluie fine' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(renameAmbientSound).toHaveBeenCalledWith(3, 'Pluie fine'));

  fireEvent.click(await screen.findByRole('button', { name: 'Supprimer' }));
  const dialog = screen.getByRole('dialog', { hidden: true });
  expect(dialog).toHaveTextContent('Alluvions reprendra l’ambiance par défaut.');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer', hidden: true }));
  await waitFor(() => expect(deleteAmbientSound).toHaveBeenCalledWith(3));
});

test('nom proposé depuis le nom du fichier', () => {
  expect(nameFromFile('pluie-sur-le-fleuve_v2.mp3')).toBe('pluie sur le fleuve v2');
});
