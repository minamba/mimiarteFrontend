import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import PromotionsPage from './PromotionsPage';
import { offerBody, offerProblem, offerStatus, toUtc } from './promoFormat';
import { permissionForPath } from '../users/permissions';
import { menu } from '../AdminLayout';

jest.mock('../../../lib/api/promotionApi', () => ({
  getAdminPromotions: jest.fn(), createPromoOffer: jest.fn(), updatePromoOffer: jest.fn(), deletePromoOffer: jest.fn(),
  previewPromoOffer: jest.fn(), getPromoEvents: jest.fn(), clearPromoEvents: jest.fn(),
}));
const api = require('../../../lib/api/promotionApi');

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  }
});

const CATALOG = {
  collection: { items: [{ id: 2, name: 'Horizons', slug: 'horizons' }, { id: 5, name: 'Alluvions', slug: 'alluvions' }], loaded: true },
  artwork: {
    items: [
      { id: 7, title: 'Confluence', collectionName: 'Horizons' }, { id: 8, title: 'Estuaire', collectionName: 'Alluvions' },
      { id: 9, title: 'Lumière du soir', collectionName: 'Horizons' },
    ],
    loaded: true,
  },
};
const OFFER = {
  id: 3, name: 'Hiver Horizons', mention: 'Offre d’hiver', mentions: { en: 'Winter offer' }, kind: 'percent', value: 20,
  target: 'collections', targetKeys: ['2'], startsAtUtc: null, endsAtUtc: '2099-01-31T22:59:00Z', enabled: true, showCountdown: true,
  showInBanner: true, bannerTexts: { fr: '−20 % sur Horizons', en: '−20% on Horizons' },
};
const renderPage = () => render(
  <Provider store={createStore(() => CATALOG)}><MemoryRouter><PromotionsPage /></MemoryRouter></Provider>,
);

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  api.getAdminPromotions.mockResolvedValue({ data: { offers: [{ offer: OFFER, activeNow: true }], events: [] } });
  api.updatePromoOffer.mockResolvedValue({ data: {} });
  api.createPromoOffer.mockResolvedValue({ data: {} });
  api.getPromoEvents.mockResolvedValue({ data: { items: [], total: 0, page: 1, pageSize: 100, pages: 1 } });
  api.clearPromoEvents.mockResolvedValue({ data: { removed: 0 } });
});

test('historique : libellés (code promo), pages de 100 lignes, suppression confirmée', async () => {
  const ev = (i, entity = 'code') => ({ atUtc: '2026-12-24T17:11:00Z', by: 'ceo@mimiarte.com', entity, entityId: 1, action: 'modification', details: `ligne ${i}` });
  api.getPromoEvents.mockImplementation((page) => Promise.resolve({ data: {
    items: page === 2 ? [ev(101, 'offer')] : [ev(1)], total: 101, page, pageSize: 100, pages: 2,
  } }));
  renderPage();
  expect(await screen.findByText('Code promo · modification')).toBeInTheDocument();
  expect(screen.queryByText(/Visuel \(ancien\)/)).toBeNull();
  expect(screen.getByText('Page 1 sur 2')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Suivante' }));
  expect(await screen.findByText('Promotion · modification')).toBeInTheDocument();
  expect(api.getPromoEvents).toHaveBeenLastCalledWith(2);
  fireEvent.click(screen.getByRole('button', { name: 'Supprimer l’historique' }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));
  await waitFor(() => expect(api.clearPromoEvents).toHaveBeenCalled());
});

test('corps envoyé : bandeau (textes remplis seulement), cible, virgule décimale, compte à rebours sans fin refusé', () => {
  const body = offerBody({
    name: ' Hiver ', mention: 'Offre d’hiver', mentions: { en: 'Winter' }, kind: 'percent', value: '12,5', target: 'artworks',
    targetKeys: [7, '9'], startsAt: '', endsAt: '', enabled: true, showCountdown: true, showInBanner: true,
    bannerTexts: { fr: ' −12,5 % sur deux tableaux ', en: '', de: '  ' },
  });
  expect(body).toMatchObject({ name: 'Hiver', value: 12.5, target: 'artworks', targetKeys: ['7', '9'], showCountdown: false, startsAtUtc: null,
    showInBanner: true, bannerTexts: { fr: '−12,5 % sur deux tableaux' } });
  expect(body.mentions).toEqual({ en: 'Winter', de: '', es: '', it: '', ar: '', zh: '' });
  expect(toUtc('2026-12-24T10:00')).toMatch(/^2026-12-24T\d\d:00:00\.000Z$/);
});

test('contrôles avant envoi : cible obligatoire, texte du bandeau saisi facultatif (automatique), 140 caractères', () => {
  const ok = { name: 'Hiver', mention: 'Hiver', kind: 'percent', value: '20', target: 'collections', targetKeys: ['2'], showInBanner: true, bannerTexts: { fr: 'Texte' } };
  expect(offerProblem(ok)).toBeNull();
  expect(offerProblem({ ...ok, targetKeys: [] })).toMatch(/au moins une collection/);
  expect(offerProblem({ ...ok, target: 'artworks', targetKeys: [] })).toMatch(/au moins un tableau/);
  expect(offerProblem({ ...ok, target: 'site' })).toMatch(/collections ou des tableaux/);
  expect(offerProblem({ ...ok, bannerTexts: { fr: ' ' } })).toBeNull();
  expect(offerProblem({ ...ok, showInBanner: false, bannerTexts: {} })).toBeNull();
  expect(offerProblem({ ...ok, bannerTexts: { fr: 'x', en: 'y'.repeat(141) } })).toMatch(/140 caractères/);
  expect(offerProblem({ ...ok, value: '95' })).toMatch(/90 %/);
});

test('statut : active, programmée, terminée, désactivée', () => {
  const now = Date.parse('2026-12-24T12:00:00Z');
  expect(offerStatus({ enabled: true }, true, now)).toBe('active');
  expect(offerStatus({ enabled: true, startsAtUtc: '2026-12-30T00:00:00Z' }, false, now)).toBe('scheduled');
  expect(offerStatus({ enabled: true, endsAtUtc: '2026-12-01T00:00:00Z' }, false, now)).toBe('ended');
  expect(offerStatus({ enabled: false, startsAtUtc: '2026-12-30T00:00:00Z' }, false, now)).toBe('off');
});

test('liste : nom, réduction, cible lisible, statut, interrupteur ; plus aucune partie « visuels »', async () => {
  renderPage();
  const row = (await screen.findByText('Hiver Horizons')).closest('tr');   // eslint-disable-line testing-library/no-node-access
  expect(within(row).getByText('−20 %')).toBeInTheDocument();
  expect(within(row).getByText('Collection : Horizons')).toBeInTheDocument();
  expect(within(row).getByText('Active')).toBeInTheDocument();
  expect(within(row).getByText('Bandeau : −20 % sur toute la collection Horizons')).toBeInTheDocument();
  expect(screen.queryByText(/visuel/i)).toBeNull();
  expect(screen.queryByText(/héros/i)).toBeNull();
  fireEvent.click(within(row).getByRole('checkbox', { name: 'Éteindre « Hiver Horizons »' }));
  await waitFor(() => expect(api.updatePromoOffer).toHaveBeenCalledWith(3, expect.objectContaining({
    enabled: false, target: 'collections', targetKeys: ['2'], showInBanner: true, bannerTexts: { fr: '−20 % sur Horizons', en: '−20% on Horizons' },
  })));
});

test('nouvelle promotion sur des tableaux : recherche, choix multiple, texte du bandeau automatique', async () => {
  renderPage();
  await screen.findByText('Hiver Horizons');
  fireEvent.click(screen.getByRole('button', { name: /Nouvelle promotion/ }));
  fireEvent.change(screen.getByPlaceholderText('Ex. Hiver Horizons'), { target: { value: 'Soirées' } });
  fireEvent.change(screen.getByLabelText('Valeur de la réduction'), { target: { value: '15' } });
  fireEvent.click(screen.getByRole('button', { name: 'Tableaux' }));
  fireEvent.change(screen.getByLabelText('Rechercher : Tableaux'), { target: { value: 'lumiere' } });
  const choices = screen.getByRole('group', { name: 'Tableaux' });
  expect(within(choices).queryByText('Confluence')).toBeNull();
  fireEvent.click(within(choices).getByRole('checkbox'));
  fireEvent.change(screen.getByLabelText(/^Français/), { target: { value: 'Soirées' } });
  expect(screen.queryByPlaceholderText('Ex. −20 % sur la collection Horizons')).toBeNull();   // plus de saisie
  expect(screen.getByLabelText('Aperçu du bandeau')).toHaveTextContent('−15 % sur le tableau « Lumière du soir » de la collection Horizons');
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(api.createPromoOffer).toHaveBeenCalledWith(expect.objectContaining({
    name: 'Soirées', value: 15, target: 'artworks', targetKeys: ['9'], showInBanner: true,
  })));
  expect(await screen.findByRole('status')).toHaveTextContent('Promotion créée.');
});

test('Codes promo : entrée du menu juste après Promotions, même droit « promotions »', () => {
  expect(permissionForPath('/admin/promotions')).toBe('promotions');
  expect(permissionForPath('/admin/codes-promo')).toBe('promotions');
  const i = menu.findIndex((m) => m.to === '/admin/promotions');
  expect(menu[i + 1]).toMatchObject({ to: '/admin/codes-promo', label: 'Codes promo' });
});
