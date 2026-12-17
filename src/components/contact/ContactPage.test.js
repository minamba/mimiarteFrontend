import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import rootReducer from '../../lib/reducers/rootReducer';
import ContactPage from './ContactPage';
import { sendContact } from '../../lib/api/contactApi';

jest.mock('../../lib/api/contactApi', () => ({ sendContact: jest.fn() }));

const renderPage = (path = '/contact') => render(
  <Provider store={createStore(rootReducer)}><MemoryRouter initialEntries={[path]}><ContactPage /></MemoryRouter></Provider>,
);

beforeEach(() => sendContact.mockReset());

test('le bouton reste grisé tant que le formulaire est incomplet, puis le message part', async () => {
  sendContact.mockResolvedValue({ data: { sent: true } });
  renderPage();
  const button = screen.getByRole('button', { name: 'Envoyer mon message' });
  expect(button).toBeDisabled();
  expect(screen.getByText('Indiquez votre nom.')).toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Léa Martin' } });
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'lea@example.com' } });
  fireEvent.change(screen.getByLabelText('Sujet'), { target: { value: 'commande' } });
  fireEvent.change(screen.getByLabelText(/N° de commande/), { target: { value: 'ma-2026-0001' } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Bonjour, où en est ma commande ?' } });
  expect(button).toBeEnabled();
  fireEvent.click(button);

  await waitFor(() => expect(sendContact).toHaveBeenCalledWith(expect.objectContaining({
    name: 'Léa Martin', email: 'lea@example.com', subject: 'commande', orderNumber: 'ma-2026-0001', website: '',
  })));
  expect(await screen.findByText(/c’est bien reçu/)).toBeInTheDocument();
});

test('le numéro de commande n’est demandé que pour les sujets liés à une commande', () => {
  renderPage('/contact?sujet=partenariat');
  expect(screen.queryByLabelText(/N° de commande/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Sujet'), { target: { value: 'livraison' } });
  expect(screen.getByLabelText(/N° de commande/)).toBeInTheDocument();
});

test('une erreur du serveur est affichée', async () => {
  sendContact.mockRejectedValue({ response: { status: 429, data: { message: 'Vous avez envoyé plusieurs messages.' } } });
  renderPage();
  fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'Léa' } });
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'lea@example.com' } });
  fireEvent.change(screen.getByLabelText('Sujet'), { target: { value: 'autre' } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Une question générale.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Envoyer mon message' }));
  expect(await screen.findByText('Vous avez envoyé plusieurs messages.')).toBeInTheDocument();
});
