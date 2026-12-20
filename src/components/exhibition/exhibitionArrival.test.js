import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createStore } from 'redux';
import ExhibitionPage from './ExhibitionPage';
import { exhibitionBySlug } from '../../lib/content/exhibitions';
import { getCollectionExhibition } from '../../lib/api/exhibitionApi';
import FIXTURE from './__fixtures__/exposition-defaut.json';

// N1 v2 (page) : le panneau de l'œuvre, la visite guidée et « Entrer » attendent l'ARRIVÉE de la caméra (onArrive du
// moteur), jamais un minuteur lancé au départ. Moteur simulé qui garde ses props : le test joue l'arrivée lui-même.
// Ancienne salle (404) : arrivée signalée par Room3D à chaque changement de vue, comportement d'avant.

let engineProps = null;
jest.mock('./webgl', () => ({ supportsWebGL: true }));
jest.mock('./gallery/RoomGL', () => ({
  __esModule: true,
  default: (props) => <div data-testid="ancienne-salle">{Object.keys(props).sort().join(',')}|vue:{String(props.view)}</div>,
}));
jest.mock('./engine/ExhibitionEngine', () => ({
  __esModule: true,
  default: (props) => { engineProps = props; return <div data-testid="moteur">vue:{String(props.view)}</div>; },
}));
jest.mock('../../lib/api/exhibitionApi', () => ({ getCollectionExhibition: jest.fn(), getExhibitionPreview: jest.fn() }));
jest.mock('../../lib/hooks/useArtworkOffer', () => { const value = { offer: null, loading: false }; return () => value; });
jest.mock('./SituationView', () => ({ __esModule: true, default: () => null, DEFAULT_PHOTO_ROOM: 'salon' }));
jest.mock('../ZoomViewer', () => () => null);
jest.mock('../../lib/audio/galleryAmbience', () => ({
  __esModule: true,
  default: class { start() {} stop() {} walk() {} close() {} },
}));

// Une collection par test : la page garde l'écran de chaque exposition le temps de la visite (Map du module).
const COLLECTIONS = Array.from({ length: 12 }, (_, i) => ({ id: 9 + i, slug: `abstrait-${i}`, name: `Abstrait ${i}` }));
let slug = null;
let next = 0;
const state = { collection: { items: COLLECTIONS, loaded: true }, artwork: { items: [], loaded: true } };
const N = 3;
const published = Array.from({ length: N }, (_, i) => ({
  id: 500 + i, slug: `vraie-${i}`, title: `Vraie ${i}`, imagePath: `/media/v${i}.jpg`, imageWidth: 3000, imageHeight: 4000,
  isPublished: true, collectionId: 9, sortOrder: i,
}));
const ok = () => Promise.resolve({ data: {
  exhibition: { code: 'X', slug: 'x', isDefault: true, sceneKind: 'Procedural', sceneUrl: null, config: FIXTURE, settings: {} },
  collection: { id: 9, slug: 'abstrait' },
  artworks: published,
} });

const renderPage = () => render(
  <Provider store={createStore((s = state) => s)}>
    <MemoryRouter initialEntries={[`/expositions/${slug}?visite=libre`]}>
      <Routes><Route path="/expositions/:slug" element={<ExhibitionPage />} /></Routes>
    </MemoryRouter>
  </Provider>,
);

// Page prête (moteur ou ancienne salle affichés), puis horloge simulée pour tous les minuteurs à venir.
const ready = async (testId) => {
  await screen.findByTestId(testId);
  jest.useFakeTimers();
};
const wait = (ms) => act(() => { jest.advanceTimersByTime(ms); });
const arrive = (v) => act(() => { engineProps.onArrive(v); });
const key = (k) => act(() => { fireEvent.keyDown(window, { key: k }); });
const click = (name) => act(() => { fireEvent.click(screen.getByRole('button', { name })); });
const engineView = () => screen.getByTestId('moteur').textContent;
const panel = (n, count = N) => screen.queryByText(`Œuvre ${n} / ${count}`);

beforeEach(() => {
  jest.clearAllMocks();
  engineProps = null;
  slug = COLLECTIONS[next++].slug;
  getCollectionExhibition.mockReturnValue(ok());
});
afterEach(() => { jest.useRealTimers(); });

test('1. flèche droite : le panneau « Œuvre 1 / n » attend onArrive(0) du moteur, puis apparaît', async () => {
  renderPage();
  await ready('moteur');
  click(/Entrer dans l’exposition/);
  key('ArrowRight');
  expect(engineView()).toBe('vue:0');
  wait(10000);
  expect(panel(1)).toBeNull();
  arrive('overview');   // une autre vue ne compte pas
  expect(panel(1)).toBeNull();
  arrive(0);
  expect(panel(1)).toBeInTheDocument();
  // nouvelle destination : le panneau se ferme jusqu'à la nouvelle arrivée
  key('ArrowRight');
  expect(panel(2)).toBeNull();
  expect(panel(1)).toBeNull();
  arrive(1);
  expect(panel(2)).toBeInTheDocument();
});

test('2. visite guidée : œuvre k → k+1 à 7 000 ms après onArrive(k), rien à 6 999 ms ; sans arrivée, rien en 60 s', async () => {
  renderPage();
  await ready('moteur');
  click(/^Visite guidée$/);
  arrive('overview');
  wait(1200);
  expect(engineView()).toBe('vue:0');
  arrive(0);
  wait(6999);
  expect(engineView()).toBe('vue:0');
  wait(1);
  expect(engineView()).toBe('vue:1');
  wait(60000);   // pas d'onArrive(1) : la visite attend
  expect(engineView()).toBe('vue:1');
  arrive(1);
  wait(7000);
  expect(engineView()).toBe('vue:2');
  arrive(2);   // dernière œuvre → vue d'ensemble et fin de visite, 7 000 ms après l'arrivée
  wait(6999);
  expect(engineView()).toBe('vue:2');
  wait(1);
  expect(engineView()).toBe('vue:overview');
  expect(engineProps.tour).toBe(false);
});

test('3. vue d’ensemble → œuvre 0 : 1 200 ms après onArrive(overview), jamais avant l’arrivée', async () => {
  renderPage();
  await ready('moteur');
  click(/^Visite guidée$/);
  expect(engineView()).toBe('vue:overview');
  wait(30000);
  expect(engineView()).toBe('vue:overview');
  arrive('overview');
  wait(1199);
  expect(engineView()).toBe('vue:overview');
  wait(1);
  expect(engineView()).toBe('vue:0');
});

test('4. « Entrer » : pas d’œuvre 0 avant onArrive(overview), puis 1 200 ms après l’arrivée', async () => {
  renderPage();
  await ready('moteur');
  click(/Entrer dans l’exposition/);
  wait(30000);
  expect(engineView()).toBe('vue:overview');
  arrive('overview');
  wait(1199);
  expect(engineView()).toBe('vue:overview');
  wait(1);
  expect(engineView()).toBe('vue:0');
});

test('4b. « Entrer » puis action du visiteur pendant l’attente : l’œuvre 0 n’est plus demandée', async () => {
  renderPage();
  await ready('moteur');
  click(/Entrer dans l’exposition/);
  arrive('overview');
  wait(600);
  key('ArrowLeft');   // le visiteur choisit la dernière œuvre
  expect(engineView()).toBe(`vue:${N - 1}`);
  wait(30000);
  expect(engineView()).toBe(`vue:${N - 1}`);
});

test('5. ancienne salle (404) : panneau immédiat, mêmes props qu’avant, visite guidée à MOVE_MS + DWELL_MS', async () => {
  getCollectionExhibition.mockRejectedValue(Object.assign(new Error('404'), {
    response: { status: 404, data: { code: 'EXPOSITION_ABSENTE', message: 'Exposition indisponible' } },
  }));
  const count = exhibitionBySlug(COLLECTIONS, slug, []).artworks.length;
  renderPage();
  await ready('ancienne-salle');
  expect(screen.getByTestId('ancienne-salle').textContent.startsWith('exhibition,onSelect,view|')).toBe(true);
  click(/Entrer dans l’exposition/);
  key('ArrowRight');
  expect(panel(1, count)).toBeInTheDocument();   // sans aucun signal du test : Room3D l'a donné
  key('Escape');
  // visite guidée de l'ancienne salle : délais d'avant (1 200 ms, puis 8 500 ms par œuvre)
  click(/Lancer la visite guidée/);
  wait(1200);
  expect(screen.getByTestId('ancienne-salle')).toHaveTextContent('vue:0');
  expect(panel(1, count)).toBeInTheDocument();
  wait(8499);
  expect(screen.getByTestId('ancienne-salle')).toHaveTextContent('vue:0');
  wait(1);
  expect(screen.getByTestId('ancienne-salle')).toHaveTextContent('vue:1');
});

test('5b. ancienne salle : « Entrer » garde son minuteur d’avant (œuvre 0 à MOVE_MS + 300 = 1 800 ms)', async () => {
  getCollectionExhibition.mockRejectedValue(new Error('Network Error'));
  renderPage();
  await ready('ancienne-salle');
  click(/Entrer dans l’exposition/);
  wait(1799);
  expect(screen.getByTestId('ancienne-salle')).toHaveTextContent('vue:overview');
  wait(1);
  expect(screen.getByTestId('ancienne-salle')).toHaveTextContent('vue:0');
});

test('6. Room3D transmet onArrive et tour au moteur (tour vrai pendant la visite guidée seulement)', async () => {
  renderPage();
  await ready('moteur');
  expect(typeof engineProps.onArrive).toBe('function');
  expect(engineProps.tour).toBe(false);
  click(/^Visite guidée$/);
  expect(engineProps.tour).toBe(true);
  key('ArrowRight');   // toute navigation manuelle arrête la visite guidée
  expect(engineProps.tour).toBe(false);
});
