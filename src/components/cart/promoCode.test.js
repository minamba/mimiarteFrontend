import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import rootReducer from '../../lib/reducers/rootReducer';
import cartReducer, { normalizePromoCode } from '../../lib/reducers/cartReducer';
import { clearCart, setCartPromoCode } from '../../lib/actions/cartActions';
import { AUTH_USER_LOADED } from '../../lib/actions/authActions';
import CartPage from './CartPage';
import CheckoutPage from '../checkout/CheckoutPage';
import OrderTracking from '../orders/OrderTracking';
import { PROMO_ERRORS, promoErrorCodeOf, promoErrorText } from './PromoCodeField';
import { createCheckout, quoteCart } from '../../lib/api/orderApi';
import { getAddresses, suggestAddresses } from '../../lib/api/accountApi';

// Code promo au panier et à la commande (contrat du 24/12/2026).
jest.mock('../../lib/api/orderApi', () => ({ ...jest.requireActual('../../lib/api/orderApi'), quoteCart: jest.fn(), createCheckout: jest.fn() }));
jest.mock('../../lib/api/accountApi', () => ({ ...jest.requireActual('../../lib/api/accountApi'), getAddresses: jest.fn(), suggestAddresses: jest.fn() }));
jest.mock('../../lib/api/siteModeApi', () => ({ getSiteMode: () => Promise.resolve({ data: { mode: 'ouvert', canBuy: true } }) }));
jest.mock('../../lib/api/promotionApi', () => ({ getPromoBanner: jest.fn(() => Promise.resolve({ data: { items: [] } })) }));
jest.mock('../../lib/analytics/tracker', () => ({ trackEvent: () => {} }));

const item = { key: 'confluence|papier|29.7x21|noir|sans', slug: 'confluence', artworkId: 7, title: 'Confluence',
  options: { support: 'papier', size: '29.7x21', frame: 'noir', mat: null }, quantity: 2, unitPrice: 150 };
const line = { index: 0, available: true, title: 'Confluence', finishLabel: 'Tirage d’art encadré', sizeLabel: '21 × 29,7 cm', quantity: 2 };
const plain = { lines: [{ ...line, unitPrice: 150, lineTotal: 300, codeDiscountUnit: null }], subtotal: 300, shipping: 0, total: 300,
  canBuy: true, paymentMode: 'test', shippingCountries: ['FR'], promoCode: null };
const withCode = (promoCode, discountUnit = 15) => ({
  ...plain, promoCode,
  ...(promoCode.valid ? { lines: [{ ...line, unitPrice: 135, lineTotal: 270, codeDiscountUnit: discountUnit }], subtotal: 270, total: 270 } : {}),
});
const VALID = { code: 'BIENVENUE10', valid: true, discount: 30, stackable: false, errorCode: null, error: null };

const renderWith = (ui, cart = { items: [item], promoCode: null }) => {
  const store = createStore(rootReducer, { cart });
  store.dispatch({ type: AUTH_USER_LOADED, payload: null });
  return { store, ...render(<Provider store={store}><MemoryRouter>{ui}</MemoryRouter></Provider>) };
};

beforeEach(() => {
  quoteCart.mockReset(); createCheckout.mockReset();
  getAddresses.mockResolvedValue({ data: { shipping: [] } });
  suggestAddresses.mockResolvedValue({ data: { items: [] } });
  quoteCart.mockImplementation((items, country, lang, opts) => Promise.resolve({
    data: opts?.promoCode === 'BIENVENUE10' ? withCode(VALID) : opts?.promoCode ? withCode({ code: opts.promoCode, valid: false, discount: 0, errorCode: 'PROMO_EXPIRED' }) : plain,
  }));
});

test('panier : le code est gardé avec le panier, normalisé, vidé avec le panier', () => {
  let state = cartReducer({ items: [item], promoCode: null }, setCartPromoCode(' bienvenue10 '));
  expect(state.promoCode).toBe('BIENVENUE10');
  expect(cartReducer(state, setCartPromoCode(null)).promoCode).toBeNull();
  expect(cartReducer(state, clearCart())).toEqual({ items: [], promoCode: null });
  expect(normalizePromoCode('ab')).toBeNull();
});

test('messages traduits pour chaque refus du contrat, 429 compris', () => {
  ['PROMO_UNKNOWN', 'PROMO_NOT_STARTED', 'PROMO_EXPIRED', 'PROMO_EXHAUSTED', 'PROMO_LOGIN_REQUIRED', 'PROMO_NOT_FOR_YOU', 'PROMO_ALREADY_USED',
    'PROMO_FIRST_ORDER', 'PROMO_NOT_APPLICABLE', 'PROMO_BETTER_OFFER'].forEach((c) => expect(PROMO_ERRORS[c]).toBeTruthy());
  expect(promoErrorCodeOf({ response: { status: 429, data: {} } })).toBe('PROMO_TOO_MANY');
  expect(promoErrorCodeOf({ response: { status: 400, data: { code: 'PROMO_ALREADY_USED' } } })).toBe('PROMO_ALREADY_USED');
  expect(promoErrorCodeOf({ response: { status: 400, data: { code: 'AUTRE' } } })).toBeNull();
  expect(promoErrorText('INCONNU')).toBe('Ce code promo n’est pas valable.');
});

test('panier : « Appliquer » envoie le code au devis, ligne de remise et remise par ligne ; « Retirer »', async () => {
  const { store } = renderWith(<CartPage />);
  await screen.findAllByText(/300\s€/);
  fireEvent.change(screen.getByLabelText('Code promo'), { target: { value: 'bienvenue10' } });
  fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }));
  expect(store.getState().cart.promoCode).toBe('BIENVENUE10');
  expect(await screen.findByText('Code appliqué.')).toBeInTheDocument();
  expect(quoteCart).toHaveBeenLastCalledWith([item], undefined, 'fr', { promoCode: 'BIENVENUE10', email: null });
  expect(screen.getByText('Code promo BIENVENUE10').nextSibling).toHaveTextContent(/−30\s€/);   // eslint-disable-line testing-library/no-node-access
  expect(screen.getByText(/^Code BIENVENUE10 : −30\s€/)).toHaveClass('cartitem__code');
  fireEvent.click(screen.getByRole('button', { name: 'Retirer le code promo' }));
  expect(store.getState().cart.promoCode).toBeNull();
  await waitFor(() => expect(quoteCart).toHaveBeenLastCalledWith([item], undefined, 'fr', { promoCode: null, email: null }));
});

test('panier : code refusé par le devis → message traduit ; trop d’essais (429) → panier recalculé sans le code', async () => {
  const { unmount } = renderWith(<CartPage />, { items: [item], promoCode: 'NOEL2020' });
  expect(await screen.findByRole('alert')).toHaveTextContent('Ce code promo a expiré.');
  unmount();
  quoteCart.mockImplementation((items, country, lang, opts) => (opts?.promoCode
    ? Promise.reject(Object.assign(new Error('429'), { response: { status: 429, data: {} } }))
    : Promise.resolve({ data: plain })));
  renderWith(<CartPage />, { items: [item], promoCode: 'ESSAI99' });
  expect(await screen.findByRole('alert')).toHaveTextContent('Trop d’essais de codes promo');
  expect(screen.getAllByText(/300\s€/).length).toBeGreaterThan(0);
});

test('commande : code envoyé ; refus 400 PROMO_* affiché près du champ, puis retrait du code et paiement', async () => {
  createCheckout.mockRejectedValueOnce(Object.assign(new Error('400'), { response: { status: 400, data: { code: 'PROMO_ALREADY_USED', message: 'Déjà utilisé.' } } }));
  createCheckout.mockReturnValue(new Promise(() => {}));
  renderWith(<CheckoutPage />, { items: [item], promoCode: 'BIENVENUE10' });
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'camille@example.com' } });
  fireEvent.change(screen.getByLabelText('Prénom'), { target: { value: 'Camille' } });
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Essai' } });
  fireEvent.change(screen.getByLabelText(/^Téléphone/), { target: { value: '06 12 34 56 78' } });
  fireEvent.change(screen.getByLabelText('Adresse'), { target: { value: '12 rue des Arts' } });
  fireEvent.change(screen.getByLabelText('Code postal'), { target: { value: '75011' } });
  fireEvent.change(screen.getByLabelText('Ville'), { target: { value: 'Paris' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /J’accepte les/ }));
  await waitFor(() => expect(quoteCart).toHaveBeenCalledWith([item], undefined, 'fr', { promoCode: 'BIENVENUE10', email: 'camille@example.com' }));
  const pay = await screen.findByRole('button', { name: /Payer/ });
  await waitFor(() => expect(pay).toBeEnabled());
  fireEvent.click(pay);
  await waitFor(() => expect(createCheckout).toHaveBeenCalledWith(expect.objectContaining({ promoCode: 'BIENVENUE10', email: 'camille@example.com' })));
  const summary = screen.getByRole('complementary', { name: 'Récapitulatif' });
  expect(await within(summary).findByText('Vous avez déjà utilisé ce code promo : il ne sert qu’une fois par personne.')).toBeInTheDocument();
  expect(pay).toBeDisabled();
  fireEvent.click(within(summary).getByRole('button', { name: 'Retirer le code promo' }));
  await waitFor(() => expect(pay).toBeEnabled());
  fireEvent.click(pay);
  await waitFor(() => expect(createCheckout).toHaveBeenLastCalledWith(expect.objectContaining({ promoCode: null })));
});

test('détail de commande (espace client et suivi) : « Code promo X : −Y € » et remise sur la ligne', () => {
  const order = {
    number: 'MA-2026-0042', createdAt: '2026-12-20T10:00:00Z', status: 'payee', shipping: 0, total: 270, promoCode: 'BIENVENUE10', promoCodeDiscount: 30,
    items: [{ slug: 'confluence', title: 'Confluence', size: '29.7x21', frame: 'noir', sizeLabel: '21 × 29,7 cm', finishLabel: 'Tirage d’art encadré',
      quantity: 2, lineTotal: 270, codeDiscountUnit: 15 }],
    events: [],
  };
  renderWith(<OrderTracking order={order} />);
  expect(screen.getByText('Code promo BIENVENUE10').nextSibling).toHaveTextContent(/−30\s€/);   // eslint-disable-line testing-library/no-node-access
  expect(screen.getByText(/^Code BIENVENUE10 : −30\s€/)).toBeInTheDocument();
});
