// Bannière de l'accueil « Nouvelle collection » : Alluvions (18/12/2026), sans lien vers une collection retirée.
import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createStore } from 'redux';
import FeaturedCollection from './FeaturedCollection';
import CollectionsSection from './CollectionsSection';
import { featuredCollection, collections } from '../lib/content/homeContent';
import { homeCollections, navCollections } from '../lib/content/homeData';
import { exhibitionList } from '../lib/content/exhibitions';

const OLD_SLUGS = ['portraits', 'abstrait', 'nature', 'urbain', 'minimaliste', 'colore', 'horizons'];
const OLD_NAMES = ['Portraits', 'Abstrait', 'Nature', 'Urbain', 'Minimaliste', 'Coloré', 'Horizons'];

const state = (items = []) => ({
  media: { homeImages: {}, preview: {}, loaded: true },
  collection: { items, loaded: true },
});
const renderWith = (ui, items) => render(
  <Provider store={createStore(() => state(items))}><MemoryRouter>{ui}</MemoryRouter></Provider>,
);

test('bannière : titre Alluvions, image d’une œuvre publiée, lien vers la collection', () => {
  renderWith(<FeaturedCollection />);
  expect(screen.getByRole('heading', { name: 'Alluvions' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Découvrir la collection/ })).toHaveAttribute('href', '/collections/alluvions');
  const img = screen.getByRole('img');
  // mediaUrl : relative en production (même domaine que l'Api), préfixée par l'adresse de l'Api en dev et en test.
  expect(img.getAttribute('src')).toMatch(/\/media\/artworks\/e4bcf3e410bb4ad786d55fa91b81ae39\.webp$/);
  expect(img.getAttribute('alt')).toMatch(/^Laisse de crue, œuvre de la collection Alluvions/);
  expect(screen.getByText(/Ce que l’eau laisse derrière elle/)).toBeInTheDocument();
});

test('bannière : bouton « Entrer dans l’exposition » masqué tant que l’exposition n’est pas publiée', () => {
  expect(featuredCollection.exhibition).toBeNull();
  renderWith(<FeaturedCollection />);
  expect(screen.queryByRole('link', { name: /Entrer dans l’exposition/ })).not.toBeInTheDocument();
  expect(document.querySelector('a[href^="/expositions/"]')).toBeNull();
});

test('homeContent : plus aucune ancienne collection, aucun « peint à la main »', () => {
  const src = fs.readFileSync(path.join(__dirname, '../lib/content/homeContent.js'), 'utf8');
  OLD_SLUGS.forEach((slug) => expect(src).not.toMatch(new RegExp(`['/]${slug}['/]`)));
  OLD_NAMES.forEach((name) => expect(src).not.toMatch(new RegExp(`'${name}'`)));
  expect(src).not.toMatch(/peint(e|ure)?s? à la main|toile peinte/i);
  expect(collections).toEqual([]);
  expect(featuredCollection.cta.to).toBe('/collections/alluvions');
});

test('Api vide : ni grille ni menu ni exposition, donc aucun lien vers une collection disparue', () => {
  expect(homeCollections([])).toEqual([]);
  expect(navCollections([])).toEqual([]);
  expect(exhibitionList([], {}, [])).toEqual([]);
  renderWith(<CollectionsSection />, []);
  expect(screen.getByRole('heading', { name: /Collections/ })).toBeInTheDocument();
  expect(document.querySelector('.hcol__grid')).toBeNull();
  expect(document.querySelector('a[href^="/collections/"]')).toBeNull();
});

test('Api avec Alluvions : la grille montre la vraie collection', () => {
  renderWith(<CollectionsSection />, [{ id: 8, slug: 'alluvions', name: 'Alluvions', coverImagePath: '/media/collections/x.webp' }]);
  expect(screen.getByRole('link', { name: /Alluvions/ })).toHaveAttribute('href', '/collections/alluvions');
});
