import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import rootReducer from '../../../lib/reducers/rootReducer';
import * as api from '../../../lib/api/aiApi';
import RegenerateImage from './RegenerateImage';

jest.mock('../../../lib/api/aiApi');

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = jest.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = jest.fn(function close() { this.open = false; });
});

const renderIt = (props) => render(
  <Provider store={createStore(rootReducer)}><MemoryRouter><RegenerateImage artwork={{ id: 42, title: 'Les théiers du Fuji' }} {...props} /></MemoryRouter></Provider>,
);

test('régénérer l’image : confirmation, lancement puis suivi jusqu’à la nouvelle image', async () => {
  jest.useFakeTimers();
  api.regenerateArtworkImage.mockResolvedValue({ data: { id: 9, status: 'en_attente', items: [] } });
  api.getAiGeneration
    .mockResolvedValueOnce({ data: { id: 9, status: 'en_cours', step: 'x', items: [{ step: 'Peinture en 4K (kie.ai)…' }] } })
    .mockResolvedValue({ data: { id: 9, status: 'termine', items: [{ step: 'Nouvelle image en place' }] } });
  renderIt({ dirty: false });

  fireEvent.click(screen.getByRole('button', { name: 'Régénérer l’image' }));
  fireEvent.click(screen.getByRole('button', { name: 'Régénérer' }));
  await waitFor(() => expect(api.regenerateArtworkImage).toHaveBeenCalledWith(42));
  expect(await screen.findByText(/Peinture en 4K/)).toBeInTheDocument();
  await act(async () => { jest.advanceTimersByTime(3000); });
  expect(await screen.findByText(/Nouvelle image en place, avec son fichier HD/)).toBeInTheDocument();
  jest.useRealTimers();
});

test('avec des modifications non enregistrées, la régénération attend l’enregistrement', () => {
  renderIt({ dirty: true });
  fireEvent.click(screen.getByRole('button', { name: 'Régénérer l’image' }));
  expect(screen.getByText(/modifications non enregistrées/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Régénérer' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Annuler' })).toBeEnabled();
});
