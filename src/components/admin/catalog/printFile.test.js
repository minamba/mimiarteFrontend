import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import rootReducer from '../../../lib/reducers/rootReducer';
import PrintFileCard, { maxPrintCm } from './PrintFileCard';
import * as aiApi from '../../../lib/api/aiApi';

jest.mock('../../../lib/api/aiApi');

const renderCard = (artwork) => render(<Provider store={createStore(rootReducer)}><PrintFileCard artwork={artwork} /></Provider>);

test('taille maximale imprimable à 100 pixels par pouce', () => {
  expect(maxPrintCm(1815, 867)).toBe('46 × 22 cm');
  expect(maxPrintCm(7000, 3500)).toBe('177 × 88 cm');
});

test('sans fichier HD, l’admin voit la limite de l’image du site et peut ajouter le fichier', () => {
  renderCard({ id: 1, hasPrintFile: false, imageWidth: 1815, imageHeight: 867 });
  expect(screen.getByText(/Aucun fichier HD/)).toHaveTextContent('jusqu’à 46 × 22 cm');
  expect(screen.getByText('Ajouter le fichier HD')).toBeInTheDocument();
});

test('avec un fichier HD, l’admin voit sa résolution et peut le télécharger ou le retirer', () => {
  renderCard({ id: 1, hasPrintFile: true, printWidth: 7000, printHeight: 3500, printBytes: 52428800 });
  expect(screen.getByText('7000 × 3500 px')).toBeInTheDocument();
  expect(screen.getByText('177 × 88 cm')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Télécharger' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Retirer' })).toBeInTheDocument();
});

test('une œuvre pas encore enregistrée ne peut pas recevoir de fichier HD', () => {
  renderCard(null);
  expect(screen.getByText(/Enregistrez d’abord l’œuvre/)).toBeInTheDocument();
});

test('le fichier HD peut être créé par l’IA depuis l’image du site', async () => {
  aiApi.createAiPrintFile.mockResolvedValue({ data: { id: 1, hasPrintFile: true, printWidth: 9600, printHeight: 6400, printBytes: 30000000 } });
  renderCard({ id: 1, hasPrintFile: false, imageWidth: 2400, imageHeight: 1600 });
  fireEvent.click(screen.getByRole('button', { name: 'Créer le fichier HD avec l’IA' }));
  expect(screen.getByText(/Agrandissement par l’IA en cours/)).toBeInTheDocument();
  await waitFor(() => expect(aiApi.createAiPrintFile).toHaveBeenCalledWith(1));
});

test('un fichier déjà en très haute définition ne propose plus l’agrandissement', () => {
  renderCard({ id: 1, hasPrintFile: true, printWidth: 11008, printHeight: 5504, printBytes: 40000000 });
  expect(screen.queryByRole('button', { name: 'Créer le fichier HD avec l’IA' })).not.toBeInTheDocument();
});
