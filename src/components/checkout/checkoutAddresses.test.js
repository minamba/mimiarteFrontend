import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import rootReducer from '../../lib/reducers/rootReducer';
import { AUTH_USER_LOADED } from '../../lib/actions/authActions';
import { ACCOUNT_FETCH_SUCCESS } from '../../lib/actions/accountActions';
import CheckoutPage, { initialShippingChoice } from './CheckoutPage';
import { createCheckout, quoteCart } from '../../lib/api/orderApi';
import { getAddresses } from '../../lib/api/accountApi';

// Paiement : choix de l'adresse de livraison dans le carnet (favorite présélectionnée) ou saisie,
// facturation « identique à l'adresse de livraison » par défaut.
jest.mock('../../lib/api/orderApi', () => ({
  ...jest.requireActual('../../lib/api/orderApi'),
  quoteCart: jest.fn(),
  createCheckout: jest.fn(),
}));
jest.mock('../../lib/api/accountApi', () => ({ getAddresses: jest.fn() }));
jest.mock('../../lib/api/siteModeApi', () => ({ getSiteMode: () => Promise.resolve({ data: { mode: 'ouvert', canBuy: true } }) }));
jest.mock('../../lib/analytics/tracker', () => ({ trackEvent: () => {} }));

const item = { key: 'le-grand-calme|papier|29.7x21|noir|sans', slug: 'le-grand-calme', artworkId: 7, title: 'Le grand calme',
  options: { support: 'papier', size: '29.7x21', frame: 'noir', mat: null }, quantity: 1, unitPrice: 150 };
const quote = {
  lines: [{ index: 0, available: true, title: 'Le grand calme', finishLabel: 'Tirage d’art encadré', sizeLabel: '21 × 29,7 cm', quantity: 1, lineTotal: 150 }],
  total: 150, canBuy: true, paymentMode: 'test', shippingCountries: ['FR', 'BE'], vatNotice: 'Prix TTC',
};
const maison = { id: 1, label: 'Maison', firstName: 'Camille', lastName: 'Essai', line1: '12 rue des Arts', postalCode: '75011', city: 'Paris', country: 'FR', isDefault: true };
const bureau = { id: 2, label: 'Bureau', firstName: 'Camille', lastName: 'Essai', line1: '8 rue du Bac', postalCode: '75007', city: 'Paris', country: 'FR', isDefault: false };
const lisbonne = { id: 3, label: 'Amis', firstName: 'Ana', lastName: 'Silva', line1: 'Rua Augusta 1', postalCode: '1100-053', city: 'Lisboa', country: 'PT', isDefault: false };
const session = {
  accessToken: 'jeton', expiresAt: new Date(Date.now() + 3600e3).toISOString(),
  user: { id: 'u1', email: 'camille@example.com', firstName: 'Camille', lastName: 'Essai', emailVerified: true, roles: ['Customer'] },
};

const profile = { email: 'camille@example.com', firstName: 'Camille', lastName: 'Essai', phone: '+33 6 12 34 56 78', country: 'FR' };

const renderCheckout = (signedIn, account = profile) => {
  const store = createStore(rootReducer, { cart: { items: [item] } });
  store.dispatch({ type: AUTH_USER_LOADED, payload: signedIn ? session : null });
  if (signedIn) store.dispatch({ type: ACCOUNT_FETCH_SUCCESS, payload: account });
  return render(<Provider store={store}><MemoryRouter><CheckoutPage /></MemoryRouter></Provider>);
};

const pay = async () => {
  fireEvent.click(screen.getByRole('checkbox', { name: /J’accepte les/ }));
  const button = await screen.findByRole('button', { name: /Payer/ });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
};

beforeEach(() => {
  quoteCart.mockReset(); createCheckout.mockReset(); getAddresses.mockReset();
  quoteCart.mockResolvedValue({ data: quote });
  // Pas de redirection réelle : la promesse ne se résout pas (jsdom ne sait pas naviguer).
  createCheckout.mockReturnValue(new Promise(() => {}));
});

test('choix initial : la favorite livrable, sinon la première livrable, sinon une nouvelle adresse', () => {
  const book = (shipping) => ({ shipping });
  expect(initialShippingChoice(book([maison, bureau]), ['FR'])).toBe('1');
  expect(initialShippingChoice(book([{ ...lisbonne, isDefault: true }, bureau]), ['FR'])).toBe('2');
  expect(initialShippingChoice(book([lisbonne]), ['FR'])).toBe('new');
  expect(initialShippingChoice(null, ['FR'])).toBe('new');
});

test('client connecté : une seule adresse de facturation (celle du compte), livraison identique par défaut, puis au choix dans le carnet', async () => {
  getAddresses.mockResolvedValue({ data: { shipping: [maison, bureau, lisbonne], billing: null, billingSameAsShipping: true } });
  renderCheckout(true);

  const billingBlock = screen.getByRole('group', { name: 'Adresse de facturation' });
  expect(await within(billingBlock).findByRole('button', { name: 'Utiliser une autre adresse pour cette commande' })).toBeInTheDocument();
  expect(within(billingBlock).queryByRole('radio')).not.toBeInTheDocument();   // pas de carnet pour la facturation
  expect(screen.queryByLabelText('Adresse')).not.toBeInTheDocument();
  const same = screen.getByRole('checkbox', { name: 'Identique à l’adresse de facturation' });
  expect(same).toBeChecked();
  expect(screen.queryByRole('radiogroup', { name: 'Choisir l’adresse de livraison' })).not.toBeInTheDocument();

  // Livraison à part : carnet, adresse hors zone grisée.
  fireEvent.click(same);
  const shipGroup = screen.getByRole('radiogroup', { name: 'Choisir l’adresse de livraison' });
  await waitFor(() => expect(within(shipGroup).getByRole('radio', { name: /^Amis/ })).toBeDisabled());
  expect(within(shipGroup).getByText('Nous ne livrons pas encore dans ce pays.')).toBeInTheDocument();
  fireEvent.click(within(shipGroup).getByRole('radio', { name: /^Bureau/ }));
  await pay();
  await waitFor(() => expect(createCheckout).toHaveBeenCalled());
  const body = createCheckout.mock.calls[0][0];
  expect(body).toEqual(expect.objectContaining({ shippingAddressId: 2, billingSameAsShipping: false, email: 'camille@example.com', acceptTerms: true }));
  expect(body.billingAddress).toEqual(expect.objectContaining({ line1: maison.line1, city: maison.city }));   // facturation = favorite
});

test('client connecté : livraison identique, la commande part avec l’id de l’adresse du compte', async () => {
  getAddresses.mockResolvedValue({ data: { shipping: [maison, bureau], billing: null, billingSameAsShipping: true } });
  renderCheckout(true);
  await screen.findByRole('button', { name: 'Utiliser une autre adresse pour cette commande' });
  await pay();
  await waitFor(() => expect(createCheckout).toHaveBeenCalled());
  const body = createCheckout.mock.calls[0][0];
  expect(body).toEqual(expect.objectContaining({ shippingAddressId: 1, billingSameAsShipping: true }));
  expect(body.shippingAddress).toBeUndefined();
  expect(body.billingAddress).toBeUndefined();
});

test('client connecté : nouvelle adresse enregistrée dans le carnet et facturation saisie à part', async () => {
  getAddresses.mockResolvedValue({ data: { shipping: [maison], billing: null, billingSameAsShipping: true } });
  renderCheckout(true);

  await screen.findByRole('button', { name: 'Utiliser une autre adresse pour cette commande' });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Identique à l’adresse de facturation' }));
  const shippingBlock = screen.getByRole('group', { name: 'Adresse de livraison' });
  fireEvent.click(within(shippingBlock).getByRole('radio', { name: 'Nouvelle adresse' }));
  fireEvent.change(within(shippingBlock).getByLabelText('Adresse'), { target: { value: '3 place Flagey' } });
  fireEvent.change(within(shippingBlock).getByLabelText('Code postal'), { target: { value: '1050' } });
  fireEvent.change(within(shippingBlock).getByLabelText('Ville'), { target: { value: 'Ixelles' } });
  await waitFor(() => expect(within(within(shippingBlock).getByLabelText('Pays')).getByRole('option', { name: 'Belgique' })).toBeInTheDocument());
  fireEvent.change(within(shippingBlock).getByLabelText('Pays'), { target: { value: 'BE' } });
  fireEvent.click(within(shippingBlock).getByRole('checkbox', { name: 'Enregistrer dans mes adresses' }));

  const billingBlock = screen.getByRole('group', { name: 'Adresse de facturation' });
  fireEvent.click(within(billingBlock).getByRole('button', { name: 'Utiliser une autre adresse pour cette commande' }));
  expect(within(billingBlock).getByLabelText('Nom')).toHaveValue('Essai');   // nom des coordonnées proposé
  // Société et complément repliés au paiement (audit conversion du 23/12/2026) : un clic les ouvre.
  expect(within(billingBlock).queryByLabelText(/Société/)).toBeNull();
  fireEvent.click(within(billingBlock).getByRole('button', { name: '+ Ajouter une société ou un complément d’adresse' }));
  fireEvent.change(within(billingBlock).getByLabelText(/Société/), { target: { value: 'Atelier Essai' } });
  fireEvent.change(within(billingBlock).getByLabelText('Adresse'), { target: { value: '5 quai Sud' } });
  fireEvent.change(within(billingBlock).getByLabelText('Code postal'), { target: { value: '69002' } });
  fireEvent.change(within(billingBlock).getByLabelText('Ville'), { target: { value: 'Lyon' } });

  await pay();
  await waitFor(() => expect(createCheckout).toHaveBeenCalled());
  const body = createCheckout.mock.calls[0][0];
  expect(body.shippingAddressId).toBeUndefined();
  expect(body.shippingAddress).toEqual(expect.objectContaining({ line1: '3 place Flagey', postalCode: '1050', city: 'Ixelles', country: 'BE' }));
  expect(body.saveShippingAddress).toBe(true);
  expect(body.billingSameAsShipping).toBe(false);
  expect(body.billingAddress).toEqual(expect.objectContaining({ company: 'Atelier Essai', line1: '5 quai Sud', city: 'Lyon', lastName: 'Essai' }));
});

test('invité : saisie de l’adresse, refus d’un code postal français invalide avant tout envoi', async () => {
  renderCheckout(false);
  expect(getAddresses).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'invite@example.com' } });
  fireEvent.change(screen.getByLabelText('Prénom'), { target: { value: 'Léa' } });
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Invitée' } });
  fireEvent.change(screen.getByLabelText(/^Téléphone/), { target: { value: '06 12 34 56 78' } });
  fireEvent.change(screen.getByLabelText('Adresse'), { target: { value: '1 rue Neuve' } });
  fireEvent.change(screen.getByLabelText('Code postal'), { target: { value: '750' } });
  fireEvent.change(screen.getByLabelText('Ville'), { target: { value: 'Paris' } });
  expect(screen.queryByRole('checkbox', { name: 'Enregistrer dans mes adresses' })).not.toBeInTheDocument();
  // Formulaire court : société et complément repliés, champs remplissables automatiquement (autocomplete).
  expect(screen.queryByLabelText(/Société/)).toBeNull();
  expect(screen.queryByLabelText(/Complément/)).toBeNull();
  expect(screen.getByLabelText('E-mail')).toHaveAttribute('autocomplete', 'email');
  expect(screen.getByLabelText(/^Téléphone/)).toHaveAttribute('autocomplete', 'tel');
  expect(screen.getByLabelText('Code postal')).toHaveAttribute('autocomplete', 'postal-code');
  expect(screen.getByLabelText('Ville')).toHaveAttribute('autocomplete', 'address-level2');

  fireEvent.click(screen.getByRole('checkbox', { name: /J’accepte les/ }));
  expect(await screen.findByText('Adresse de facturation : code postal invalide (5 chiffres en France).')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Payer/ })).toBeDisabled();
  expect(createCheckout).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText('Code postal'), { target: { value: '75001' } });
  await waitFor(() => expect(screen.getByRole('button', { name: /Payer/ })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: /Payer/ }));
  await waitFor(() => expect(createCheckout).toHaveBeenCalledWith(expect.objectContaining({
    billingSameAsShipping: true, saveShippingAddress: false, refuseOffers: false,
    shippingAddress: expect.objectContaining({ line1: '1 rue Neuve', postalCode: '75001', city: 'Paris', country: 'FR' }),
  })));
});

test('offres : case de refus décochée par défaut, cochée elle est transmise', async () => {
  renderCheckout(false);
  const refuse = screen.getByRole('checkbox', { name: /Je ne souhaite pas recevoir par e-mail les nouveautés/ });
  expect(refuse).not.toBeChecked();
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'invite@example.com' } });
  fireEvent.change(screen.getByLabelText('Prénom'), { target: { value: 'Léa' } });
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Invitée' } });
  fireEvent.change(screen.getByLabelText(/^Téléphone/), { target: { value: '+33 6 12 34 56 78' } });
  fireEvent.change(screen.getByLabelText('Adresse'), { target: { value: '1 rue Neuve' } });
  fireEvent.change(screen.getByLabelText('Code postal'), { target: { value: '75001' } });
  fireEvent.change(screen.getByLabelText('Ville'), { target: { value: 'Paris' } });
  fireEvent.click(refuse);
  await pay();
  await waitFor(() => expect(createCheckout).toHaveBeenCalledWith(expect.objectContaining({ refuseOffers: true })));
});

test('invité : téléphone obligatoire et vérifié avant tout envoi', async () => {
  renderCheckout(false);
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'invite@example.com' } });
  fireEvent.change(screen.getByLabelText('Prénom'), { target: { value: 'Léa' } });
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Invitée' } });
  fireEvent.change(screen.getByLabelText('Adresse'), { target: { value: '1 rue Neuve' } });
  fireEvent.change(screen.getByLabelText('Code postal'), { target: { value: '75001' } });
  fireEvent.change(screen.getByLabelText('Ville'), { target: { value: 'Paris' } });

  fireEvent.click(screen.getByRole('checkbox', { name: /J’accepte les/ }));
  const button = screen.getByRole('button', { name: /Payer/ });
  expect(await screen.findByText('Indiquez votre numéro de téléphone : il sert uniquement au livreur.')).toBeInTheDocument();
  expect(button).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/^Téléphone/), { target: { value: '12ab' } });
  expect(await screen.findByText('Le numéro de téléphone n’est pas valide.')).toBeInTheDocument();
  expect(button).toBeDisabled();
  expect(createCheckout).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText(/^Téléphone/), { target: { value: '06 12 34 56 78' } });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(createCheckout).toHaveBeenCalledWith(expect.objectContaining({ phone: '06 12 34 56 78' })));
});

test('client connecté : coordonnées du compte en lecture seule ; sans téléphone, renvoi vers « Mes informations »', async () => {
  getAddresses.mockResolvedValue({ data: { shipping: [maison], billing: null, billingSameAsShipping: true } });
  renderCheckout(true, { ...profile, phone: null });

  const contact = screen.getByRole('group', { name: 'Vos coordonnées' });
  expect(within(contact).queryByRole('textbox')).not.toBeInTheDocument();
  expect(within(contact).getByText('Camille')).toBeInTheDocument();
  expect(within(contact).getByRole('alert')).toHaveTextContent('téléphone sont nécessaires');
  expect(within(contact).getByRole('link', { name: /Mes informations/ })).toHaveAttribute('href', '/account');

  fireEvent.click(screen.getByRole('checkbox', { name: /J’accepte les/ }));
  expect(screen.getByRole('button', { name: /Payer/ })).toBeDisabled();
  expect(createCheckout).not.toHaveBeenCalled();
});

test('le bouton « Payer » reste grisé tant que les conditions générales de vente ne sont pas acceptées', async () => {
  getAddresses.mockResolvedValue({ data: { shipping: [maison], billing: null, billingSameAsShipping: true } });
  renderCheckout(true);
  const button = await screen.findByRole('button', { name: /Payer/ });
  await screen.findByRole('button', { name: 'Utiliser une autre adresse pour cette commande' });
  expect(button).toBeDisabled();
  expect(screen.getByText('Acceptez les conditions générales de vente pour continuer.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox', { name: /J’accepte les/ }));
  await waitFor(() => expect(button).toBeEnabled());
});

test('paiement : « Société » et « Complément » repliés s’ouvrent d’un clic et partent avec l’adresse', async () => {
  renderCheckout(false);
  // Invité : l'adresse saisie est dans le bloc facturation (livraison identique par défaut).
  const shippingBlock = screen.getByRole('group', { name: 'Adresse de facturation' });
  fireEvent.click(within(shippingBlock).getByRole('button', { name: '+ Ajouter une société ou un complément d’adresse' }));
  expect(within(shippingBlock).getByLabelText(/Société/)).toHaveAttribute('autocomplete', 'organization');
  fireEvent.change(within(shippingBlock).getByLabelText(/Complément/), { target: { value: 'Bât. B' } });
  expect(within(shippingBlock).queryByRole('button', { name: /Ajouter une société/ })).toBeNull();
  expect(within(shippingBlock).getByLabelText(/Complément/)).toHaveAttribute('autocomplete', 'address-line2');
  expect(within(shippingBlock).getByLabelText(/Complément/)).toHaveValue('Bât. B');
});

test('commande refusée 503 PRIX_INDISPONIBLES (Min’s, 24/12/2026) : message, « Payer » désactivé, une seule tentative', async () => {
  getAddresses.mockResolvedValue({ data: { shipping: [maison], billing: null, billingSameAsShipping: true } });
  createCheckout.mockRejectedValue({ response: { status: 503, data: { code: 'PRIX_INDISPONIBLES', message: 'brut du serveur' } } });
  renderCheckout(true);
  await pay();
  expect(await screen.findByText('Commande momentanément indisponible, réessayez dans quelques minutes.')).toBeInTheDocument();
  const button = screen.getByRole('button', { name: /Payer/ });
  expect(button).toBeDisabled();
  expect(screen.queryByText('brut du serveur')).not.toBeInTheDocument();
  fireEvent.click(button);
  expect(createCheckout).toHaveBeenCalledTimes(1);
});
