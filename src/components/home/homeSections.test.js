import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createStore } from 'redux';
import { SelectionSection, ArtAtHome, VisitBanner, CraftSection, ROOMS } from './HomeSections';
import Footer from '../Footer';

// Accueil d'après la maquette « Accueil » (19/12/2026) : La sélection Mimiarte (4 œuvres les plus récentes),
// L'art chez vous, Entrez dans la galerie, Notre savoir-faire, et le pied de page du site.

jest.mock('../../lib/analytics/consent', () => ({ openCookieSettings: jest.fn() }));
jest.mock('../../lib/hooks/useBestSellers', () => ({ __esModule: true, default: () => null, hasSales: () => false }));

const day = (n) => new Date(Date.UTC(2026, 11, n)).toISOString();
const art = (id, slug, title, publishedAt, fromPrice, w = 1600, h = 1200) => ({
  id, slug, title, publishedAt, fromPrice, isPublished: true, imagePath: `/media/artworks/${slug}.webp`,
  imageWidth: w, imageHeight: h, collectionSlug: 'alluvions', collectionName: 'Alluvions',
});
const WORKS = [
  art(1, 'ancienne', 'Ancienne', day(1), 59),
  art(2, 'le-figuier', 'Le Figuier', day(15), 39, 1200, 1600),   // portrait
  art(3, 'les-carafes', 'Les Carafes', day(16), 109),
  art(4, 'accalmie', 'Accalmie', day(17), 69),
  art(5, 'le-citronnier', 'Le Citronnier', day(18), null),          // rien à vendre : pas de prix
  { ...art(6, 'brouillon', 'Brouillon', day(19), 49), isPublished: false },
];

const renderWith = (ui, items = WORKS) => render(
  <Provider store={createStore(() => ({ artwork: { items, loaded: true } }))}><MemoryRouter>{ui}</MemoryRouter></Provider>,
);

beforeEach(() => window.localStorage.clear());

test('la sélection : les 4 œuvres publiées les plus récentes, prix du serveur, lien vers les nouveautés', () => {
  renderWith(<SelectionSection />);
  const titles = screen.getAllByRole('listitem').map((li) => within(li).getByRole('link').textContent);
  expect(titles).toHaveLength(4);
  expect(titles.join(' | ')).toMatch(/^Le Citronnier.*\| Accalmie.*\| Les Carafes.*\| Le Figuier/);
  expect(screen.queryByText(/Ancienne|Brouillon/)).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Accalmie/ })).toHaveAttribute('href', '/artworks/accalmie');
  expect(screen.getByText('À partir de 69 €')).toBeInTheDocument();
  expect(within(screen.getAllByRole('listitem')[0]).queryByText(/À partir de/)).not.toBeInTheDocument();   // Le Citronnier
  expect(screen.getByRole('link', { name: 'Voir les nouveautés' })).toHaveAttribute('href', '/new');
});

test('la sélection : le cœur ajoute aux favoris du site', () => {
  renderWith(<SelectionSection />);
  fireEvent.click(screen.getByRole('button', { name: /Ajouter aux favoris · Accalmie/ }));
  expect(JSON.parse(window.localStorage.getItem('mimiarte.favoris'))).toEqual(['accalmie']);
  expect(screen.getByRole('button', { name: /Retirer des favoris · Accalmie/ })).toHaveAttribute('aria-pressed', 'true');
});

test('sans œuvre publiée : ni sélection ni « L’art chez vous »', () => {
  const { container } = renderWith(<><SelectionSection /><ArtAtHome /></>, []);
  expect(container).toBeEmptyDOMElement();
});

test('l’art chez vous : 4 couleurs de mur, une œuvre paysage accrochée au départ, puis celle qu’on choisit', () => {
  renderWith(<ArtAtHome />);
  const hanging = () => screen.getAllByRole('img').find((i) => i.classList.contains('hhome__hanging'));   // eslint-disable-line testing-library/no-node-access
  // Au départ : la première œuvre paysage de la sélection (Le Citronnier), pas le Figuier (portrait).
  expect(hanging()).toHaveAttribute('alt', 'Le Citronnier');
  expect(screen.getByRole('link', { name: 'Découvrir Le Citronnier' })).toHaveAttribute('href', '/artworks/le-citronnier');

  const walls = within(screen.getByRole('group', { name: 'Couleur du mur' })).getAllByRole('button');
  expect(walls).toHaveLength(ROOMS.length);
  expect(walls[0]).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Mur nuit' }));
  expect(screen.getByRole('button', { name: 'Mur nuit' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('Mur nuit', { selector: 'span' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Essayer Le Figuier' }));
  expect(hanging()).toHaveAttribute('alt', 'Le Figuier');
  expect(screen.getByRole('link', { name: 'Découvrir Le Figuier' })).toHaveAttribute('href', '/artworks/le-figuier');
});

test('entrez dans la galerie et savoir-faire : liens et textes', () => {
  renderWith(<><VisitBanner /><CraftSection /></>);
  expect(screen.getByRole('link', { name: 'Choisir une exposition' })).toHaveAttribute('href', '/expositions');
  expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent))
    .toEqual(['Papier beaux-arts', 'Toile et encadrement', 'De l’atelier à chez vous']);
});

test('pied de page : 3 colonnes de liens, CGV et « Gérer les cookies » toujours présents', () => {
  renderWith(<Footer />);
  expect(screen.getAllByRole('navigation').map((n) => n.getAttribute('aria-label'))).toEqual(['La galerie', 'Votre visite', 'Informations']);
  expect(screen.getByRole('link', { name: 'Conditions de vente' })).toHaveAttribute('href', '/legal/cgv');
  expect(screen.getByRole('link', { name: 'Mentions légales' })).toHaveAttribute('href', '/legal/mentions-legales');
  expect(screen.getByRole('link', { name: 'Confidentialité' })).toHaveAttribute('href', '/legal/confidentialite');
  expect(screen.getByRole('link', { name: 'Expositions virtuelles' })).toHaveAttribute('href', '/expositions');
  expect(screen.getByRole('link', { name: 'Nous contacter' })).toHaveAttribute('href', '/contact');
  expect(screen.getByRole('link', { name: 'Coups de cœur' })).toHaveAttribute('href', '/coups-de-coeur');   // sans ventes
  expect(screen.queryByRole('link', { name: 'Best-sellers' })).not.toBeInTheDocument();
  const { openCookieSettings } = jest.requireMock('../../lib/analytics/consent');
  fireEvent.click(screen.getByRole('button', { name: 'Gérer les cookies' }));
  expect(openCookieSettings).toHaveBeenCalled();
  window.scrollTo = jest.fn();
  fireEvent.click(screen.getByRole('button', { name: 'Retour en haut' }));
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
});
