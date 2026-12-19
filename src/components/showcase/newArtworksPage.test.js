/* eslint-disable testing-library/no-node-access */   // bandeau et mois repérés par leur classe
import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createStore } from 'redux';
import NewArtworksPage from './NewArtworksPage';

// Page « Les nouveautés » (maquette « Nouveautés », 19/12/2026).

const daysAgo = (n) => new Date(Date.now() - n * 86400000).toISOString();
const art = (id, title, days, extra = {}) => ({
  id, slug: `oeuvre-${id}`, title, collectionId: 1, collectionSlug: 'horizons', collectionName: 'Horizons', isPublished: true,
  imagePath: `/media/artworks/${id}.webp`, imageWidth: 1600, imageHeight: 1200, fromPrice: 50 + id, publishedAt: daysAgo(days),
  description: `${title} : une phrase.`, ...extra,
});

const renderPage = (items) => render(
  <Provider store={createStore(() => ({ artwork: { items, loaded: true } }))}>
    <MemoryRouter><NewArtworksPage /></MemoryRouter>
  </Provider>,
);

test('bandeau : jusqu’à 3 nouveautés, flèches et compteur ; une seule œuvre : pas de flèches', () => {
  renderPage([art(1, 'Un', 1), art(2, 'Deux', 2), art(3, 'Trois', 3), art(4, 'Quatre', 4)]);
  const opening = within(document.querySelector('.nw__opening'));
  expect(opening.getByRole('heading', { level: 2, name: 'Un' })).toBeInTheDocument();
  expect(document.querySelector('.nw__counter')).toHaveTextContent('01 03');
  fireEvent.click(opening.getByRole('button', { name: 'Œuvre précédente' }));
  expect(opening.getByRole('heading', { level: 2, name: 'Trois' })).toBeInTheDocument();
  expect(opening.getByRole('link', { name: /Découvrir l’œuvre/ })).toHaveAttribute('href', '/artworks/oeuvre-3');
});

test('bandeau avec une seule nouveauté : pas de flèches', () => {
  renderPage([art(1, 'Seule', 2), art(9, 'Ancienne', 90)]);
  expect(screen.queryByRole('button', { name: 'Œuvre suivante' })).not.toBeInTheDocument();
  expect(screen.queryByText('Ancienne')).not.toBeInTheDocument();   // hors des 60 jours : jamais ajoutée
});

test('journal : groupé par mois, compteur, filtre par mois, prix ou « Voir la fiche »', () => {
  const now = new Date();
  const lastMonth = Math.round((now - new Date(now.getFullYear(), now.getMonth(), 0, 12)) / 86400000);   // dernier jour du mois précédent
  renderPage([art(1, 'Récente', 0), art(2, 'Sans prix', 0, { fromPrice: null }), art(3, 'Du mois dernier', lastMonth)]);
  expect(document.querySelectorAll('.nw__month')).toHaveLength(2);
  expect(document.querySelector('.nw__filters span')).toHaveTextContent('3 œuvres');
  const select = screen.getByRole('combobox', { name: 'Filtrer par mois' });
  fireEvent.change(select, { target: { value: select.options[2].value } });
  expect(document.querySelectorAll('.nw__month')).toHaveLength(1);
  expect(document.querySelector('.nw__filters span')).toHaveTextContent('1 œuvre');
  fireEvent.change(select, { target: { value: '' } });
  const sansPrix = within([...document.querySelectorAll('.nw__entry')].find((e) => e.textContent.includes('Sans prix')));
  expect(sansPrix.getByRole('link', { name: /Voir la fiche/ })).toHaveAttribute('href', '/artworks/oeuvre-2');
  expect(screen.getAllByText('À partir de 51 €').length).toBeGreaterThan(0);
});

test('aucune nouveauté ces 60 jours : pas de bandeau, invitation à visiter les collections', () => {
  renderPage([art(1, 'Ancienne', 120)]);
  expect(document.querySelector('.nw__opening')).toBeNull();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Les nouveautés');
  expect(screen.getByRole('link', { name: 'Visiter les collections' })).toHaveAttribute('href', '/collections');
});
