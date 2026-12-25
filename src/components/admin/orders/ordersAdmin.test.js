import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import OrdersAdminPage from './OrdersAdminPage';
import OrderAdminDetailPage from './OrderAdminDetailPage';
import { advanceOrder, getOrder, resubmitOrder, searchOrders } from '../../../lib/api/orderAdminApi';

jest.mock('../../../lib/api/orderAdminApi', () => ({
  searchOrders: jest.fn(), getOrder: jest.fn(), resubmitOrder: jest.fn(), syncOrder: jest.fn(),
  setOrderTracking: jest.fn(), advanceOrder: jest.fn(), cancelOrder: jest.fn(), setOrderNote: jest.fn(),
}));

const row = { id: 12, number: 'MA-2026-0042', createdAt: '2026-12-15T10:00:00Z', status: 'preparation', statusLabel: 'Préparation',
  customerId: 3, name: 'Camille Essai', email: 'camille@example.com', total: 329, itemCount: 1, thumb: null, title: 'Le grand calme',
  attention: 'Fichier HD manquant', paymentMode: 'test' };
const page = { items: [row], found: 1, page: 1, pageSize: 50, paymentMode: 'test', provider: { name: 'printumo', displayName: 'Printumo' },
  stats: { revenueMonth: 329, ordersMonth: 1, averageBasket: 329, toProcess: 1, incidents: 0, total: 1 } };

const detail = (status = 'preparation', extra = {}) => ({
  id: 12, number: 'MA-2026-0042', status, statusLabel: status, trackingToken: 'tok',
  customer: { id: 3, email: 'camille@example.com', phone: null, guest: false },
  address: { name: 'Camille Essai', line1: '12 rue des Arts', line2: null, postalCode: '75011', city: 'Paris', country: 'FR' },
  items: [{ artworkId: 7, title: 'Le grand calme', image: null, collection: 'Horizons', support: 'papier', size: '90x60', frame: 'noir', mat: null,
    sizeLabel: '60 × 90 cm', finishLabel: 'Tirage d’art encadré · Cadre noir', quantity: 1, lineTotal: 329 }],
  estimatedCost: 70, subtotal: 329, shipping: 0, total: 329, vatNotice: 'TVA non applicable, art. 293 B du CGI',
  payment: { mode: 'test', paidAt: '2026-12-15T10:01:00Z', sessionId: null, paymentIntentId: 'test_1', refundedAt: null },
  fulfillment: { provider: 'printumo', providerName: 'Printumo', providerOrderId: '731', rawStatus: 'UNFULFILLED', submittedAt: '2026-12-15T10:02:00Z', lastSyncAt: null },
  parcel: { carrier: null, number: null, url: null },
  dates: { createdAt: '2026-12-15T10:00:00Z' },
  tracking: { step: 2, reachedStep: 2, message: { title: 'Votre œuvre se prépare.', text: '…' } },
  note: null, attention: null,
  events: [{ id: 1, createdAt: '2026-12-15T10:02:00Z', status: 'preparation', statusLabel: 'Préparation', message: 'Envoyée à Printumo (référence 731).', author: 'système' }],
  simulable: [{ value: 'impression', label: 'Impression' }, { value: 'expediee', label: 'Expédiée' }],
  ...extra,
});

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/admin/orders" element={<OrdersAdminPage />} />
      <Route path="/admin/orders/:id" element={<OrderAdminDetailPage />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => { jest.clearAllMocks(); });

test('liste : chiffres du mois, commande à traiter et lien vers sa fiche', async () => {
  searchOrders.mockResolvedValue({ data: page });
  renderAt('/admin/orders');
  expect(await screen.findByRole('link', { name: 'MA-2026-0042' })).toHaveAttribute('href', '/admin/orders/12');
  const kpis = within(screen.getByRole('list', { name: 'Chiffres d’ensemble' })).getAllByRole('listitem');
  expect(kpis[0]).toHaveTextContent(/329.*chiffre d’affaires du mois/);
  expect(kpis[3]).toHaveTextContent('1à traiter');
  expect(screen.getByText('⚠ à traiter')).toBeInTheDocument();
  expect(screen.getByText('Printumo')).toBeInTheDocument();
});

test('liste : filtre client venu de la fiche client, et filtre « Incidents »', async () => {
  searchOrders.mockResolvedValue({ data: page });
  renderAt('/admin/orders?client=3');
  await screen.findByRole('link', { name: 'MA-2026-0042' });
  expect(searchOrders).toHaveBeenCalledWith(expect.objectContaining({ client: '3' }));
  expect(screen.getByText(/Commandes du client n° 3/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Incidents' }));
  await waitFor(() => expect(searchOrders).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'incident', client: '3' })));
});

test('fiche : statut brut du fabricant, journal et « Simuler l’avancement »', async () => {
  getOrder.mockResolvedValue({ data: detail() });
  advanceOrder.mockResolvedValue({ data: detail('impression', { tracking: { step: 3, reachedStep: 3, message: { title: 'Votre œuvre prend vie.', text: '' } } }) });
  renderAt('/admin/orders/12');
  expect(await screen.findByText('UNFULFILLED')).toBeInTheDocument();
  expect(screen.getByText('Envoyée à Printumo (référence 731).')).toBeInTheDocument();
  expect(screen.getByText(/Vu par le client : « Votre œuvre se prépare. »/)).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Changer le statut'), { target: { value: 'impression' } });
  fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
  await waitFor(() => expect(advanceOrder).toHaveBeenCalledWith(12, 'impression', true));
  expect(await screen.findByText('Statut mis à jour.')).toBeInTheDocument();
  expect(screen.getByText(/Vu par le client : « Votre œuvre prend vie. »/)).toBeInTheDocument();
});

test('fiche : un envoi refusé par le fabricant affiche le message lisible', async () => {
  getOrder.mockResolvedValue({ data: detail('incident', { attention: 'Incident chez le fabricant : PRINTING_ERRORED.' }) });
  resubmitOrder.mockRejectedValue({ response: { status: 400, data: { message: 'Envoi au fabricant impossible : clé refusée.' } } });
  renderAt('/admin/orders/12');
  expect(await screen.findByText(/Incident chez le fabricant/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Renvoyer au fabricant' }));
  expect(await screen.findByText('Envoi au fabricant impossible : clé refusée.')).toBeInTheDocument();
});

test('fiche : code promo de la commande et remise du code sur la ligne', async () => {
  getOrder.mockResolvedValue({ data: detail('preparation', {
    promoCode: 'BIENVENUE10', promoCodeDiscount: 32.9, subtotal: 296.1, total: 296.1,
    items: [{ ...detail().items[0], lineTotal: 296.1, codeDiscountUnit: 32.9 }],
  }) });
  renderAt('/admin/orders/12');
  expect(await screen.findByText('Code promo BIENVENUE10')).toBeInTheDocument();
  expect(screen.getByText('Code promo BIENVENUE10').nextSibling).toHaveTextContent(/−32,90/);   // eslint-disable-line testing-library/no-node-access
  expect(screen.getByText(/Code promo BIENVENUE10 : −32,90 .* par exemplaire/)).toBeInTheDocument();
});
