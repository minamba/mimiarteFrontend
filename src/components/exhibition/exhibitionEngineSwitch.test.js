import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createStore } from 'redux';
import ExhibitionPage from './ExhibitionPage';
import { chooseRoom } from './Room3D';
import { exhibitionBySlug } from '../../lib/content/exhibitions';
import { getCollectionExhibition, getExhibitionPreview } from '../../lib/api/exhibitionApi';
import FIXTURE from './__fixtures__/exposition-defaut.json';

// Branchement du moteur unique (E3) : la page appelle GET api/exhibitions/collection/{slug} ;
// 200 → nouveau moteur ; 404 ou erreur réseau → ancienne salle STRICTEMENT inchangée (mêmes props, mêmes œuvres).

jest.mock('./webgl', () => ({ supportsWebGL: true }));
jest.mock('./gallery/RoomGL', () => ({
  __esModule: true,
  default: (props) => (
    <div data-testid="ancienne-salle">
      {Object.keys(props).sort().join(',')}|{props.exhibition.artworks.map((a) => a.title).join(';')}
    </div>
  ),
}));
jest.mock('./engine/ExhibitionEngine', () => ({
  __esModule: true,
  default: ({ model }) => <div data-testid="moteur">{model.artworks.map((a) => a.title).join(';')}</div>,
}));
jest.mock('../../lib/api/exhibitionApi', () => ({ getCollectionExhibition: jest.fn(), getExhibitionPreview: jest.fn() }));
jest.mock('../../lib/hooks/useArtworkOffer', () => { const value = { offer: null, loading: false }; return () => value; });
jest.mock('./SituationView', () => ({ __esModule: true, default: () => null, DEFAULT_PHOTO_ROOM: 'salon' }));
jest.mock('../ZoomViewer', () => () => null);

const COLLECTIONS = [{ id: 9, slug: 'abstrait', name: 'Abstrait' }];
const state = { collection: { items: COLLECTIONS, loaded: true }, artwork: { items: [], loaded: true } };

const renderPage = (visite = '?visite=libre') => render(
  <Provider store={createStore((s = state) => s)}>
    <MemoryRouter initialEntries={[`/expositions/abstrait${visite}`]}>
      <Routes><Route path="/expositions/:slug" element={<ExhibitionPage />} /></Routes>
    </MemoryRouter>
  </Provider>,
);

const published = (n) => Array.from({ length: n }, (_, i) => ({
  id: 500 + i, slug: `vraie-${i}`, title: `Vraie ${i}`, imagePath: `/media/v${i}.jpg`, imageWidth: 3000, imageHeight: 4000,
  isPublished: true, collectionId: 9, sortOrder: i,
}));
const ok = (artworks) => Promise.resolve({ data: {
  exhibition: { code: 'X', slug: 'x', isDefault: true, sceneKind: 'Procedural', sceneUrl: null, config: FIXTURE, settings: {} },
  collection: { id: 9, slug: 'abstrait' },
  artworks,
} });
const legacyTitles = () => exhibitionBySlug(COLLECTIONS, 'abstrait', []).artworks.map((a) => a.title).join(';');

beforeEach(() => jest.clearAllMocks());

test('404 EXPOSITION_ABSENTE → ancienne salle strictement inchangée (mêmes props, mêmes œuvres), aucun moteur', async () => {
  getCollectionExhibition.mockRejectedValue(Object.assign(new Error('404'), {
    response: { status: 404, data: { code: 'EXPOSITION_ABSENTE', message: 'Exposition indisponible' } },
  }));
  renderPage();
  const old = await screen.findByTestId('ancienne-salle');
  expect(getCollectionExhibition).toHaveBeenCalledWith('abstrait');
  expect(old).toHaveTextContent(`exhibition,onSelect,view|${legacyTitles()}`);
  expect(screen.queryByTestId('moteur')).toBeNull();
});

test('erreur réseau → ancienne salle', async () => {
  getCollectionExhibition.mockRejectedValue(new Error('Network Error'));
  renderPage();
  expect(await screen.findByTestId('ancienne-salle')).toHaveTextContent(legacyTitles());
  expect(screen.queryByTestId('moteur')).toBeNull();
});

test('200 → nouveau moteur avec les œuvres publiées de la réponse, jamais les œuvres de démonstration', async () => {
  getCollectionExhibition.mockReturnValue(ok(published(3)));
  renderPage();
  expect(await screen.findByTestId('moteur')).toHaveTextContent('Vraie 0;Vraie 1;Vraie 2');
  expect(screen.queryByTestId('ancienne-salle')).toBeNull();
  expect(screen.getByText(/3 œuvres/)).toBeInTheDocument();
});

test('200 mais une seule œuvre → ancienne salle (pas de salle 3D à une œuvre)', async () => {
  getCollectionExhibition.mockReturnValue(ok(published(1)));
  renderPage();
  expect(await screen.findByTestId('ancienne-salle')).toBeInTheDocument();
  expect(screen.queryByTestId('moteur')).toBeNull();
});

describe('salle 3D par défaut', () => {
  const { matchMedia } = window;
  const pointer = (coarse) => { window.matchMedia = (query) => ({ matches: coarse && /coarse/.test(query), addEventListener() {}, removeEventListener() {} }); };
  afterEach(() => { window.matchMedia = matchMedia; });

  test.each([
    ['ordinateur', false, '', 'moteur'],
    ['ordinateur, ?visite=photo', false, '?visite=photo', 'photos'],
    ['téléphone', true, '', 'photos'],
    ['téléphone, ?visite=realiste', true, '?visite=realiste', 'moteur'],
  ])('%s', async (_, coarse, visite, room) => {
    pointer(coarse);
    getCollectionExhibition.mockReturnValue(ok(published(6)));
    renderPage(visite);
    expect(await screen.findByText(/6 œuvres/)).toBeInTheDocument();
    expect(Boolean(screen.queryByTestId('moteur'))).toBe(room === 'moteur');
  });
});

test('réponse attendue → ni ancienne salle ni moteur, seulement l’ouverture de la salle', async () => {
  getCollectionExhibition.mockReturnValue(new Promise(() => {}));
  renderPage();
  expect(await screen.findByText('Ouverture de la salle…')).toBeInTheDocument();
  expect(screen.queryByTestId('ancienne-salle')).toBeNull();
  expect(screen.queryByTestId('moteur')).toBeNull();
});

const renderPreview = () => render(
  <Provider store={createStore((s = state) => s)}>
    <MemoryRouter initialEntries={['/apercu-exposition/4']}>
      <Routes><Route path="/apercu-exposition/:id" element={<ExhibitionPage preview />} /></Routes>
    </MemoryRouter>
  </Provider>,
);

test('aperçu admin : l’exposition (brouillon compris) dans le moteur, avec les œuvres de démonstration de la réponse', async () => {
  getExhibitionPreview.mockImplementation(() => ok(published(3)).then(({ data }) => ({
    data: { ...data, exhibition: { ...data.exhibition, title: { fr: 'Ce que l’eau laisse' } } },
  })));
  renderPreview();
  expect(await screen.findByTestId('moteur')).toHaveTextContent('Vraie 0;Vraie 1;Vraie 2');
  expect(getExhibitionPreview).toHaveBeenCalledWith('4', null);
  expect(getCollectionExhibition).not.toHaveBeenCalled();
  expect(screen.getByText('Aperçu · œuvres de démonstration')).toBeInTheDocument();
  expect(screen.getAllByText('Ce que l’eau laisse').length).toBeGreaterThan(0);
});

test('« Explorer » : aperçu avec les œuvres de la collection demandée, signalé comme non visible du public', async () => {
  getExhibitionPreview.mockReturnValue(ok(published(3)));   // œuvres de la collection 9
  render(
    <Provider store={createStore((s = state) => s)}>
      <MemoryRouter initialEntries={['/apercu-exposition/4?collection=9']}>
        <Routes><Route path="/apercu-exposition/:id" element={<ExhibitionPage preview />} /></Routes>
      </MemoryRouter>
    </Provider>,
  );
  expect(await screen.findByTestId('moteur')).toHaveTextContent('Vraie 0;Vraie 1;Vraie 2');
  expect(getExhibitionPreview).toHaveBeenCalledWith('4', '9');
  expect(screen.getByText('Aperçu · non visible du public')).toBeInTheDocument();
});

test('aperçu admin : refus du serveur ou trop peu d’œuvres → message, jamais l’ancienne salle', async () => {
  getExhibitionPreview.mockRejectedValue(Object.assign(new Error('403'), {
    response: { status: 403, data: { code: 'DROIT_MANQUANT', message: 'Droit « expositions » requis.' } },
  }));
  const { unmount } = renderPreview();
  expect(await screen.findByText('Droit « expositions » requis.')).toBeInTheDocument();
  expect(screen.queryByTestId('ancienne-salle')).toBeNull();
  unmount();

  getExhibitionPreview.mockReturnValue(ok(published(1)));
  renderPreview();
  expect(await screen.findByText(/Pas assez d’œuvres publiées/)).toBeInTheDocument();
  expect(screen.queryByTestId('ancienne-salle')).toBeNull();
});

test('choix du moteur : sans WebGL, ancien repli CSS quel que soit le moteur', () => {
  expect(chooseRoom(false, { artworks: [] })).toBe('css');
  expect(chooseRoom(false, null)).toBe('css');
  expect(chooseRoom(true, 'pending')).toBe('pending');
  expect(chooseRoom(true, null)).toBe('gl');
  expect(chooseRoom(true, undefined)).toBe('gl');
  expect(chooseRoom(true, { artworks: [] })).toBe('engine');
});
// The default public visit uses the collection itself, including pieces beyond one pavilion.
test('visite hybride par défaut : une autre collection conserve ses 24 œuvres', async () => {
  getCollectionExhibition.mockReturnValue(ok(published(24)));
  render(
    <Provider store={createStore((s = state) => s)}>
      <MemoryRouter initialEntries={['/expositions/abstrait']}>
        <Routes><Route path="/expositions/:slug" element={<ExhibitionPage />} /></Routes>
      </MemoryRouter>
    </Provider>,
  );
  expect(await screen.findByText(/24 œuvres/)).toBeInTheDocument();
  expect(document.querySelector('.hybrid')).toBeInTheDocument();
  expect(screen.queryByTestId('moteur')).toBeNull();
});
