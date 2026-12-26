import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import rootReducer from '../../lib/reducers/rootReducer';
import { AUTH_USER_LOADED } from '../../lib/actions/authActions';
import { ACCOUNT_FETCH_SUCCESS } from '../../lib/actions/accountActions';
import CheckoutPage from './CheckoutPage';
import { createCheckout, quoteCart } from '../../lib/api/orderApi';
import { getAddresses } from '../../lib/api/accountApi';
import { trackEvent } from '../../lib/analytics/tracker';

// begin_checkout : le suivi central reçoit les identifiants des œuvres du panier et le nombre d'articles
// (InitiateCheckout du pixel Meta), en plus du montant. Rien d'autre (ni e-mail, ni nom, ni adresse).
jest.mock('../../lib/api/orderApi', () => ({ ...jest.requireActual('../../lib/api/orderApi'), quoteCart: jest.fn(), createCheckout: jest.fn() }));
jest.mock('../../lib/api/accountApi', () => ({ getAddresses: jest.fn() }));
jest.mock('../../lib/api/siteModeApi', () => ({ getSiteMode: () => Promise.resolve({ data: { mode: 'ouvert', canBuy: true } }) }));
jest.mock('../../lib/analytics/tracker', () => ({ trackEvent: jest.fn() }));

const items = [
  { key: 'aube|papier|29.7x21|noir|sans', slug: 'aube', title: 'Aube', options: { support: 'papier', size: '29.7x21', frame: 'noir', mat: null }, quantity: 2, unitPrice: 100 },
  { key: 'dunes|papier|29.7x21|noir|sans', slug: 'dunes', title: 'Dunes', options: { support: 'papier', size: '29.7x21', frame: 'noir', mat: null }, quantity: 1, unitPrice: 150 },
];
const quote = {
  lines: [
    { index: 0, available: true, title: 'Aube', finishLabel: 'Tirage', sizeLabel: '21 × 29,7 cm', quantity: 2, lineTotal: 200 },
    { index: 1, available: true, title: 'Dunes', finishLabel: 'Tirage', sizeLabel: '21 × 29,7 cm', quantity: 1, lineTotal: 150 },
  ],
  total: 350, canBuy: true, paymentMode: 'test', shippingCountries: ['FR'], vatNotice: 'Prix TTC',
};
const maison = { id: 1, label: 'Maison', firstName: 'Camille', lastName: 'Essai', line1: '12 rue des Arts', postalCode: '75011', city: 'Paris', country: 'FR', isDefault: true };
const session = {
  accessToken: 'jeton', expiresAt: new Date(Date.now() + 3600e3).toISOString(),
  user: { id: 'u1', email: 'camille@example.com', firstName: 'Camille', lastName: 'Essai', emailVerified: true, roles: ['Customer'] },
};
const profile = { email: 'camille@example.com', firstName: 'Camille', lastName: 'Essai', phone: '+33 6 12 34 56 78', country: 'FR' };

test('begin_checkout : value, slugs du panier et num_items', async () => {
  quoteCart.mockResolvedValue({ data: quote });
  createCheckout.mockReturnValue(new Promise(() => {}));
  getAddresses.mockResolvedValue({ data: { shipping: [maison], billing: null, billingSameAsShipping: true } });
  const store = createStore(rootReducer, { cart: { items } });
  store.dispatch({ type: AUTH_USER_LOADED, payload: session });
  store.dispatch({ type: ACCOUNT_FETCH_SUCCESS, payload: profile });
  render(<Provider store={store}><MemoryRouter><CheckoutPage /></MemoryRouter></Provider>);

  const group = await screen.findByRole('radiogroup', { name: 'Choisir l’adresse de facturation' });
  await waitFor(() => expect(within(group).getByRole('radio', { name: /^Maison/ })).toBeChecked());
  fireEvent.click(screen.getByRole('checkbox', { name: /J’accepte les/ }));
  const button = await screen.findByRole('button', { name: /Payer/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(createCheckout).toHaveBeenCalled());
  expect(trackEvent).toHaveBeenCalledWith('begin_checkout', { value: 350, slugs: ['aube', 'dunes'], numItems: 3 });
});
