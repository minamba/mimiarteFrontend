import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import CustomerDetailPage from './CustomerDetailPage';
import {
  addCustomerAddress, deleteCustomerAddress, getCustomer, setCustomerBillingAddress, setCustomerFavoriteAddress,
  setCustomerOffersEmail, updateCustomerContact,
} from '../../../lib/api/customerAdminApi';

// Fiche client de l'admin : chaque carte se modifie dans une fenêtre, puis la fiche est relue et un message s'affiche.
jest.mock('../../../lib/api/customerAdminApi', () => {
  const fns = {
    getCustomer: jest.fn(), updateCustomerContact: jest.fn(), setCustomerOffersEmail: jest.fn(),
    setCustomerBillingAddress: jest.fn(), addCustomerAddress: jest.fn(), updateCustomerAddress: jest.fn(),
    deleteCustomerAddress: jest.fn(), setCustomerFavoriteAddress: jest.fn(),
  };
  return {
    ...fns,
    customerAddressApi: (id) => ({
      add: (data) => fns.addCustomerAddress(id, data),
      update: (addressId, data) => fns.updateCustomerAddress(id, addressId, data),
      remove: (addressId) => fns.deleteCustomerAddress(id, addressId),
      favorite: (addressId) => fns.setCustomerFavoriteAddress(id, addressId),
      billing: (data) => fns.setCustomerBillingAddress(id, data),
    }),
  };
});
jest.mock('../../../lib/api/orderAdminApi', () => ({ searchOrders: () => Promise.resolve({ data: { found: 0, items: [] } }) }));
// Carte « Accès et sécurité » : compte du serveur d'identité, testée ailleurs.
jest.mock('../users/AccountPanel', () => () => <article aria-label="Accès et sécurité" />);

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  }
});

const maison = { id: 1, label: 'Maison', firstName: 'Camille', lastName: 'Essai', company: null, line1: '12 rue des Arts', line2: null, postalCode: '75011', city: 'Paris', country: 'FR', phone: null, isDefault: true };
const bureau = { id: 2, label: 'Bureau', firstName: 'Camille', lastName: 'Essai', company: null, line1: '8 rue du Bac', line2: null, postalCode: '75007', city: 'Paris', country: 'FR', phone: null, isDefault: false };

const fiche = (over = {}) => ({
  customer: { id: 3, userId: 'u3', email: 'camille@example.com', emailConfirmed: true, firstName: 'Camille', lastName: 'Essai', offersEmail: false, createdAt: '2026-12-15T10:00:00Z', lastSeenAt: null },
  phone: null,
  addresses: { shipping: [maison, bureau], billing: null, billingSameAsShipping: true, maxShipping: 10, shippingCountries: ['FR'] },
  offersEmailUpdatedAt: null, updatedAt: null, consents: [],
  ...over,
});

const renderFiche = () => render(
  <MemoryRouter initialEntries={['/admin/customers/3']}>
    <Routes><Route path="/admin/customers/:id" element={<CustomerDetailPage />} /></Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  [getCustomer, updateCustomerContact, setCustomerOffersEmail, setCustomerBillingAddress, addCustomerAddress,
    deleteCustomerAddress, setCustomerFavoriteAddress].forEach((f) => f.mockReset());
});

test('les cartes ont un crayon accessible, la facturation et le carnet de livraison sont affichés', async () => {
  getCustomer.mockResolvedValue({ data: fiche() });
  renderFiche();
  expect(await screen.findByRole('heading', { name: 'Adresse de facturation' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Adresses de livraison' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Modifier le contact' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Modifier l’adresse de facturation' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Modifier l’adresse Maison' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Supprimer l’adresse Bureau' })).toBeInTheDocument();
  expect(screen.queryByText('Reprend l’adresse de livraison favorite')).not.toBeInTheDocument();   // la facturation est la référence
});

test('contact : la fenêtre enregistre prénom, nom et téléphone, puis la fiche est relue avec un message', async () => {
  getCustomer.mockResolvedValueOnce({ data: fiche() }).mockResolvedValueOnce({ data: fiche({ phone: '06 12 34 56 78' }) });
  updateCustomerContact.mockResolvedValue({ data: {} });
  renderFiche();

  fireEvent.click(await screen.findByRole('button', { name: 'Modifier le contact' }));
  const dialog = screen.getByRole('dialog', { name: 'Modifier le contact' });
  expect(dialog).toHaveTextContent('« Accès et sécurité »');   // l'e-mail se change sur le compte
  fireEvent.change(within(dialog).getByLabelText(/Téléphone/), { target: { value: '06 12 34 56 78' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(updateCustomerContact).toHaveBeenCalledWith('3', { firstName: 'Camille', lastName: 'Essai', phone: '06 12 34 56 78' }));
  expect(await screen.findByText('Contact enregistré.')).toBeInTheDocument();
  expect(await screen.findByRole('link', { name: '06 12 34 56 78' })).toBeInTheDocument();
  expect(getCustomer).toHaveBeenCalledTimes(2);
});

test('e-mails d’offres : inscription après une confirmation qui rappelle la demande du client', async () => {
  getCustomer.mockResolvedValue({ data: fiche() });
  setCustomerOffersEmail.mockResolvedValue({ data: { offersEmail: true } });
  renderFiche();

  fireEvent.click(await screen.findByRole('button', { name: 'Inscrire' }));
  const dialog = screen.getByRole('dialog', { name: 'Inscrire aux e-mails d’offres ?' });
  expect(dialog).toHaveTextContent('uniquement à la demande du client');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Inscrire' }));
  await waitFor(() => expect(setCustomerOffersEmail).toHaveBeenCalledWith('3', true));
  expect(await screen.findByText(/Client inscrit aux e-mails d’offres/)).toBeInTheDocument();
});

test('livraison : favorite, ajout et suppression passent par l’API de la fiche', async () => {
  getCustomer.mockResolvedValue({ data: fiche() });
  const book = { shipping: [maison], billing: null, billingSameAsShipping: true };
  setCustomerFavoriteAddress.mockResolvedValue({ data: book });
  deleteCustomerAddress.mockResolvedValue({ data: book });
  addCustomerAddress.mockResolvedValue({ data: book });
  renderFiche();

  fireEvent.click(await screen.findByRole('button', { name: /Définir comme favorite/ }));
  await waitFor(() => expect(setCustomerFavoriteAddress).toHaveBeenCalledWith(3, 2));
  expect(await screen.findByText('« Bureau » est maintenant l’adresse favorite.')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Supprimer l’adresse Bureau' }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Supprimer cette adresse ?' })).getByRole('button', { name: 'Supprimer' }));
  await waitFor(() => expect(deleteCustomerAddress).toHaveBeenCalledWith(3, 2));

  fireEvent.click(screen.getByRole('button', { name: /Ajouter une adresse/ }));
  const dialog = screen.getByRole('dialog', { name: 'Nouvelle adresse de livraison' });
  fireEvent.change(within(dialog).getByLabelText(/Libellé/), { target: { value: 'Atelier' } });
  fireEvent.change(within(dialog).getByLabelText('Adresse'), { target: { value: '3 place Flagey' } });
  fireEvent.change(within(dialog).getByLabelText('Code postal'), { target: { value: '1050' } });
  fireEvent.change(within(dialog).getByLabelText('Ville'), { target: { value: 'Ixelles' } });
  fireEvent.change(within(dialog).getByLabelText('Pays'), { target: { value: 'BE' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(addCustomerAddress).toHaveBeenCalledWith(3, expect.objectContaining({
    label: 'Atelier', line1: '3 place Flagey', postalCode: '1050', city: 'Ixelles', country: 'BE', lastName: 'Essai', isDefault: false,
  })));
  expect(await screen.findByText('Adresse de livraison ajoutée.')).toBeInTheDocument();
});

test('facturation : une erreur du serveur reste affichée dans la fenêtre', async () => {
  getCustomer.mockResolvedValue({ data: fiche() });
  setCustomerBillingAddress.mockRejectedValue({ response: { status: 400, data: { message: 'Ce pays n’est pas proposé.' } } });
  renderFiche();

  fireEvent.click(await screen.findByRole('button', { name: 'Modifier l’adresse de facturation' }));
  const dialog = screen.getByRole('dialog', { name: 'Adresse de facturation' });
  expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();   // la facturation est la référence : toujours saisie
  // Formulaire prérempli avec la livraison favorite.
  expect(within(dialog).getByLabelText('Adresse')).toHaveValue('12 rue des Arts');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(setCustomerBillingAddress).toHaveBeenCalledWith(3, expect.objectContaining({ sameAsShipping: false })));
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Ce pays n’est pas proposé.');
});
