/* eslint-disable testing-library/no-node-access */   // galerie et sections repérées par leur classe
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createStore } from 'redux';
import ArtworkPage, { VIEWS } from './ArtworkPage';
import { setSiteMode } from '../../lib/hooks/useSiteMode';

// Fiche œuvre d'après la maquette « Fiche produit » (19/12/2026) : options en boutons, guide des tailles,
// histoire de l'œuvre, « L'œuvre chez vous », matériaux, avis gardés, exposition, même collection.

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
  ModelRoom: ({ room, wall, format, floating }) => <div data-testid="piece" data-floating={String(Boolean(floating))}>{`${room.id}|${wall.id}|${format.label}`}</div>,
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

const art = (id, slug, title, sortOrder, collectionId = 8) => ({
  id, slug, title, sortOrder, collectionId, collectionSlug: 'alluvions', collectionName: 'Alluvions', isPublished: true,
  imagePath: `/media/artworks/${slug}.webp`, imageWidth: 1500, imageHeight: 2000, fromPrice: 39 + id,
  description: 'Deux eaux se rejoignent sans se confondre. À leur rencontre, le courant se brise.\nSur les rives, un liseré sombre.',
});
const WORKS = [
  art(1, 'confluence', 'Confluence', 2), art(2, 'embouchure', 'Embouchure', 1), art(3, 'bras-mort', 'Bras mort', 3),
  art(4, 'etiage', 'Étiage', 4), art(5, 'ridules', 'Ridules', 5), art(6, 'crue', 'Crue', 6),
  art(7, 'ailleurs', 'Ailleurs', 1, 9),
];

let actions;
const renderPage = (slug = 'confluence') => {
  actions = [];
  const state = {
    auth: { accessToken: null, user: null },
    artwork: { items: WORKS, loaded: true },
    collection: { items: [{ id: 8, slug: 'alluvions', name: 'Alluvions' }], loaded: true },
    cart: { items: [] },
  };
  const store = createStore((s = state, a) => { if (a.type === 'CART_ADD') actions.push(a); return s; });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/artworks/${slug}?support=papier&size=30x40&frame=noir`]}><Routes><Route path="/artworks/:slug" element={<ArtworkPage />} /></Routes></MemoryRouter>
    </Provider>,
  );
};
const offer = () => within(document.querySelector('.pdp__info'));
const price = () => document.querySelector('.pdp__price').textContent;

beforeEach(() => { setSiteMode({ mode: 'ouvert', canBuy: true }); window.localStorage.clear(); });

test('en-tête : collection, titre, prix de la version de base, première phrase, avis gardés', () => {
  renderPage();
  expect(screen.getByRole('heading', { level: 1, name: 'Confluence' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Collection Alluvions' })).toHaveAttribute('href', '/collections/alluvions');
  expect(price()).toMatch(/139/);
  expect(document.querySelector('.pdp__lead')).toHaveTextContent('Deux eaux se rejoignent sans se confondre.');
  expect(screen.getByText('note-moyenne')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Avis sur cette œuvre' })).toBeInTheDocument();
});

test('options en boutons : support, dimensions, encadrement ; la toile a un « Encadrement flottant »', () => {
  renderPage();
  expect(offer().getByRole('button', { name: /Tirage d’art encadré/ })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(offer().getByRole('button', { name: '45 × 60 cm' }));
  expect(price()).toMatch(/229/);
  fireEvent.click(offer().getByRole('button', { name: /Chêne naturel/ }));
  expect(price()).toMatch(/239/);
  expect(offer().getByRole('heading', { name: 'Encadrement' })).toBeInTheDocument();

  fireEvent.click(offer().getByRole('button', { name: /Toile/ }));
  expect(offer().getByRole('heading', { name: 'Encadrement flottant' })).toBeInTheDocument();
  expect(offer().getByRole('button', { name: /Sans cadre/ })).toHaveAttribute('aria-pressed', 'true');   // le chêne n'existe pas en toile
  expect(price()).toMatch(/109/);
  expect(offer().queryByRole('button', { name: '45 × 60 cm' })).not.toBeInTheDocument();
});

test('toile en cadre flottant : joint creux dans l’aperçu et dans « L’œuvre chez vous », pas sur papier ni sans cadre', () => {
  renderPage();
  const frame = () => document.querySelector('.pdp__frame');
  const sim = () => document.querySelector('.pdp__mock [data-testid="piece"]');
  expect(frame()).not.toHaveClass('is-floating');   // papier, cadre noir : cadre classique
  expect(sim()).toHaveAttribute('data-floating', 'false');
  fireEvent.click(offer().getByRole('button', { name: /Toile/ }));   // le cadre noir existe en toile : gardé, il devient flottant
  expect(frame()).toHaveClass('is-floating', 'pdp__frame--black');
  expect(frame().style.getPropertyValue('--cx')).toMatch(/%$/);
  expect(sim()).toHaveAttribute('data-floating', 'true');
  expect(price()).toMatch(/189/);   // le prix ne change pas avec le dessin
  fireEvent.click(offer().getByRole('button', { name: /Sans cadre/ }));
  expect(frame()).not.toHaveClass('is-floating');
  expect(sim()).toHaveAttribute('data-floating', 'false');
});

test('passe-partout : proposé sur le format qui le permet, avec son supplément', () => {
  renderPage();
  const mat = screen.getByRole('checkbox');
  expect(mat.closest('label')).toHaveTextContent('(+10 €)');
  fireEvent.click(mat);
  expect(price()).toMatch(/149/);
  fireEvent.click(offer().getByRole('button', { name: '45 × 60 cm' }));
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
});

test('guide des tailles : chaque format, choix d’un format, fermeture', () => {
  renderPage();
  fireEvent.click(screen.getByRole('button', { name: 'Guide des tailles' }));
  const guide = within(screen.getByRole('dialog', { name: 'Guide des tailles' }));
  expect(guide.getAllByRole('listitem')).toHaveLength(2);
  expect(guide.getByRole('button', { name: 'Sélectionné' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(guide.getByRole('button', { name: 'Choisir' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(price()).toMatch(/229/);
});

test('ajout au panier : le choix exact et son prix', () => {
  renderPage();
  fireEvent.click(offer().getByRole('button', { name: /Toile/ }));
  fireEvent.click(screen.getByRole('button', { name: /Ajouter au panier/ }));
  expect(actions).toHaveLength(1);
  expect(actions[0].payload.item).toMatchObject({
    slug: 'confluence', unitPrice: 189, options: { support: 'toile', size: '30x40', frame: 'noir', mat: null },   // le cadre noir existe aussi en toile : gardé
  });
  expect(screen.getByRole('status')).toHaveTextContent('Ajouté à votre panier.');
});

test('galerie : 5 vues, flèches précédente / suivante en boucle, pièces à la couleur du mur choisie', () => {
  renderPage();
  const active = () => document.querySelector('.pdp__thumb.is-active').getAttribute('aria-label');
  expect(document.querySelectorAll('.pdp__thumb')).toHaveLength(VIEWS.length);
  expect(active()).toBe('L’œuvre');
  fireEvent.click(screen.getByRole('button', { name: 'Image précédente' }));
  expect(active()).toBe('Dans un bureau');
  fireEvent.click(screen.getByRole('button', { name: 'Image suivante' }));
  fireEvent.click(screen.getByRole('button', { name: 'Image suivante' }));
  expect(active()).toBe('Détail de la matière');
  fireEvent.click(screen.getByRole('button', { name: 'Bleu nuit' }));
  expect(screen.getAllByTestId('piece').every((p) => p.textContent.includes('|nuit|'))).toBe(true);
});

test('l’œuvre chez vous : pièce choisie, à la taille choisie (mêmes boutons de dimensions que l’offre)', () => {
  renderPage();
  const sim = within(document.querySelector('.pdp__sim'));
  expect(sim.getByTestId('piece')).toHaveTextContent('salon|ivoire|30 × 40 cm');
  fireEvent.click(sim.getByRole('button', { name: 'Salle à manger' }));
  fireEvent.click(sim.getByRole('button', { name: '45 × 60 cm' }));
  expect(sim.getByTestId('piece')).toHaveTextContent('salle|ivoire|45 × 60 cm');
  expect(price()).toMatch(/229/);
  expect(sim.getByText('Tirage d’art encadré · 45 × 60 cm · Noir')).toBeInTheDocument();
});

test('histoire (sans la phrase déjà affichée), matériaux, exposition et même collection', () => {
  renderPage();
  const story = within(document.querySelector('.pdp__story'));
  expect(story.queryByText(/Deux eaux se rejoignent/)).not.toBeInTheDocument();
  expect(story.getByText('À leur rencontre, le courant se brise.')).toBeInTheDocument();
  expect(story.getByText('Sur les rives, un liseré sombre.')).toBeInTheDocument();
  expect(story.getByRole('link', { name: 'Découvrir la collection Alluvions' })).toHaveAttribute('href', '/collections/alluvions');

  const facts = within(document.querySelector('.pdp__facts'));
  expect(facts.getByText('Toile 340 g tendue sur châssis.')).toBeInTheDocument();
  expect(facts.getByRole('link', { name: 'Conditions de vente' })).toHaveAttribute('href', '/legal/cgv');
  expect(facts.getByRole('link', { name: 'Lire les avis des clients Mimiarte' })).toHaveAttribute('href', '/avis');

  expect(screen.getByRole('link', { name: 'Entrer dans l’exposition' })).toHaveAttribute('href', '/expositions/alluvions');

  // Même collection : les autres œuvres publiées, dans l'ordre de l'admin, 4 au plus, jamais l'œuvre affichée.
  const related = within(document.querySelector('.pdp__related'));
  expect(related.getAllByRole('listitem').map((li) => li.querySelector('strong').textContent))
    .toEqual(['Embouchure', 'Bras mort', 'Étiage', 'Ridules']);
});
