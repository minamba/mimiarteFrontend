import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createStore } from 'redux';
import Hero from './Hero';
import FeaturedCollection from './FeaturedCollection';


// Signalement de l'utilisateur (20/12/2026) : au rechargement, l'image par défaut apparaissait ~1 s avant celle de
// l'admin. Désormais : aucune image tant que l'on ne sait pas laquelle afficher ; le visuel par défaut ne sert que
// sans image choisie ou si l'Api ne répond pas.

const HERO = { key: 'hero', imagePath: '/media/home/abc.webp', framing: null };
const renderWith = (ui, media, collection = { items: [], loaded: true }) => render(
  <Provider store={createStore(() => ({ media: { homeImages: {}, preview: {}, loaded: false, error: null, ...media }, collection }))}>
    <MemoryRouter>{ui}</MemoryRouter>
  </Provider>,
);
const heroImg = (container) => container.querySelector('img.hero__bg');   // eslint-disable-line testing-library/no-node-access

test('hero : réponse de l’Api pas encore reçue → aucune image (ni par défaut), titre déjà là', () => {
  const { container } = renderWith(<Hero />, {});
  expect(heroImg(container)).toBeNull();
  expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
});

test('hero : image de l’admin connue → c’est elle, jamais le visuel par défaut ; fondu une fois chargée', () => {
  const { container } = renderWith(<Hero />, { loaded: true, homeImages: { hero: HERO } });
  const img = heroImg(container);
  expect(img.getAttribute('src')).toMatch(/\/media\/home\/abc\.webp$/);
  expect(img).not.toHaveClass('is-loaded');
  fireEvent.load(img);
  expect(heroImg(container)).toHaveClass('is-loaded');
});

test('hero : aucune image choisie, ou Api en échec → visuel par défaut', () => {
  const { container, unmount } = renderWith(<Hero />, { loaded: true });
  expect(heroImg(container).getAttribute('src')).toMatch(/hero5/);
  unmount();
  const view = renderWith(<Hero />, { error: 'réseau' });
  expect(heroImg(view.container).getAttribute('src')).toMatch(/hero5/);
});

test('collection à la une : rien tant que l’image ou la vitrine ne sont pas connues, puis le bon contenu', () => {
  const { unmount } = renderWith(<FeaturedCollection />, { loaded: true }, { items: [], loaded: false });
  expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  unmount();
  renderWith(<FeaturedCollection />, { loaded: true },
    { items: [{ id: 2, name: 'Horizons', slug: 'horizons', description: 'Des paysages.', isShowcase: true }], loaded: true });
  expect(screen.getByRole('heading', { name: 'Horizons' })).toBeInTheDocument();
});

// 24/12/2026 : plus de visuel promo à la place du héros : le héros ne lit plus aucune promotion.
test('hero : aucune lecture des promotions, le héros normal s’affiche toujours', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, 'Hero.js'), 'utf8');
  expect(src).not.toMatch(/PromoHero|usePromotions/);
});
