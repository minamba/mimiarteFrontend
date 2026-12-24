/* eslint-disable testing-library/no-node-access */   // barre et bandeau repérés par leur classe ; CSS lue dans App.css
import fs from 'fs';
import path from 'path';
import { act, fireEvent, render, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createStore } from 'redux';
import ArtworkPage from './ArtworkPage';
import { setSiteMode } from '../../lib/hooks/useSiteMode';

// Téléphone (23/12/2026) : les visiteurs des publicités Meta arrivent sur la fiche ; le bouton « Ajouter au panier »
// était à ≈ 1 400 px. Barre fixe (titre, format choisi, prix, ajout) tant que le bouton de la fiche n'est pas à l'écran ;
// bandeau cookies compact au-dessus d'elle.

jest.mock('../../lib/api/siteModeApi', () => ({ getSiteMode: () => new Promise(() => {}) }));
let mockIndispo = false;   // offre avec orderAvailable: false (même objet à chaque rendu)
let mockFerme;
jest.mock('../../lib/hooks/useArtworkOffer', () => {
  const value = {
    offer: {
      supports: [
        { code: 'papier', label: 'Tirage d’art encadré', description: 'Papier.',
          sizes: [{ code: '30x40', widthCm: 30, heightCm: 40, matAllowed: false }, { code: '45x60', widthCm: 45, heightCm: 60, matAllowed: false }],
          frames: [{ code: 'noir', label: 'Noir' }], mats: [] },
      ],
      prices: [
        { support: 'papier', size: '30x40', frame: 'noir', mat: null, price: 139 },
        { support: 'papier', size: '45x60', frame: 'noir', mat: null, price: 229 },
      ],
      reference: { support: 'papier', size: '30x40', frame: 'noir', mat: null, price: 139 },
    },
    loading: false,
    error: null,
  };
  return () => (mockIndispo ? (mockFerme ??= { ...value, offer: { ...value.offer, orderAvailable: false } }) : value);
});
jest.mock('../exhibition/SituationView', () => ({
  ModelRoom: () => <div data-testid="piece" />,
  ROOMS: [{ id: 'salon' }, { id: 'chambre' }, { id: 'salle' }, { id: 'bureau' }],
  WALLS: [{ id: 'ivoire', label: 'Ivoire', color: '#eee' }],
  dimensionsFor: () => ({ w: 30, h: 40 }),
  matCm: () => 3,
}));
jest.mock('../reviews/ArtworkReviews', () => ({
  __esModule: true, default: () => null, RatingSummaryLink: () => null, useArtworkReviews: () => null,
}));
jest.mock('../ZoomViewer', () => () => null);

const WORK = {
  id: 1, slug: 'le-figuier', title: 'Le Figuier', sortOrder: 1, collectionId: 8, collectionSlug: 'alluvions', collectionName: 'Alluvions',
  isPublished: true, imagePath: '/media/artworks/le-figuier.webp', imageWidth: 1500, imageHeight: 2000, description: 'Un figuier.',
};

let actions;
const renderPage = () => {
  actions = [];
  const state = {
    auth: { accessToken: null, user: null },
    artwork: { items: [WORK], loaded: true },
    collection: { items: [{ id: 8, slug: 'alluvions', name: 'Alluvions' }], loaded: true },
    cart: { items: [] },
  };
  const store = createStore((s = state, a) => { if (a.type === 'CART_ADD') actions.push(a); return s; });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/artworks/le-figuier']}><Routes><Route path="/artworks/:slug" element={<ArtworkPage />} /></Routes></MemoryRouter>
    </Provider>,
  );
};

// IntersectionObserver simulé : on dit nous-mêmes si le bouton de la fiche est à l'écran.
let observers;
// (useReveal observe aussi les sections animées : seul l'observateur du bouton de la fiche est piloté ici.)
const ctaObservers = () => observers.filter((o) => o.el?.classList.contains('pdp__cta'));
const ctaOnScreen = (visible) => act(() => ctaObservers().forEach((o) => o.cb([{ isIntersecting: visible, target: o.el }])));
beforeEach(() => {
  setSiteMode({ mode: 'ouvert', canBuy: true });
  window.localStorage.clear();
  observers = [];
  mockIndispo = false;
  window.IntersectionObserver = class {
    constructor(cb) { this.cb = cb; observers.push(this); }
    observe(el) { this.el = el; }
    unobserve() {}
    disconnect() { observers = observers.filter((o) => o !== this); }
  };
});
afterEach(() => { delete window.IntersectionObserver; });

const bar = () => document.querySelector('.pdp__buybar');

test('arrivée sur la fiche, bouton hors écran : barre avec titre, format choisi et prix ; même ajout au panier', () => {
  renderPage();
  expect(ctaObservers()).toHaveLength(1);   // c'est bien le bouton de la fiche qui est observé
  expect(bar()).toBeNull();                           // rien tant que l'on ne sait pas
  ctaOnScreen(false);
  const b = within(bar());
  expect(b.getByText('Le Figuier')).toBeInTheDocument();
  expect(bar()).toHaveTextContent(/30\s*×\s*40/);
  expect(bar()).toHaveTextContent(/139/);
  expect(document.body).toHaveClass('has-buybar');

  // Format changé dans la fiche : la barre suit (format et prix).
  fireEvent.click(within(document.querySelector('.pdp__info')).getByRole('button', { name: /45\s*×\s*60/ }));
  expect(bar()).toHaveTextContent(/229/);

  fireEvent.click(b.getByRole('button', { name: 'Ajouter au panier' }));
  expect(actions).toHaveLength(1);
  expect(actions[0].payload.item).toMatchObject({ slug: 'le-figuier', unitPrice: 229, options: { support: 'papier', size: '45x60', frame: 'noir' } });
  expect(within(bar()).getByRole('link', { name: 'Voir le panier' })).toHaveAttribute('href', '/cart');
});

test('bouton de la fiche à l’écran : pas de barre (pas de doublon), classe retirée', () => {
  renderPage();
  ctaOnScreen(false);
  expect(bar()).not.toBeNull();
  ctaOnScreen(true);
  expect(bar()).toBeNull();
  expect(document.body).not.toHaveClass('has-buybar');
});

// Remarque d'Omar (23/12) : la barre recouvrait le guide des tailles et le plein écran des vues.
test('guide des tailles ouvert : pas de barre par-dessus ; elle revient à la fermeture', () => {
  renderPage();
  ctaOnScreen(false);
  expect(bar()).not.toBeNull();
  fireEvent.click(within(document.querySelector('.pdp__info')).getByRole('button', { name: 'Guide des tailles' }));
  expect(document.querySelector('.pdp__modal')).not.toBeNull();
  expect(bar()).toBeNull();
  expect(document.body).not.toHaveClass('has-buybar');
  fireEvent.click(document.querySelector('.pdp__modal'));   // clic sur le fond = fermer
  expect(document.querySelector('.pdp__modal')).toBeNull();
  expect(bar()).not.toBeNull();
});

test('plein écran ouvert (œuvre ou autre vue) : pas de barre par-dessus', () => {
  renderPage();
  ctaOnScreen(false);
  fireEvent.click(document.querySelector('.pdp__zoom'));
  expect(bar()).toBeNull();
});

test('commande indisponible (orderAvailable false) : message dans la barre, bouton grisé, prix affiché, barre plus haute', () => {
  mockIndispo = true;
  const { unmount } = renderPage();
  ctaOnScreen(false);
  expect(within(bar()).getByText('Commande momentanément indisponible, réessayez dans quelques minutes.')).toBeInTheDocument();
  expect(within(bar()).getByRole('button', { name: 'Ajouter au panier' })).toBeDisabled();
  expect(bar()).toHaveTextContent(/139/);
  expect(document.body).toHaveClass('has-buybar-indispo');
  unmount();
  expect(document.body).not.toHaveClass('has-buybar-indispo');
});

test('boutique fermée (vacances) : bouton de la barre grisé comme celui de la fiche', () => {
  setSiteMode({ mode: 'vacances', canBuy: false });
  renderPage();
  ctaOnScreen(false);
  expect(within(bar()).getByRole('button', { name: 'Ajouter au panier' })).toBeDisabled();
});

test('sans IntersectionObserver : fiche telle quelle, pas de barre', () => {
  delete window.IntersectionObserver;
  renderPage();
  expect(bar()).toBeNull();
});

// Garde du CSS (jsdom n'applique pas les media queries) : règles lues dans App.css.
// Fins de ligne ramenées à LF : sous Windows (core.autocrlf), la copie de travail est en CRLF.
const css = fs.readFileSync(path.join(__dirname, '..', '..', 'App.css'), 'utf8').replace(/\r\n/g, '\n');
const block = (start) => {
  const i = css.indexOf(start);
  expect(i).toBeGreaterThan(-1);
  let depth = 0;
  for (let j = css.indexOf('{', i); j < css.length; j += 1) {
    if (css[j] === '{') depth += 1;
    if (css[j] === '}') { depth -= 1; if (depth === 0) return css.slice(i, j + 1); }
  }
  return '';
};

test('CSS : barre seulement sur téléphone et tablette, jamais sur ordinateur', () => {
  expect(css).toMatch(/\.pdp__buybar \{ display: none; \}/);
  const mobile = block('@media (max-width: 860px) {\n  .pdp__buybar {');
  expect(mobile).toMatch(/position: fixed;/);
  // Sous les fenêtres de la fiche (plein écran .pdp__lightbox, guide .pdp__modal) et sous le bandeau cookies.
  const z = (sel) => Number((block(sel).match(/z-index: (\d+)/) || [])[1]);
  const barZ = Number(mobile.match(/\.pdp__buybar \{[^}]*z-index: (\d+)/)[1]);
  expect(barZ).toBeLessThan(z('.pdp__lightbox {'));
  expect(barZ).toBeLessThan(z('.pdp__modal {'));
  expect(barZ).toBeLessThan(z('.cookies {'));
  expect(mobile).toMatch(/body\.has-buybar \.cookies \{ bottom: calc\(var\(--buybar-h\)/);
});

test('CSS : bandeau cookies du téléphone ≤ 25 % de l’écran, en bas, « Refuser » et « Accepter » côte à côte', () => {
  const mobile = block('@media (max-width: 600px) {\n  .cookies {');
  expect(mobile).toMatch(/max-height: 25vh; max-height: 25dvh;/);
  expect(mobile).toMatch(/bottom: 0;/);
  expect(mobile).toMatch(/\.cookies__actions \{ grid-template-columns: 1fr 1fr;/);
  // Interligne serré sur le bloc du message (pas seulement sur le texte en ligne) : « En savoir plus » visible à 360 × 640.
  expect(mobile).toMatch(/\.cookies__msg \{[^}]*line-height: 1\.4;/);
  // Plus de règle qui empile les deux boutons sur téléphone (ancienne version : 1fr, bandeau ≈ moitié de l'écran).
  expect(css).not.toMatch(/@media \(max-width: 480px\) \{\s*\.cookies/);
});
