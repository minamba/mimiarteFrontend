/* eslint-disable testing-library/no-node-access */   // image principale repérée par sa classe
import { render, screen, act } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createStore } from 'redux';
import ArtworkPage from './ArtworkPage';
import { setSiteMode } from '../../lib/hooks/useSiteMode';
import { PDP_SIZES } from '../../lib/images/media';
import { getArtworkBySlug } from '../../lib/api/artworkApi';

// Fiche sous 2,5 s de LCP (tâche 20261223-1240) : la fiche lit SON œuvre par la route d'une seule œuvre
// (GET /api/artworks/slug/{slug}) et ne lit le catalogue entier qu'après ; polices Google sans blocage du rendu.

jest.mock('../../lib/api/artworkApi', () => ({ getArtworkBySlug: jest.fn() }));
// Production : REACT_APP_API_URL vide, adresses relatives (/media/…), comme celles du preload servi par le back.
jest.mock('../../lib/api/config', () => ({ API_BASE_URL: '' }));
jest.mock('../../lib/api/siteModeApi', () => ({ getSiteMode: () => new Promise(() => {}) }));
jest.mock('../../lib/hooks/useArtworkOffer', () => {
  const sizes = (list) => list.map(([code, w, h, matAllowed = false]) => ({ code, widthCm: w, heightCm: h, matAllowed }));
  const value = {
    offer: {
      supports: [
        { code: 'papier', label: 'Tirage d’art encadré', description: 'Papier beaux-arts mat 230 g, cadre en bois.',
          sizes: sizes([['30x40', 30, 40, true], ['45x60', 45, 60]]),
          frames: [{ code: 'noir', label: 'Noir' }, { code: 'chene', label: 'Chêne naturel' }],
          mats: [{ code: 'blanc', label: 'Passe-partout blanc' }] },
        { code: 'toile', label: 'Toile', description: 'Toile 340 g tendue sur châssis.',
          sizes: sizes([['30x40', 30, 40], ['60x80', 60, 80]]),
          frames: [{ code: 'aucun', label: 'Sans cadre' }, { code: 'noir', label: 'Cadre flottant noir' }], mats: [] },
      ],
      prices: [
        { support: 'papier', size: '30x40', frame: 'noir', mat: null, price: 139 },
        { support: 'papier', size: '30x40', frame: 'noir', mat: 'blanc', price: 149 },
        { support: 'papier', size: '30x40', frame: 'chene', mat: null, price: 149 },
        { support: 'papier', size: '45x60', frame: 'noir', mat: null, price: 229 },
        { support: 'papier', size: '45x60', frame: 'chene', mat: null, price: 239 },
        { support: 'toile', size: '30x40', frame: 'aucun', mat: null, price: 109 },
        { support: 'toile', size: '30x40', frame: 'noir', mat: null, price: 189 },
        { support: 'toile', size: '60x80', frame: 'aucun', mat: null, price: 249 },
        { support: 'toile', size: '60x80', frame: 'noir', mat: null, price: 359 },
      ],
      reference: { support: 'papier', size: '30x40', frame: 'noir', mat: null, price: 139 },
    },
    loading: false,
    error: null,
  };
  return () => value;
});
jest.mock('../exhibition/SituationView', () => ({
  ModelRoom: ({ room, wall, format }) => <div data-testid="piece">{`${room.id}|${wall.id}|${format.label}`}</div>,
  ROOMS: [{ id: 'salon' }, { id: 'chambre' }, { id: 'salle' }, { id: 'bureau' }],
  WALLS: [{ id: 'ivoire', label: 'Ivoire', color: '#eee' }, { id: 'nuit', label: 'Bleu nuit', color: '#223' }],
  dimensionsFor: () => ({ w: 30, h: 40 }),
  matCm: () => 3,
}));
jest.mock('../reviews/ArtworkReviews', () => ({
  __esModule: true,
  default: () => <section><h2>Avis sur cette œuvre</h2></section>,
  RatingSummaryLink: () => <span>note-moyenne</span>,
  useArtworkReviews: () => null,
}));
jest.mock('../ZoomViewer', () => () => <div data-testid="loupe" />);


const work = (over = {}) => ({
  id: 1, slug: 'confluence', title: 'Confluence', sortOrder: 1, collectionId: 8, collectionSlug: 'alluvions', collectionName: 'Alluvions',
  isPublished: true, imagePath: '/media/artworks/confluence.jpg', imageWidth: 1792, imageHeight: 2400, fromPrice: 40,
  imageThumbnails: [400, 800, 1200].map((w) => ({ width: w, url: `/media/artworks/vignettes/confluence-${w}w-v1.webp` })),
  description: 'Deux eaux se rejoignent sans se confondre.', ...over,
});

let actions;
const renderPage = (catalogue) => {
  actions = [];
  const state = {
    auth: { accessToken: null, user: null },
    artwork: catalogue ? { items: catalogue, loaded: true } : { items: [], loaded: false },
    collection: catalogue ? { items: [{ id: 8, slug: 'alluvions', name: 'Alluvions' }], loaded: true } : { items: [], loaded: false },
    cart: { items: [] },
  };
  const store = createStore((s = state, a) => { actions.push(a.type); return s; });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/artworks/confluence']}><Routes><Route path="/artworks/:slug" element={<ArtworkPage />} /></Routes></MemoryRouter>
    </Provider>,
  );
};
const deferred = () => { let resolve; let reject; const promise = new Promise((r, j) => { resolve = r; reject = j; }); return { promise, resolve, reject }; };

beforeEach(() => { setSiteMode({ mode: 'ouvert', canBuy: true }); getArtworkBySlug.mockReset(); });

test('catalogue pas chargé : la fiche s’affiche par la route d’une seule œuvre, le catalogue n’est lu qu’après', async () => {
  const d = deferred();
  getArtworkBySlug.mockReturnValue(d.promise);
  renderPage(null);
  expect(getArtworkBySlug).toHaveBeenCalledWith('confluence');
  expect(screen.getByText('Chargement de l’œuvre…')).toBeInTheDocument();
  expect(actions).not.toContain('ARTWORKS_FETCH_REQUEST');     // le catalogue attend la réponse de l'œuvre
  expect(actions).not.toContain('COLLECTIONS_FETCH_REQUEST');

  await act(async () => { d.resolve({ data: work() }); await d.promise; });
  expect(screen.getByRole('heading', { level: 1, name: 'Confluence' })).toBeInTheDocument();
  // Image principale : même srcset / sizes que le preload du HTML SEO (back : SeoPages.Hero).
  const img = document.querySelector('.pdp__art img');
  expect(img).toHaveAttribute('src', '/media/artworks/confluence.jpg');
  expect(img).toHaveAttribute('srcset', '/media/artworks/vignettes/confluence-400w-v1.webp 400w, /media/artworks/vignettes/confluence-800w-v1.webp 800w, '
    + '/media/artworks/vignettes/confluence-1200w-v1.webp 1200w, /media/artworks/confluence.jpg 1792w');
  expect(img).toHaveAttribute('sizes', PDP_SIZES);
  expect(img).toHaveAttribute('fetchpriority', 'high');
  expect(actions).toContain('ARTWORKS_FETCH_REQUEST');
  expect(actions).toContain('COLLECTIONS_FETCH_REQUEST');
});

test('œuvre déjà dans le catalogue (venue d’une grille) : aucun appel de plus', () => {
  renderPage([work()]);
  expect(screen.getByRole('heading', { level: 1, name: 'Confluence' })).toBeInTheDocument();
  expect(getArtworkBySlug).not.toHaveBeenCalled();
  expect(actions).not.toContain('ARTWORKS_FETCH_REQUEST');
});

test('404 ou erreur de la route : la fiche retombe sur le catalogue (lu aussitôt)', async () => {
  const d = deferred();
  getArtworkBySlug.mockReturnValue(d.promise);
  renderPage(null);
  await act(async () => { d.reject(Object.assign(new Error('404'), { response: { status: 404 } })); await d.promise.catch(() => {}); });
  expect(actions).toContain('ARTWORKS_FETCH_REQUEST');
  expect(screen.getByText('Chargement de l’œuvre…')).toBeInTheDocument();   // « introuvable » quand le catalogue est lu
});

test('brouillon renvoyé à un administrateur : ignoré, comme avant (la fiche publique ne montre que les œuvres en ligne)', async () => {
  const d = deferred();
  getArtworkBySlug.mockReturnValue(d.promise);
  renderPage(null);
  await act(async () => { d.resolve({ data: work({ isPublished: false }) }); await d.promise; });
  expect(screen.queryByRole('heading', { level: 1, name: 'Confluence' })).not.toBeInTheDocument();
});

test('largeur affichée de la fiche identique au back (SeoPages.PdpSizes, même littéral)', () => {
  expect(PDP_SIZES).toBe('(max-width: 720px) 68vw, (max-width: 1120px) 34vw, (max-width: 1560px) 37vw, 580px');
});

test('polices Google : feuille chargée sans bloquer le rendu (print → all), swap, repli sans JavaScript', () => {
  const html = readFileSync(join(__dirname, '..', '..', '..', 'public', 'index.html'), 'utf8');
  const links = html.match(/<link[^>]*fonts\.googleapis\.com\/css2[^>]*>/g);
  expect(links).toHaveLength(3);
  expect(links.every((l) => l.includes('display=swap'))).toBe(true);
  expect(links[0]).toMatch(/rel="preload" as="style"/);
  expect(links[1]).toMatch(/rel="stylesheet" media="print" onload="this.media='all'"/);
  expect(html).toMatch(/<noscript><link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet" \/><\/noscript>/);
  // Aucune feuille de polices bloquante hors <noscript>.
  const outside = html.replace(/<noscript>[\s\S]*?<\/noscript>/g, '');
  expect(outside).not.toMatch(/<link href="https:\/\/fonts\.googleapis\.com\/css2[^"]*" rel="stylesheet" \/>/);
});
