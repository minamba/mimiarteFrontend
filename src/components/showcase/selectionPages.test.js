/* eslint-disable testing-library/no-node-access */   // cartes et podium repérés par leur classe
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createStore } from 'redux';
import { BestSellersPage, CoupsDeCoeurPage, essayText } from './SelectionPages';
import Navbar from '../Navbar';
import { getBestSellers } from '../../lib/api/artworkApi';
import { resetBestSellers } from '../../lib/hooks/useBestSellers';

// Pages « Nos coups de cœur » et « Best-sellers » (maquette « Sélections », 19/12/2026) et entrée du menu
// qui suit les données : « Best-sellers » avec de vraies ventes, sinon « Coups de cœur ».

jest.mock('../../lib/api/artworkApi', () => ({ getBestSellers: jest.fn() }));
jest.mock('../exhibition/SituationView', () => ({
  ModelRoom: ({ room, wall }) => <span data-testid="piece">{`${room.id}|${wall.id}`}</span>,
  ROOMS: [{ id: 'salon' }, { id: 'chambre' }, { id: 'salle' }],
  WALLS: [{ id: 'ivoire' }, { id: 'sauge' }],
}));

const day = (n) => new Date(Date.UTC(2026, 11, n)).toISOString();
const art = (id, title, extra = {}) => ({
  id, slug: `oeuvre-${id}`, title, collectionId: 8, collectionSlug: 'alluvions', collectionName: 'Alluvions', isPublished: true,
  imagePath: `/media/artworks/${id}.webp`, imageWidth: 1600, imageHeight: 1200, fromPrice: 50 + id, publishedAt: day(id),
  description: `${title} : une première phrase. Une deuxième phrase.`, ...extra,
});
const WORKS = [
  art(1, 'Embouchure', { isFeatured: true }), art(2, 'Le Figuier', { isFeatured: true }), art(3, 'Les Carafes', { isFeatured: true }),
  art(4, 'Confluence'), art(5, 'Étiage'), art(6, 'Brouillon', { isPublished: false, isFeatured: true }),
];

const renderAt = (path, items = WORKS) => render(
  <Provider store={createStore(() => ({
    artwork: { items, loaded: true }, collection: { items: [], loaded: true }, cart: { items: [] },
    auth: { accessToken: null, user: null }, media: { homeImages: {}, preview: {} },
  }))}>
    <MemoryRouter initialEntries={[path]}>
      <Navbar />
      <Routes>
        <Route path="/best-sellers" element={<BestSellersPage />} />
        <Route path="/coups-de-coeur" element={<CoupsDeCoeurPage />} />
      </Routes>
    </MemoryRouter>
  </Provider>,
);
const sales = (artworkIds) => getBestSellers.mockResolvedValue({ data: { ranked: artworkIds.length > 0, artworkIds, periodDays: 90 } });

beforeEach(() => { resetBestSellers(); window.localStorage.clear(); getBestSellers.mockReset(); });

test('coups de cœur : l’œuvre à l’honneur (la plus récente des coups de cœur), puis les autres', async () => {
  sales([]);
  renderAt('/coups-de-coeur');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Nos coups de cœur');
  expect(screen.getByText('3 œuvres choisies par la galerie, pour la lumière, la matière ou le souvenir qu’elles éveillent.')).toBeInTheDocument();
  const feature = within(document.querySelector('.sel__feature'));
  expect(feature.getByRole('heading', { name: 'Les Carafes' })).toBeInTheDocument();
  expect(feature.getByRole('link', { name: 'Découvrir l’œuvre' })).toHaveAttribute('href', '/artworks/oeuvre-3');
  expect(feature.getByTestId('piece')).toHaveTextContent('salon|ivoire');
  fireEvent.click(feature.getByRole('button', { name: 'L’œuvre' }));
  expect(feature.queryByTestId('piece')).not.toBeInTheDocument();
  expect([...document.querySelectorAll('.sel__second h3')].map((h) => h.textContent)).toEqual(['Le Figuier', 'Embouchure']);
  expect(screen.queryByText('Brouillon')).not.toBeInTheDocument();
  // Sans ventes : pas de lien vers les best-sellers, et le menu propose « Coups de cœur ».
  await waitFor(() => expect(getBestSellers).toHaveBeenCalled());
  expect(screen.queryByRole('link', { name: 'Voir les best-sellers' })).not.toBeInTheDocument();
  expect(screen.getAllByRole('link', { name: 'Coups de cœur' })[0]).toHaveAttribute('href', '/coups-de-coeur');
});

test('coups de cœur sans sélection de l’équipe : les plus récentes, présentées honnêtement', () => {
  sales([]);
  renderAt('/coups-de-coeur', WORKS.map((w) => ({ ...w, isFeatured: false })));
  expect(screen.getByText('Les dernières œuvres entrées dans la galerie, en attendant notre prochaine sélection.')).toBeInTheDocument();
  expect(within(document.querySelector('.sel__feature')).getByRole('heading', { name: 'Étiage' })).toBeInTheDocument();
});

test('carte : la pièce n’est chargée qu’au survol ; clic = aperçu avec lien vers la fiche ; Échap ferme', () => {
  sales([]);
  renderAt('/coups-de-coeur');
  const tile = document.querySelector('.sel__second .sel__tile');
  expect(within(tile).queryByTestId('piece')).not.toBeInTheDocument();
  fireEvent.mouseEnter(within(tile).getByRole('button', { name: 'Aperçu de Le Figuier' }));
  expect(within(tile).getByTestId('piece')).toHaveTextContent('chambre|ivoire');
  fireEvent.click(within(tile).getByRole('button', { name: 'Aperçu de Le Figuier' }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByRole('link', { name: 'Voir la fiche' })).toHaveAttribute('href', '/artworks/oeuvre-2');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('best-sellers : uniquement les vraies ventes, autant de places que d’œuvres vendues, podium puis suite', async () => {
  sales([5, 1, 4, 2, 99]);   // 99 : œuvre retirée du site, ignorée
  renderAt('/best-sellers');
  await screen.findByText('Les œuvres les plus commandées ces 90 derniers jours.');
  const podium = [...document.querySelectorAll('.sel__podium h3')].map((h) => h.textContent);
  const rest = [...document.querySelectorAll('.sel__second h3')].map((h) => h.textContent);
  expect(podium).toEqual(['Étiage', 'Embouchure', 'Confluence']);
  expect(rest).toEqual(['Le Figuier']);
  expect([...document.querySelectorAll('.sel__rank')].map((r) => r.textContent.replace(/\s+/g, ' ').trim())).toEqual(['N° 1', 'N° 2', 'N° 3', 'N° 4']);
  expect(screen.getByRole('link', { name: 'Voir les coups de cœur' })).toHaveAttribute('href', '/coups-de-coeur');
  // Avec des ventes, le menu propose « Best-sellers ».
  expect(screen.getAllByRole('link', { name: 'Best-sellers' })[0]).toHaveAttribute('href', '/best-sellers');
});

test('best-sellers avec une ou deux ventes : pas de suite, pas de place inventée', async () => {
  sales([2]);
  renderAt('/best-sellers');
  await screen.findByText('Les œuvres les plus commandées ces 90 derniers jours.');
  expect(document.querySelectorAll('.sel__tile')).toHaveLength(1);
  expect(document.querySelector('.sel__second')).toBeNull();
});

test('best-sellers sans vente (ou classement indisponible) : renvoi vers les coups de cœur', async () => {
  sales([]);
  renderAt('/best-sellers');
  expect(await screen.findByText('3 œuvres choisies par la galerie, pour la lumière, la matière ou le souvenir qu’elles éveillent.')).toBeInTheDocument();
  resetBestSellers();
  getBestSellers.mockRejectedValue(new Error('réseau'));
  renderAt('/best-sellers');
  expect((await screen.findAllByText(/choisies par la galerie/)).length).toBeGreaterThan(0);
});

test('texte de l’œuvre : coupé proprement à la fin d’une phrase', () => {
  const long = `${'Une phrase assez longue pour remplir la place. '.repeat(8)}Fin.`;
  const out = essayText(long, 120);
  expect(out.length).toBeLessThanOrEqual(120);
  expect(out.endsWith('.')).toBe(true);
  expect(essayText('Courte.')).toBe('Courte.');
});

test('à l’honneur (étoile de l’admin) : l’œuvre choisie passe en tête, même si ce n’est pas un coup de cœur', () => {
  sales([]);
  renderAt('/coups-de-coeur', WORKS.map((w) => (w.id === 4 ? { ...w, isHonored: true } : w)));
  expect(within(document.querySelector('.sel__feature')).getByRole('heading', { name: 'Confluence' })).toBeInTheDocument();
  expect([...document.querySelectorAll('.sel__second h3')].map((h) => h.textContent)).toEqual(['Les Carafes', 'Le Figuier', 'Embouchure']);
  expect(screen.getByText('4 œuvres choisies par la galerie, pour la lumière, la matière ou le souvenir qu’elles éveillent.')).toBeInTheDocument();
});

test('à l’honneur : une œuvre en brouillon est ignorée (le coup de cœur le plus récent reprend la tête)', () => {
  sales([]);
  renderAt('/coups-de-coeur', WORKS.map((w) => (w.id === 6 ? { ...w, isHonored: true } : w)));
  expect(within(document.querySelector('.sel__feature')).getByRole('heading', { name: 'Les Carafes' })).toBeInTheDocument();
});
