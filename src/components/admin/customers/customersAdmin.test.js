import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CustomersAdminPage from './CustomersAdminPage';
import CustomerDetailPage from './CustomerDetailPage';
import { getCustomer, searchCustomers } from '../../../lib/api/customerAdminApi';
import { timeAgo } from './format';

jest.mock('../../../lib/api/customerAdminApi', () => ({
  searchCustomers: jest.fn(), getCustomer: jest.fn(), customerAddressApi: () => ({}),
  updateCustomerContact: jest.fn(), setCustomerOffersEmail: jest.fn(),
}));
// Carte « Accès et sécurité » : compte du serveur d'identité (non testé ici).
jest.mock('../users/AccountPanel', () => () => null);
// Carte « Commandes » de la fiche client.
jest.mock('../../../lib/api/orderAdminApi', () => ({
  // Simple fonction (pas jest.fn) : la configuration CRA réinitialise les jest.fn avant chaque test.
  searchOrders: () => Promise.resolve({ data: { found: 1, items: [
    { id: 12, number: 'MA-2026-0042', createdAt: '2026-12-15T10:00:00Z', status: 'livree', statusLabel: 'Livrée', total: 329, title: 'Le grand calme', itemCount: 1 },
  ] } }),
}));

const camille = { id: 3, email: 'camille@example.com', emailConfirmed: false, firstName: 'Camille', lastName: 'Essai', city: 'Paris', country: 'FR', offersEmail: true, createdAt: '2026-12-15T10:00:00Z', lastSeenAt: null };
const page = { items: [camille], found: 1, page: 1, pageSize: 50, stats: { total: 4, offersEmail: 1, emailConfirmed: 2, newLast30Days: 3, activeLast30Days: 2 } };

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/admin/customers" element={<CustomersAdminPage />} />
      <Route path="/admin/customers/:id" element={<CustomerDetailPage />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => { searchCustomers.mockReset(); getCustomer.mockReset(); });

test('liste : chiffres d’ensemble, client et lien vers sa fiche', async () => {
  searchCustomers.mockResolvedValue({ data: page });
  renderAt('/admin/customers');
  expect(await screen.findByRole('link', { name: 'Camille Essai' })).toHaveAttribute('href', '/admin/customers/3');
  expect(screen.getByRole('list', { name: 'Chiffres d’ensemble' })).toHaveTextContent('3nouveaux sur 30 jours');
  expect(screen.getByText('non confirmé')).toBeInTheDocument();
  expect(searchCustomers).toHaveBeenCalledWith(expect.objectContaining({ sort: 'recent', page: 1 }));
});

test('liste : le filtre « Inscrits aux offres » relance la recherche', async () => {
  searchCustomers.mockResolvedValue({ data: page });
  renderAt('/admin/customers');
  await screen.findByRole('link', { name: 'Camille Essai' });
  fireEvent.click(screen.getByRole('button', { name: 'Inscrits aux offres' }));
  await waitFor(() => expect(searchCustomers).toHaveBeenLastCalledWith(expect.objectContaining({ offers: 'true' })));
});

test('fiche : adresse, journal des consentements et commandes', async () => {
  getCustomer.mockResolvedValue({ data: {
    customer: camille, phone: '06 12 34 56 78',
    address: { line1: '12 rue des Arts', line2: null, postalCode: '75011', city: 'Paris', country: 'FR' },
    addresses: {
      shipping: [{ id: 1, label: null, firstName: 'Camille', lastName: 'Essai', line1: '12 rue des Arts', line2: null, postalCode: '75011', city: 'Paris', country: 'FR', isDefault: true }],
      billing: null, billingSameAsShipping: true, maxShipping: 10, shippingCountries: ['FR'],
    },
    offersEmailUpdatedAt: '2026-12-15T10:00:00Z', updatedAt: null,
    consents: [{ type: 'offres_email', granted: true, source: 'inscription', createdAt: '2026-12-15T10:00:00Z' }],
  } });
  renderAt('/admin/customers/3');
  expect(await screen.findByRole('heading', { name: 'Camille Essai', level: 1 })).toBeInTheDocument();
  // Livraison favorite, reprise aussi comme facturation (« identique »).
  expect(screen.getAllByText(/12 rue des Arts/)).toHaveLength(2);
  expect(screen.getByText('à l’inscription', { exact: false })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '06 12 34 56 78' })).toHaveAttribute('href', 'tel:0612345678');
  expect(await screen.findByRole('link', { name: 'MA-2026-0042' })).toHaveAttribute('href', '/admin/orders/12');
  expect(screen.getByRole('link', { name: /Voir toutes ses commandes/ })).toHaveAttribute('href', '/admin/orders?client=3');
});

test('liste : icône « Commandes du client » dans la colonne d’actions', async () => {
  searchCustomers.mockResolvedValue({ data: page });
  renderAt('/admin/customers');
  expect(await screen.findByRole('link', { name: 'Commandes de Camille Essai' })).toHaveAttribute('href', '/admin/orders?client=3');
});

test('dernière visite lisible', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  expect(timeAgo(null, now)).toBe('jamais');
  expect(timeAgo('2026-12-15T11:30:00Z', now)).toBe('à l’instant');
  expect(timeAgo('2026-12-12T12:00:00Z', now)).toBe('il y a 3 jours');
});
