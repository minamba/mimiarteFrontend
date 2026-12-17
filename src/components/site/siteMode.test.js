import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createStore } from 'redux';
import SiteModeGate, { SiteModeBanner } from './SiteModeGate';
import SiteModePage from '../admin/SiteModePage';
import { setSiteMode } from '../../lib/hooks/useSiteMode';
import { getAdminSiteMode, getSiteMode, updateSiteMode } from '../../lib/api/siteModeApi';

jest.mock('../../lib/api/siteModeApi', () => ({ getSiteMode: jest.fn(), getAdminSiteMode: jest.fn(), updateSiteMode: jest.fn() }));

const future = new Date(Date.now() + 3600 * 1000).toISOString();
const store = (admin) => createStore(() => ({ auth: admin ? { accessToken: 't', expiresAt: future, user: { roles: ['Admin'] } } : { accessToken: null } }));
const renderSite = (admin = false) => render(
  <Provider store={store(admin)}>
    <MemoryRouter>
      <SiteModeGate><SiteModeBanner /><p>Contenu du site</p></SiteModeGate>
    </MemoryRouter>
  </Provider>,
);

beforeEach(() => { jest.clearAllMocks(); getSiteMode.mockResolvedValue({ data: { mode: 'ouvert', canBuy: true } }); });

test('maintenance : le public voit « Bientôt de retour », pas le site', async () => {
  setSiteMode({ mode: 'maintenance', message: 'Nouvelle collection en préparation.', canBuy: false });
  renderSite(false);
  expect(screen.getByRole('heading', { name: /Bientôt de retour/ })).toBeInTheDocument();
  expect(screen.getByText('Nouvelle collection en préparation.')).toBeInTheDocument();
  expect(screen.queryByText('Contenu du site')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Accès équipe' })).toHaveAttribute('href', '/admin/login');
});

test('maintenance : l’équipe connectée voit le site avec un rappel', () => {
  setSiteMode({ mode: 'maintenance', canBuy: false });
  renderSite(true);
  expect(screen.getByText('Contenu du site')).toBeInTheDocument();
  expect(screen.getByText(/Site en maintenance/)).toBeInTheDocument();
});

test('vacances : site visible avec bandeau et date de réouverture', () => {
  setSiteMode({ mode: 'vacances', message: null, reopenAt: '2027-01-04T09:00:00Z', canBuy: false });
  renderSite(false);
  expect(screen.getByText('Contenu du site')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent(/commandes reprendront/);
  expect(screen.getByRole('status')).toHaveTextContent(/Réouverture le/);
});

test('ouvert : aucun bandeau', () => {
  setSiteMode({ mode: 'ouvert', canBuy: true });
  renderSite(false);
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
});

test('admin : choisir « Vacances » et appliquer', async () => {
  const current = { mode: 'ouvert', message: null, reopenAt: null, canBuy: true, changedAt: null };
  getAdminSiteMode.mockResolvedValue({ data: { current, history: [] } });
  updateSiteMode.mockResolvedValue({ data: { mode: 'vacances', message: 'Fermé pour les fêtes.', reopenAt: null, canBuy: false } });
  render(<Provider store={store(true)}><MemoryRouter><SiteModePage /></MemoryRouter></Provider>);
  fireEvent.click(await screen.findByRole('radio', { name: /Vacances/ }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Fermé pour les fêtes.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Appliquer ce mode' }));
  await waitFor(() => expect(updateSiteMode).toHaveBeenCalledWith({ mode: 'vacances', message: 'Fermé pour les fêtes.', reopenAt: null }));
  expect(await screen.findByText(/Mode « Vacances » activé/)).toBeInTheDocument();
});
