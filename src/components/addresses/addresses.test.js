import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import rootReducer from '../../lib/reducers/rootReducer';
import { ACCOUNT_FETCH_SUCCESS } from '../../lib/actions/accountActions';
import AddressForm from './AddressForm';
import { EMPTY_ADDRESS, isShippable, oneLine, toPayload, validateAddress } from './addressRules';
import AddressesPage from '../account/AddressesPage';
import {
  addAddress, deleteAddress, getAddresses, setBillingAddress, setFavoriteAddress,
} from '../../lib/api/accountApi';

jest.mock('../../lib/api/accountApi', () => {
  const fns = {
    getAddresses: jest.fn(), addAddress: jest.fn(), updateAddress: jest.fn(), deleteAddress: jest.fn(),
    setFavoriteAddress: jest.fn(), setBillingAddress: jest.fn(),
  };
  return {
    ...fns,
    accountAddressApi: {
      add: (...a) => fns.addAddress(...a),
      update: (...a) => fns.updateAddress(...a),
      remove: (...a) => fns.deleteAddress(...a),
      favorite: (...a) => fns.setFavoriteAddress(...a),
      billing: (...a) => fns.setBillingAddress(...a),
    },
  };
});

// jsdom ne connaît pas showModal : la fenêtre s'ouvre en posant l'attribut « open ».
beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  }
});

const valid = { ...EMPTY_ADDRESS, lastName: 'Essai', line1: '12 rue des Arts', postalCode: '75011', city: 'Paris', country: 'FR' };

// ------------------------------------------------------------------ règles

test('validation : champs obligatoires, code postal français, pays connu, téléphone', () => {
  expect(validateAddress(valid)).toBeNull();
  expect(validateAddress({ ...valid, lastName: '' })).toBe('Indiquez le nom du destinataire.');
  expect(validateAddress({ ...valid, lastName: '' }, { requireName: false })).toBeNull();   // paiement : nom des coordonnées
  expect(validateAddress({ ...valid, line1: '  ' })).toBe('Indiquez l’adresse (numéro et rue).');
  expect(validateAddress({ ...valid, postalCode: '' })).toBe('Indiquez le code postal.');
  expect(validateAddress({ ...valid, city: '' })).toBe('Indiquez la ville.');
  expect(validateAddress({ ...valid, postalCode: '7501' })).toBe('Code postal invalide (5 chiffres en France).');
  expect(validateAddress({ ...valid, country: 'BE', postalCode: '1050' })).toBeNull();
  expect(validateAddress({ ...valid, country: 'ZZ' })).toBe('Ce pays n’est pas proposé.');
  expect(validateAddress({ ...valid, phone: 'abc' })).toBe('Le numéro de téléphone n’est pas valide.');
});

test('envoi : espaces retirés, champs vides à null ; résumé et zone de livraison', () => {
  expect(toPayload({ ...valid, line2: '  ', city: ' Paris ' })).toEqual(expect.objectContaining({ line2: null, city: 'Paris', label: null }));
  expect(oneLine({ ...valid, label: 'Maison', firstName: 'Camille' })).toBe('Maison — Camille Essai, 12 rue des Arts, 75011 Paris, France');
  expect(isShippable({ country: 'PT' }, ['FR', 'BE'])).toBe(false);
  expect(isShippable({ country: 'BE' }, ['FR', 'BE'])).toBe(true);
});

test('formulaire réutilisable : champs contrôlés et liste des pays', () => {
  const Harness = () => {
    const [v, setV] = useState(EMPTY_ADDRESS);
    return <><AddressForm value={v} onChange={setV} withLabel /><output>{JSON.stringify(v)}</output></>;
  };
  render(<Harness />);
  fireEvent.change(screen.getByLabelText('Adresse'), { target: { value: '12 rue des Arts' } });
  fireEvent.change(screen.getByLabelText(/Libellé/), { target: { value: 'Maison' } });
  fireEvent.change(screen.getByLabelText('Pays'), { target: { value: 'BE' } });
  const out = JSON.parse(screen.getByRole('status', { hidden: true }).textContent);
  expect(out).toEqual(expect.objectContaining({ line1: '12 rue des Arts', label: 'Maison', country: 'BE' }));
  expect(within(screen.getByLabelText('Pays')).getByRole('option', { name: 'Belgique' })).toBeInTheDocument();
});

// ------------------------------------------------------------------ carnet de l'espace client

const maison = { id: 1, label: 'Maison', firstName: 'Camille', lastName: 'Essai', company: null, line1: '12 rue des Arts', line2: null, postalCode: '75011', city: 'Paris', country: 'FR', phone: null, isDefault: true };
const bureau = { id: 2, label: 'Bureau', firstName: 'Camille', lastName: 'Essai', company: 'Atelier', line1: '8 rue du Bac', line2: null, postalCode: '75007', city: 'Paris', country: 'FR', phone: null, isDefault: false };
const lisbonne = { id: 3, label: 'Amis', firstName: 'Ana', lastName: 'Silva', company: null, line1: 'Rua Augusta 1', line2: null, postalCode: '1100-053', city: 'Lisboa', country: 'PT', phone: null, isDefault: false };
const book = (shipping, extra = {}) => ({
  shipping, billing: null, billingSameAsShipping: true, effectiveBilling: shipping[0] ?? null, maxShipping: 10, shippingCountries: ['FR', 'BE'], ...extra,
});

const renderPage = () => {
  const store = createStore(rootReducer);
  store.dispatch({ type: ACCOUNT_FETCH_SUCCESS, payload: { email: 'camille@example.com', firstName: 'Camille', lastName: 'Essai', phone: null }, meta: { userId: 'u1' } });
  return render(<Provider store={store}><AddressesPage /></Provider>);
};

beforeEach(() => {
  [getAddresses, addAddress, deleteAddress, setFavoriteAddress, setBillingAddress].forEach((f) => f.mockReset());
});

test('carnet : favorite en premier avec son étoile, hors zone signalé, « Définir comme favorite »', async () => {
  getAddresses.mockResolvedValue({ data: book([maison, bureau, lisbonne]) });
  setFavoriteAddress.mockResolvedValue({ data: book([{ ...bureau, isDefault: true }, { ...maison, isDefault: false }, lisbonne]) });
  renderPage();

  const cards = await screen.findAllByRole('listitem');
  expect(cards[0]).toHaveTextContent('Maison');
  expect(within(cards[0]).getByText('Favorite')).toBeInTheDocument();
  expect(within(cards[0]).queryByRole('button', { name: /Définir comme favorite/ })).not.toBeInTheDocument();
  expect(within(cards[2]).getByText(/Hors de notre zone de livraison/)).toBeInTheDocument();
  // Pas encore d'adresse de facturation : la livraison favorite en tient lieu (ancien réglage), signalé tel quel.
  expect(screen.queryByText('Reprend l’adresse de livraison favorite')).not.toBeInTheDocument();   // la facturation est la référence

  fireEvent.click(within(cards[1]).getByRole('button', { name: /Définir comme favorite/ }));
  await waitFor(() => expect(setFavoriteAddress).toHaveBeenCalledWith(2));
  expect(await screen.findByRole('status')).toHaveTextContent('« Bureau » est maintenant l’adresse favorite.');
  expect(within(screen.getAllByRole('listitem')[0]).getByText('Favorite')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Bureau');
});

test('carnet : supprimer demande confirmation, puis la liste est mise à jour', async () => {
  getAddresses.mockResolvedValue({ data: book([maison, bureau]) });
  deleteAddress.mockResolvedValue({ data: book([{ ...bureau, isDefault: true }]) });
  renderPage();

  fireEvent.click(await screen.findByRole('button', { name: 'Supprimer l’adresse Maison' }));
  const dialog = screen.getByRole('dialog', { name: 'Supprimer cette adresse ?' });
  expect(dialog).toHaveTextContent('la plus récente des autres adresses le deviendra');
  expect(deleteAddress).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));

  await waitFor(() => expect(deleteAddress).toHaveBeenCalledWith(1));
  expect(await screen.findByText('Adresse de livraison supprimée.')).toBeInTheDocument();
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
  expect(within(screen.getAllByRole('listitem')[0]).getByText('Favorite')).toBeInTheDocument();
});

test('carnet : ajouter une adresse (validation avant envoi, nom du client proposé)', async () => {
  getAddresses.mockResolvedValue({ data: book([]) });
  addAddress.mockResolvedValue({ data: book([{ ...maison }]) });
  renderPage();

  fireEvent.click(await screen.findByRole('button', { name: /Ajouter une adresse/ }));
  const dialog = screen.getByRole('dialog', { name: 'Nouvelle adresse de livraison' });
  expect(within(dialog).getByLabelText('Nom')).toHaveValue('Essai');
  // Première adresse : favorite d'office.
  expect(within(dialog).getByRole('checkbox', { name: /favorite/ })).toBeChecked();

  fireEvent.change(within(dialog).getByLabelText('Adresse'), { target: { value: '12 rue des Arts' } });
  fireEvent.change(within(dialog).getByLabelText('Code postal'), { target: { value: '7501' } });
  fireEvent.change(within(dialog).getByLabelText('Ville'), { target: { value: 'Paris' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('Code postal invalide (5 chiffres en France).');
  expect(addAddress).not.toHaveBeenCalled();

  fireEvent.change(within(dialog).getByLabelText('Code postal'), { target: { value: '75011' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(addAddress).toHaveBeenCalledWith(expect.objectContaining({
    line1: '12 rue des Arts', postalCode: '75011', city: 'Paris', country: 'FR', lastName: 'Essai', isDefault: true,
  })));
  expect(await screen.findByText('Adresse de livraison ajoutée.')).toBeInTheDocument();
});

test('facturation : toujours une adresse complète (plus de case « identique »), préremplie avec la favorite', async () => {
  getAddresses.mockResolvedValue({ data: book([maison]) });
  const billing = { ...maison, id: 9, label: null, company: 'Atelier Essai', line1: '5 quai Sud', postalCode: '69002', city: 'Lyon', isDefault: false };
  setBillingAddress.mockResolvedValue({ data: book([maison], { billing, billingSameAsShipping: false, effectiveBilling: billing }) });
  renderPage();

  fireEvent.click(await screen.findByRole('button', { name: 'Modifier l’adresse de facturation' }));
  const dialog = screen.getByRole('dialog', { name: 'Adresse de facturation' });
  expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();
  expect(within(dialog).getByLabelText('Adresse')).toHaveValue('12 rue des Arts');   // départ : la favorite
  fireEvent.change(within(dialog).getByLabelText(/Société/), { target: { value: 'Atelier Essai' } });
  fireEvent.change(within(dialog).getByLabelText('Adresse'), { target: { value: '5 quai Sud' } });
  fireEvent.change(within(dialog).getByLabelText('Code postal'), { target: { value: '69002' } });
  fireEvent.change(within(dialog).getByLabelText('Ville'), { target: { value: 'Lyon' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(setBillingAddress).toHaveBeenCalledWith({
    sameAsShipping: false,
    address: expect.objectContaining({ company: 'Atelier Essai', line1: '5 quai Sud', city: 'Lyon', lastName: 'Essai' }),
  }));
  expect(await screen.findByText('Adresse de facturation enregistrée.')).toBeInTheDocument();
  expect(screen.getByText(/5 quai Sud/)).toBeInTheDocument();
});

test('livraison : « Identique à l’adresse de facturation » coché = pas de formulaire, enregistrement direct', async () => {
  const billing = { ...maison, id: 9, label: null, company: 'Atelier Essai', line1: '5 quai Sud', postalCode: '69002', city: 'Lyon', isDefault: false };
  getAddresses.mockResolvedValue({ data: book([maison], { billing, billingSameAsShipping: false, effectiveBilling: billing }) });
  addAddress.mockResolvedValue({ data: book([maison], { billing, billingSameAsShipping: false }) });
  renderPage();

  fireEvent.click(await screen.findByRole('button', { name: /Ajouter une adresse/ }));
  const dialog = screen.getByRole('dialog', { name: 'Nouvelle adresse de livraison' });
  const same = within(dialog).getByRole('checkbox', { name: 'Identique à l’adresse de facturation' });
  expect(same).not.toBeChecked();   // une adresse existe déjà : formulaire libre par défaut
  expect(within(dialog).getByLabelText('Adresse')).toHaveValue('');

  fireEvent.click(same);
  expect(within(dialog).queryByLabelText('Adresse')).not.toBeInTheDocument();   // plus de formulaire
  expect(dialog).toHaveTextContent('5 quai Sud');                               // rappel de la facturation

  fireEvent.click(same);
  expect(within(dialog).getByLabelText('Adresse')).toHaveValue('');              // décoché : saisie d'avant

  fireEvent.click(same);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(addAddress).toHaveBeenCalledWith(expect.objectContaining({
    line1: '5 quai Sud', postalCode: '69002', city: 'Lyon', company: 'Atelier Essai', lastName: 'Essai',
  })));
});

test('livraison : première adresse, « identique » coché d’office ; décocher ouvre le formulaire', async () => {
  const billing = { ...maison, id: 9, label: null, line1: '5 quai Sud', postalCode: '69002', city: 'Lyon', isDefault: false };
  getAddresses.mockResolvedValue({ data: book([], { billing, billingSameAsShipping: false, effectiveBilling: billing }) });
  renderPage();

  fireEvent.click(await screen.findByRole('button', { name: /Ajouter une adresse/ }));
  const dialog = screen.getByRole('dialog', { name: 'Nouvelle adresse de livraison' });
  const same = within(dialog).getByRole('checkbox', { name: 'Identique à l’adresse de facturation' });
  expect(same).toBeChecked();
  expect(within(dialog).queryByLabelText('Adresse')).not.toBeInTheDocument();
  fireEvent.click(same);
  expect(within(dialog).getByLabelText('Adresse')).toBeInTheDocument();
});

test('livraison : ancien réglage (facturation = livraison favorite), la case est quand même proposée', async () => {
  getAddresses.mockResolvedValue({ data: book([maison]) });   // billing null, billingSameAsShipping true
  renderPage();

  fireEvent.click(await screen.findByRole('button', { name: /Ajouter une adresse/ }));
  const dialog = screen.getByRole('dialog', { name: 'Nouvelle adresse de livraison' });
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Identique à l’adresse de facturation' }));
  expect(dialog).toHaveTextContent('12 rue des Arts');
  expect(within(dialog).queryByLabelText('Adresse')).not.toBeInTheDocument();
});
