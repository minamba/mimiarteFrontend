/* eslint-disable testing-library/no-node-access */   // blocs repérés par leur classe (haut de page, une œuvre par bloc)
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createStore } from 'redux';
import CollectionPage from './CollectionPage';
import { useOverlayNavRequested } from '../lib/hooks/useOverlayNav';

// Page d'une collection d'après la maquette « Alluvions » (18/12/2026) : haut de page où défilent les œuvres,
// une œuvre par écran, panneau « Les N œuvres », loupe, cœur = favoris du site, menu transparent sur le haut de page.

jest.mock('../lib/api/siteModeApi', () => ({ getSiteMode: () => new Promise(() => {}) }));
jest.mock('./ZoomViewer', () => ({ title, actions, onClose }) => (
  <div data-testid="loupe"><span>{title}</span>{actions}<button type="button" onClick={onClose}>fermer-loupe</button></div>
));

const art = (id, slug, title, fromPrice, sortOrder) => ({
  id, slug, title, collectionId: 1, imagePath: `/media/artworks/${slug}.webp`, imageWidth: 1600, imageHeight: 1200,
  isPublished: true, fromPrice, sortOrder, description: `${title} : première phrase. Deuxième phrase.`,
});
const WORKS = [art(1, 'embouchure', 'Embouchure', 109, 1), art(2, 'confluence', 'Confluence', 109, 2), art(3, 'bras-mort', 'Bras mort', 39, 3)];
const COLLECTION = { id: 1, slug: 'alluvions', name: 'Alluvions', fromPrice: 39, description: 'Alluvions raconte ce que l’eau laisse derrière elle.' };

const makeStore = (works = WORKS, collections = [COLLECTION]) => createStore((state = {
  auth: { accessToken: null, user: null },
  artwork: { items: works, loaded: true, loading: false },
  collection: { items: collections, loaded: true, loading: false },
  cart: { items: [] },
  account: { loaded: true, loading: false, data: null },
}) => state);

let navOverlay;
const NavProbe = () => { navOverlay = useOverlayNavRequested(); return null; };
const renderPage = (path = '/collections/alluvions', store = makeStore()) => render(
  <Provider store={store}>
    <MemoryRouter initialEntries={[path]}>
      <NavProbe />
      <Routes><Route path="/collections/:slug" element={<CollectionPage />} /></Routes>
    </MemoryRouter>
  </Provider>,
);
const press = (key) => fireEvent.keyDown(document, { key });

beforeEach(() => { window.localStorage.clear(); window.scrollTo = jest.fn(); Element.prototype.scrollIntoView = jest.fn(); });

test('haut de page : nom, accroche, texte de l’admin, nombre d’œuvres (sans prix), exposition et compteur', () => {
  renderPage();
  expect(screen.getByRole('heading', { level: 1, name: 'Alluvions' })).toBeInTheDocument();
  expect(screen.getByText('Alluvions raconte ce que l’eau laisse derrière elle.')).toBeInTheDocument();
  expect(document.querySelector('.chero__meta')).toHaveTextContent('3 œuvres');
  expect(document.querySelector('.chero__meta')).not.toHaveTextContent(/À partir de|Tirages/);
  screen.getAllByRole('link', { name: /Entrer dans l’exposition/ }).forEach((a) => expect(a).toHaveAttribute('href', '/expositions/alluvions'));   // haut de page + bas de page
  expect(screen.getAllByRole('button', { name: /Les 3 œuvres/ }).length).toBeGreaterThan(0);
  const count = document.querySelector('.chero__count');
  expect(count).toHaveTextContent('01');
  expect(count).toHaveTextContent('03');
  expect(navOverlay).toBe(true);   // menu transparent sur le haut de page
});

test('défilement des œuvres : flèches à l’écran et au clavier, dans l’ordre de l’admin, en boucle', () => {
  renderPage();
  const caption = () => document.querySelector('.chero__caption span').textContent;
  expect(caption()).toBe('Embouchure');
  fireEvent.click(screen.getAllByRole('button', { name: 'Œuvre suivante' })[0]);
  expect(caption()).toBe('Confluence');
  press('ArrowRight');
  expect(caption()).toBe('Bras mort');
  press('ArrowRight');
  expect(caption()).toBe('Embouchure');   // boucle
  press('ArrowLeft');
  expect(caption()).toBe('Bras mort');
});

test('une œuvre par bloc : titre, première phrase, prix du serveur, fiche dans le même onglet', () => {
  renderPage();
  const blocks = document.querySelectorAll('.cwork');
  expect(blocks).toHaveLength(3);
  const first = within(blocks[0]);
  expect(first.getByRole('heading', { level: 3, name: 'Embouchure' })).toBeInTheDocument();
  expect(first.getByText('Embouchure : première phrase.')).toBeInTheDocument();
  expect(first.getByText('À partir de 109 €')).toBeInTheDocument();
  const link = first.getByRole('link', { name: 'Voir la fiche de l’œuvre' });
  expect(link).toHaveAttribute('href', '/artworks/embouchure');
  expect(link).not.toHaveAttribute('target');
  expect(within(blocks[2]).getByText('À partir de 39 €')).toBeInTheDocument();
});

test('cœur : ajoute aux favoris du site (page Favoris), partagé entre le bloc et le panneau', () => {
  renderPage();
  const heart = within(document.querySelectorAll('.cwork')[1]).getByRole('button', { name: /Ajouter aux favoris · Confluence/ });
  fireEvent.click(heart);
  expect(JSON.parse(window.localStorage.getItem('mimiarte.favoris'))).toEqual(['confluence']);
  expect(heart).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getAllByRole('button', { name: /Les 3 œuvres/ })[0]);
  const salon = within(screen.getByRole('dialog'));
  expect(salon.getByRole('button', { name: /Retirer des favoris · Confluence/ })).toHaveAttribute('aria-pressed', 'true');
});

test('panneau « Les N œuvres » : toutes les œuvres avec leur prix ; un clic ferme et mène à l’œuvre ; Échap ferme', () => {
  renderPage();
  fireEvent.click(screen.getAllByRole('button', { name: /Les 3 œuvres/ })[0]);
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getAllByRole('listitem')).toHaveLength(3);
  expect(within(dialog).getByText('À partir de 39 €')).toBeInTheDocument();
  expect(document.body.style.overflow).toBe('hidden');
  jest.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => { cb(); return 0; });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Découvrir Bras mort' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  expect(Element.prototype.scrollIntoView.mock.instances.at(-1).id).toBe('oeuvre-bras-mort');
  window.requestAnimationFrame.mockRestore();

  fireEvent.click(screen.getAllByRole('button', { name: /Les 3 œuvres/ })[0]);
  press('Escape');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(document.body.style.overflow).toBe('');
});

test('loupe : un clic sur l’œuvre l’agrandit ; flèches précédente / suivante (boutons et clavier)', () => {
  renderPage();
  fireEvent.click(within(document.querySelectorAll('.cwork')[2]).getByRole('button', { name: 'Agrandir Bras mort' }));
  const loupe = () => screen.getByTestId('loupe');
  expect(loupe()).toHaveTextContent('Bras mort');
  press('ArrowRight');
  expect(loupe()).toHaveTextContent('Embouchure');
  fireEvent.click(within(loupe()).getByRole('button', { name: 'Œuvre précédente' }));
  expect(loupe()).toHaveTextContent('Bras mort');
  // Tant que la loupe est ouverte, le clavier ne fait pas défiler le haut de page.
  expect(document.querySelector('.chero__caption span').textContent).toBe('Embouchure');
  fireEvent.click(screen.getByText('fermer-loupe'));
  expect(screen.queryByTestId('loupe')).not.toBeInTheDocument();
});

test('collection sans œuvre publiée : couverture seule, pas de compteur ni de panneau, message d’attente', () => {
  renderPage('/collections/alluvions', makeStore([]));
  expect(document.querySelector('.chero__count')).toBeNull();
  expect(screen.queryByRole('button', { name: /Les \d+ œuvres/ })).not.toBeInTheDocument();
  expect(screen.getByText('Les œuvres de cette collection arrivent très bientôt.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Entrer dans l’exposition/ })).toBeInTheDocument();
});

test('collection introuvable : le menu reste normal (pas de transparence sur une page sans visuel)', () => {
  renderPage('/collections/inconnue');
  expect(screen.getByText('Collection introuvable')).toBeInTheDocument();
  expect(navOverlay).toBe(false);
});

// B014 + B015 (24/12/2026) : bannière de la collection sur téléphone. Le cadrage MOBILE de l'œuvre (imageFraming.mobile)
// est posé en variables lues par la seule règle mobile ; sizes = largeur réellement affichée en « cover » sur mobile.
const thumbs = (slug) => [400, 800, 1200].map((w) => ({ url: `/media/artworks/${slug}-${w}w-v1.webp`, width: w }));
test('bannière : cadrage mobile de l’œuvre en variables et sizes « cover » pour une œuvre 2:1 ; sans cadrage, aucun style', () => {
  const pin = { ...art(1, 'pin', 'Pin', 109, 1), imageWidth: 2400, imageHeight: 1200, imageThumbnails: thumbs('pin'),
    imageFraming: { desktop: { x: 50, y: 50, zoom: 1 }, mobile: { x: 5, y: 50, zoom: 1 } } };
  const nu = { ...art(2, 'nu', 'Nu', 109, 2), imageThumbnails: thumbs('nu') };
  renderPage('/collections/alluvions', makeStore([pin, nu]));
  const slide = document.querySelector('img.chero__slide.is-on');
  expect(slide.style.getPropertyValue('--chero-mx')).toBe('5%');
  expect(slide.style.getPropertyValue('--chero-my')).toBe('50%');
  expect(slide).toHaveAttribute('sizes', '(max-width: 750px) max(100vw, 200vh), 100vw');
  expect(slide.style.objectPosition).toBe('');   // ordinateur : la règle CSS (center 42 %) n'est pas écrasée
  fireEvent.click(screen.getAllByRole('button', { name: 'Œuvre suivante' })[0]);
  const next = document.querySelector('img.chero__slide.is-loading');
  expect(next).not.toHaveAttribute('style');
  expect(next).toHaveAttribute('sizes', '(max-width: 750px) max(100vw, 133vh), 100vw');   // 1600 × 1200
});

test('bannière : règle CSS mobile seulement, juste après la règle de .chero__slide (ordinateur inchangé)', () => {
  const { HERO_SLIDE_MOBILE_CSS } = jest.requireActual('./collection/heroSlide');
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'App.css'), 'utf8').replace(/\r\n/g, '\n');
  const base = '.chero__slide { object-fit: cover; object-position: center 42%; }\n';
  const at = css.indexOf(base);
  expect(at).toBeGreaterThan(-1);
  const after = css.slice(at + base.length);
  expect(after.replace(/^\/\*[^\n]*\*\/\n/, '').startsWith(HERO_SLIDE_MOBILE_CSS)).toBe(true);
  expect(css.split('--chero-m').length - 1).toBe(2);   // lues une seule fois, dans la règle mobile
});
