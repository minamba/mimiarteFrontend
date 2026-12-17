import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import rootReducer from '../../../lib/reducers/rootReducer';
import { COLLECTIONS_FETCH_SUCCESS } from '../../../lib/actions/collectionActions';
import { THEMES_FETCH_SUCCESS } from '../../../lib/actions/themeActions';
import * as api from '../../../lib/api/aiApi';
import AiGenerationPage from './AiGenerationPage';
import AiJobPage from './AiJobPage';
import NewArtworkChoice from './NewArtworkChoice';

jest.mock('../../../lib/api/aiApi');

const status = {
  claudeConfigured: true, kieConfigured: true, credits: 500, claudeModel: 'claude-opus-5-5',
  models: [{ id: 'nano-banana-2-1', label: 'Nano Banana 2.1 (recommandé)', credits: 9 }, { id: 'nano-banana-2', label: 'Nano Banana 2', credits: 18 }],
  upscaleCredits: 12, maxPerJob: 4,
};

const makeStore = () => {
  const store = createStore(rootReducer);
  store.dispatch({ type: COLLECTIONS_FETCH_SUCCESS, payload: [{ id: 1, name: 'Horizons', slug: 'horizons' }, { id: 2, name: 'Racines', slug: 'racines' }, { id: 3, name: 'Urbain', slug: 'urbain' }] });
  store.dispatch({ type: THEMES_FETCH_SUCCESS, payload: [
    { id: 10, name: 'Mer au crépuscule', collectionId: 1 },
    { id: 20, name: 'Forêts', collectionId: 2 },
  ] });
  return store;
};

const renderAt = (url, path, element) => render(
  <Provider store={makeStore()}>
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path={path} element={element} />
        <Route path="/admin/artworks/ai/:id" element={<p>Suivi du job</p>} />
      </Routes>
    </MemoryRouter>
  </Provider>,
);

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = jest.fn(function show() { this.open = true; });
  HTMLDialogElement.prototype.close = jest.fn(function close() { this.open = false; });
  api.getAiStatus.mockResolvedValue({ data: status });
  api.listAiGenerations.mockResolvedValue({ data: [] });
});

test('la fenêtre « Nouvelle œuvre » propose la création classique et la création par IA', () => {
  render(<MemoryRouter><NewArtworkChoice open collectionId="1" onClose={() => {}} /></MemoryRouter>);
  expect(screen.getByRole('link', { name: /Création classique/ })).toHaveAttribute('href', '/admin/artworks/new?collection=1');
  expect(screen.getByRole('link', { name: /Créer avec l’IA/ })).toHaveAttribute('href', '/admin/artworks/ai?collection=1');
});

test('la page IA filtre les thèmes par collection, estime le coût et lance la génération', async () => {
  api.startAiGeneration.mockResolvedValue({ data: { id: 7 } });
  renderAt('/admin/artworks/ai?collection=1', '/admin/artworks/ai', <AiGenerationPage />);

  expect(await screen.findByText('21 crédits kie.ai')).toBeInTheDocument();   // 9 + 12 (fichier HD)
  const theme = screen.getByLabelText(/Thème/);
  expect(theme).toHaveValue('10');
  expect(screen.queryByRole('option', { name: 'Forêts' })).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Nombre d’œuvres'), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('switch'));
  expect(screen.getByText('27 crédits kie.ai')).toBeInTheDocument();          // 3 × 9 sans agrandissement

  fireEvent.click(screen.getByRole('button', { name: 'Générer 3 œuvres' }));
  await waitFor(() => expect(api.startAiGeneration).toHaveBeenCalledWith({
    collectionId: 1, themeId: 10, count: 3, aspectRatio: null, imageModel: 'nano-banana-2-1', upscale: false, instructions: null,
  }));
  expect(await screen.findByText('Suivi du job')).toBeInTheDocument();
});

test('une collection sans thème se génère « d’après la collection » (themeId null)', async () => {
  api.startAiGeneration.mockResolvedValue({ data: { id: 8 } });
  renderAt('/admin/artworks/ai?collection=3', '/admin/artworks/ai', <AiGenerationPage />);
  expect(await screen.findByText('21 crédits kie.ai')).toBeInTheDocument();
  expect(screen.getByLabelText(/Thème/)).toHaveValue('');
  expect(screen.getByText(/Claude s’appuie sur la description de la collection/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Générer l’œuvre' }));
  await waitFor(() => expect(api.startAiGeneration).toHaveBeenCalledWith(expect.objectContaining({ collectionId: 3, themeId: null })));
});

test('sans clés, la page explique quoi configurer et bloque la génération', async () => {
  api.getAiStatus.mockResolvedValue({ data: { ...status, kieConfigured: false } });
  renderAt('/admin/artworks/ai?collection=1', '/admin/artworks/ai', <AiGenerationPage />);
  expect(await screen.findByText(/kie\.ai \(Ai:KieApiKey\)/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Générer l’œuvre' })).toBeDisabled();
});

test('le suivi relit le job jusqu’à la fin et donne le lien vers le brouillon', async () => {
  jest.useFakeTimers();
  const running = { id: 7, collectionId: 1, themeId: 10, count: 1, status: 'en_cours', step: 'Peinture de l’œuvre 1…', credits: 0, claudeCostUsd: 0.05,
    items: [{ index: 1, status: 'en_cours', step: 'Peinture en 4K…', title: 'Marée d’ambre', aspectRatio: '3:2', credits: 0 }] };
  const done = { ...running, status: 'termine', step: 'Terminé : 1 œuvre créée.', credits: 21,
    items: [{ ...running.items[0], status: 'termine', step: 'Brouillon créé.', artworkId: 42, width: 5504, height: 3072, printWidth: 7776, printHeight: 4340, price: 149, credits: 21 }] };
  api.getAiGeneration.mockResolvedValueOnce({ data: running }).mockResolvedValue({ data: done });

  renderAt('/admin/artworks/ai/7', '/admin/artworks/ai/:id', <AiJobPage />);
  expect(await screen.findByText(/Peinture en 4K/)).toBeInTheDocument();
  await act(async () => { jest.advanceTimersByTime(3000); });
  expect(await screen.findByRole('link', { name: 'Relire et publier le brouillon' })).toHaveAttribute('href', '/admin/artworks/42');
  expect(screen.getByText(/Fichier HD 7776 × 4340 px/)).toBeInTheDocument();
  jest.useRealTimers();
});

test('une génération terminée rappelle la consigne et se régénère à l’identique (brouillons supprimés)', async () => {
  const job = { id: 7, collectionId: 1, themeId: 10, count: 1, aspectRatio: null, imageModel: 'nano-banana-2-1', upscale: true,
    instructions: 'Un champ de thé au pied du Fuji, au couchant.', status: 'partiel', step: 'Terminé', credits: 9, claudeCostUsd: 0.03,
    items: [{ index: 1, status: 'partiel', step: 'Brouillon créé', title: 'Les théiers du Fuji', artworkId: 42, credits: 9 }] };
  api.getAiGeneration.mockResolvedValue({ data: job });
  api.regenerateAiGeneration.mockResolvedValue({ data: { job: { id: 8 }, deleted: 1, kept: 0 } });
  renderAt('/admin/artworks/ai/7', '/admin/artworks/ai/:id', <AiJobPage />);

  expect(await screen.findByText('Un champ de thé au pied du Fuji, au couchant.')).toBeInTheDocument();
  expect(screen.getByText('Mer au crépuscule')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Régénérer avec la même consigne' }));
  expect(screen.getByRole('checkbox', { name: /Supprimer le brouillon de cette génération/ })).toBeChecked();
  fireEvent.click(screen.getByRole('button', { name: 'Régénérer' }));
  await waitFor(() => expect(api.regenerateAiGeneration).toHaveBeenCalledWith('7', true));
});
