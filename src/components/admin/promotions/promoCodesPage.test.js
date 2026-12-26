import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import PromoCodesPage from './PromoCodesPage';
import { autoCodeBannerText, codeBody, codeProblem, codeToForm, emptyCode, normalizeCode } from './promoFormat';

jest.mock('../../../lib/api/promotionApi', () => ({
  getPromoCodes: jest.fn(), createPromoCode: jest.fn(), updatePromoCode: jest.fn(), deletePromoCode: jest.fn(),
  getPromoCodeRedemptions: jest.fn(),
}));
jest.mock('../../../lib/api/customerAdminApi', () => ({ searchCustomers: jest.fn(), getCustomer: jest.fn() }));
const api = require('../../../lib/api/promotionApi');
const customers = require('../../../lib/api/customerAdminApi');

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  }
});

const STORE = { collection: { items: [{ id: 2, name: 'Horizons' }], loaded: true }, artwork: { items: [{ id: 7, title: 'Confluence' }], loaded: true } };
const WELCOME = {
  id: 1, code: 'BIENVENUE10', description: 'Newsletter', kind: 'percent', value: 10, scope: 'site', targetKeys: [], stackable: false,
  firstOrderOnly: true, maxUses: 100, startsAt: null, endsAt: null, enabled: true, uses: 12, reserved: 1, status: 'active',
};
const FRESH = {
  id: 2, code: 'HORIZONS15', description: '', kind: 'amount', value: 15, scope: 'collections', targetKeys: ['2'], stackable: true,
  firstOrderOnly: false, maxUses: null, startsAt: '2099-01-01T00:00:00Z', endsAt: null, enabled: true, uses: 0, reserved: 0, status: 'scheduled',
};
const conflict = (code) => Object.assign(new Error('409'), { response: { status: 409, data: { code, message: 'refus' } } });
const renderPage = () => render(<Provider store={createStore(() => STORE)}><MemoryRouter><PromoCodesPage /></MemoryRouter></Provider>);
const rowOf = async (code) => (await screen.findByText(code)).closest('tr');   // eslint-disable-line testing-library/no-node-access

beforeEach(() => {
  [...Object.values(api), ...Object.values(customers)].forEach((f) => f.mockReset());
  api.getPromoCodes.mockResolvedValue({ data: { codes: [WELCOME, FRESH] } });
  api.updatePromoCode.mockResolvedValue({ data: {} });
  api.deletePromoCode.mockResolvedValue({});
  api.createPromoCode.mockResolvedValue({ data: {} });
});

test('code : majuscules, sans accents ni espaces ; corps envoyé (illimité = null, aucune cible pour tout le site)', () => {
  expect(normalizeCode(' bienvenue-été 10 ')).toBe('BIENVENUE-ETE10');
  const body = codeBody({ code: 'noel', description: ' x ', kind: 'amount', value: '12,50', scope: 'site', targetKeys: ['3'], stackable: true,
    firstOrderOnly: false, maxUses: '', startsAt: '', endsAt: '', enabled: true });
  expect(body).toEqual({ code: 'NOEL', description: 'x', kind: 'amount', value: 12.5, scope: 'site', targetKeys: [], stackable: true,
    firstOrderOnly: false, maxUses: null, startsAt: null, endsAt: null, enabled: true, showInBanner: false, bannerLangs: [], unlimitedPerPerson: false });
  expect(codeBody({ ...body, maxUses: '25' }).maxUses).toBe(25);
  expect(codeProblem({ ...body, code: 'AB' })).toMatch(/3 caractères/);
  expect(codeProblem({ ...body, scope: 'customers', targetKeys: [] })).toMatch(/au moins un client/);
  expect(codeProblem({ ...body, kind: 'percent', value: '101' })).toMatch(/100 %/);
});

test('liste : code, réduction, portée, cumulable, utilisations X / max, statut', async () => {
  renderPage();
  const row = await rowOf('BIENVENUE10');
  expect(within(row).getByText('−10 %')).toBeInTheDocument();
  expect(within(row).getByText('Tout le site')).toBeInTheDocument();
  expect(within(row).getByText('Non')).toBeInTheDocument();
  expect(within(row).getByRole('button', { name: 'Utilisations du code BIENVENUE10' })).toHaveTextContent('12 / 100');
  expect(within(row).getByText('1 en cours de paiement')).toBeInTheDocument();
  expect(within(row).getByText('Actif')).toBeInTheDocument();
  const fresh = await rowOf('HORIZONS15');
  expect(within(fresh).getByText('Collection : Horizons')).toBeInTheDocument();
  expect(within(fresh).getByText('0 / ∞')).toBeInTheDocument();
  expect(within(fresh).getByText('Programmé')).toBeInTheDocument();
});

test('détail des utilisations : commande, client, remise, statut, signalée', async () => {
  api.getPromoCodeRedemptions.mockResolvedValue({ data: { items: [
    { orderNumber: 'MA-2026-0042', email: 'camille@example.com', customerName: 'Camille Essai', discount: 12.5, status: 'used', at: '2026-12-20T10:00:00Z', flagged: true },
  ] } });
  renderPage();
  fireEvent.click(within(await rowOf('BIENVENUE10')).getByRole('button', { name: 'Utilisations du code BIENVENUE10' }));
  const card = await screen.findByRole('article', { name: 'Utilisations du code BIENVENUE10' });
  expect(await within(card).findByRole('link', { name: 'MA-2026-0042' })).toHaveAttribute('href', '/admin/orders?q=MA-2026-0042');
  expect(within(card).getByText('Camille Essai')).toBeInTheDocument();
  expect(within(card).getByText('−12,50 €')).toBeInTheDocument();
  expect(within(card).getByText('Utilisé')).toBeInTheDocument();
  expect(within(card).getByText('Carte déjà utilisée')).toBeInTheDocument();
  expect(api.getPromoCodeRedemptions).toHaveBeenCalledWith(1);
});

test('suppression : jamais utilisé → supprimé ; déjà utilisé → désactivation proposée à la place', async () => {
  renderPage();
  fireEvent.click(within(await rowOf('HORIZONS15')).getByRole('button', { name: 'Supprimer le code HORIZONS15' }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));
  await waitFor(() => expect(api.deletePromoCode).toHaveBeenCalledWith(2));

  fireEvent.click(within(await rowOf('BIENVENUE10')).getByRole('button', { name: 'Supprimer le code BIENVENUE10' }));
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveTextContent('ne peut pas être supprimé');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Désactiver le code' }));
  await waitFor(() => expect(api.updatePromoCode).toHaveBeenCalledWith(1, expect.objectContaining({ code: 'BIENVENUE10', enabled: false })));
  expect(api.deletePromoCode).toHaveBeenCalledTimes(1);
});

test('409 PROMO_CODE_USED du serveur : la désactivation est proposée', async () => {
  api.deletePromoCode.mockRejectedValue(conflict('PROMO_CODE_USED'));
  renderPage();
  fireEvent.click(within(await rowOf('HORIZONS15')).getByRole('button', { name: 'Supprimer le code HORIZONS15' }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Supprimer' }));
  expect(await within(screen.getByRole('dialog')).findByRole('button', { name: 'Désactiver le code' })).toBeInTheDocument();
  expect(screen.getByRole('dialog')).toHaveTextContent('Désactivez-le à la place');
});

test('création pour des clients précis (recherche de clients de l’admin) ; 409 PROMO_CODE_TAKEN près du code', async () => {
  customers.searchCustomers.mockResolvedValue({ data: { items: [{ id: 31, firstName: 'Camille', lastName: 'Essai', email: 'camille@example.com' }] } });
  api.createPromoCode.mockRejectedValue(conflict('PROMO_CODE_TAKEN'));
  renderPage();
  await rowOf('BIENVENUE10');
  fireEvent.click(screen.getByRole('button', { name: /Nouveau code/ }));
  fireEvent.change(screen.getByPlaceholderText('BIENVENUE10'), { target: { value: 'merci camille' } });
  expect(screen.getByPlaceholderText('BIENVENUE10')).toHaveValue('MERCICAMILLE');
  fireEvent.change(screen.getByLabelText('Valeur de la réduction'), { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: 'Clients' }));
  fireEvent.change(screen.getByLabelText('Rechercher un client'), { target: { value: 'cam' } });
  const found = await screen.findByRole('group', { name: 'Clients trouvés' }, { timeout: 2000 });
  fireEvent.click(within(found).getByRole('checkbox'));
  expect(customers.searchCustomers).toHaveBeenCalledWith(expect.objectContaining({ q: 'cam' }));
  fireEvent.click(screen.getByRole('checkbox', { name: /Cumulable avec les promotions/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(api.createPromoCode).toHaveBeenCalledWith(expect.objectContaining({
    code: 'MERCICAMILLE', value: 20, scope: 'customers', targetKeys: ['31'], stackable: true,
  })));
  expect(await screen.findByText('Ce code existe déjà : choisissez-en un autre.')).toBeInTheDocument();
  expect(screen.getByPlaceholderText('BIENVENUE10')).toHaveAttribute('aria-invalid', 'true');
});

test('bandeau : texte automatique du code, jamais pour un code réservé à des clients', () => {
  const catalog = { collections: [{ key: '2', label: 'Horizons' }], artworks: [] };
  expect(autoCodeBannerText({ code: 'bienvenu10', kind: 'percent', value: '10', scope: 'site', firstOrderOnly: true }, catalog))
    .toBe('−10 % sur votre première commande avec le code BIENVENU10');
  expect(autoCodeBannerText({ code: 'HIVER', kind: 'percent', value: '15', scope: 'collections', targetKeys: ['2'] }, catalog))
    .toBe('−15 % sur toute la collection Horizons avec le code HIVER');
  expect(codeBody({ code: 'VIP', kind: 'percent', value: '10', scope: 'customers', targetKeys: ['4'], showInBanner: true }).showInBanner).toBe(false);
});

test('langues du bandeau : seulement les cases cochées, dans l’ordre du site (vide = toutes)', () => {
  const base = { code: 'WELCOME10', kind: 'percent', value: '10', scope: 'site', showInBanner: true };
  expect(codeBody({ ...base, bannerLangs: ['de', 'en', 'xx'] }).bannerLangs).toEqual(['en', 'de']);
  expect(codeBody(base).bannerLangs).toEqual([]);
});

test('plusieurs fois par personne : décoché par défaut, envoyé et relu', () => {
  expect(emptyCode().unlimitedPerPerson).toBe(false);
  expect(codeBody({ ...emptyCode(), code: 'X', value: '10', unlimitedPerPerson: true }).unlimitedPerPerson).toBe(true);
  expect(codeToForm({ code: 'X', unlimitedPerPerson: true }).unlimitedPerPerson).toBe(true);
});

test('dupliquer : nouveau code avec les réglages de l’original, seul le code est à saisir', async () => {
  api.createPromoCode.mockResolvedValue({ data: {} });
  renderPage();
  fireEvent.click(within(await rowOf('HORIZONS15')).getByRole('button', { name: 'Dupliquer le code HORIZONS15' }));
  expect(screen.getByRole('heading', { name: 'Nouveau code (copie de HORIZONS15)' })).toBeInTheDocument();
  const code = screen.getByRole('textbox', { name: /^Code/ });
  expect(code).toHaveValue('');
  fireEvent.change(code, { target: { value: 'HORIZONS15-EN' } });
  fireEvent.submit(screen.getByRole('form', { name: 'Nouveau code' }));
  await waitFor(() => expect(api.createPromoCode).toHaveBeenCalled());
  expect(api.updatePromoCode).not.toHaveBeenCalled();
  expect(api.createPromoCode.mock.calls[0][0]).toMatchObject({
    code: 'HORIZONS15-EN', kind: 'amount', value: 15, scope: 'collections', targetKeys: ['2'], stackable: true,
  });
});

test('colonne Langue : langues du bandeau, « Toutes » ou « Pas dans le bandeau »', async () => {
  api.getPromoCodes.mockResolvedValue({ data: { codes: [
    { ...WELCOME, showInBanner: true, bannerLangs: ['fr'] },
    { ...FRESH, code: 'WELCOME10', showInBanner: true, bannerLangs: [] },
    { ...FRESH, id: 3, code: 'SECRET', showInBanner: false },
  ] } });
  renderPage();
  expect(within(await rowOf('BIENVENUE10')).getByText('Français')).toBeInTheDocument();
  expect(within(await rowOf('WELCOME10')).getByText('Toutes')).toBeInTheDocument();
  expect(within(await rowOf('SECRET')).getByText('Pas dans le bandeau')).toBeInTheDocument();
});
