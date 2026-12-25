import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createStore } from 'redux';
import SiteModeGate, { SiteModeBanner } from './SiteModeGate';
import SiteModePage from '../admin/SiteModePage';
import { setSiteMode } from '../../lib/hooks/useSiteMode';
import { getAdminSiteMode, getSiteMode, postPresence, updateSiteMode } from '../../lib/api/siteModeApi';

jest.mock('../../lib/api/siteModeApi', () => ({
  getSiteMode: jest.fn(), getAdminSiteMode: jest.fn(), updateSiteMode: jest.fn(), postPresence: jest.fn(), updateWaitingRoom: jest.fn(),
}));

const future = new Date(Date.now() + 3600 * 1000).toISOString();
const store = (admin, initialized = true) => createStore(() => ({ auth: admin
  ? { initialized, accessToken: 't', expiresAt: future, user: { roles: ['Admin'] } }
  : { initialized, accessToken: null } }));
const renderSite = (admin = false, initialized = true) => render(
  <Provider store={store(admin, initialized)}>
    <MemoryRouter>
      <SiteModeGate><SiteModeBanner /><p>Contenu du site</p></SiteModeGate>
    </MemoryRouter>
  </Provider>,
);

beforeEach(() => {
  jest.clearAllMocks();
  getSiteMode.mockResolvedValue({ data: { mode: 'ouvert', canBuy: true } });
  postPresence.mockResolvedValue({ data: { admitted: true, position: 0, waiting: 0, enabled: false } });
});

test('salle d’attente pleine : le visiteur voit son rang, pas le site', async () => {
  setSiteMode({ mode: 'ouvert', canBuy: true, waitingRoom: true });
  postPresence.mockResolvedValue({ data: { admitted: false, position: 12, waiting: 40, enabled: true } });
  renderSite(false);
  expect(await screen.findByRole('heading', { name: /Vous êtes dans la file d’attente/ })).toBeInTheDocument();
  expect(screen.getByText('12')).toBeInTheDocument();
  expect(screen.getByText('Personnes en attente : 40')).toBeInTheDocument();
  expect(screen.queryByText('Contenu du site')).not.toBeInTheDocument();
});

test('salle d’attente : place libre ou API en panne, le visiteur entre ; l’équipe n’attend jamais', async () => {
  setSiteMode({ mode: 'ouvert', canBuy: true, waitingRoom: true });
  postPresence.mockRejectedValue(new Error('réseau'));
  const { unmount } = renderSite(false);
  expect(await screen.findByText('Contenu du site')).toBeInTheDocument();
  unmount();
  postPresence.mockClear();
  renderSite(true);
  expect(screen.getByText('Contenu du site')).toBeInTheDocument();
  expect(postPresence).not.toHaveBeenCalled();
});

test('maintenance : le public voit « Bientôt de retour », pas le site', async () => {
  setSiteMode({ mode: 'maintenance', message: 'Nouvelle collection en préparation.', canBuy: false });
  renderSite(false);
  expect(screen.getByRole('heading', { name: /Bientôt de retour/ })).toBeInTheDocument();
  expect(screen.getByText('Nouvelle collection en préparation.')).toBeInTheDocument();
  expect(screen.queryByText('Contenu du site')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Accès équipe' })).toHaveAttribute('href', '/admin/login');
});

test('maintenance : tant que la session n’est pas relue (nouvel onglet), on attend au lieu d’afficher « Bientôt de retour »', () => {
  setSiteMode({ mode: 'maintenance', canBuy: false });
  renderSite(false, false);
  expect(screen.queryByRole('heading', { name: /Bientôt de retour/ })).not.toBeInTheDocument();
  expect(screen.queryByText('Contenu du site')).not.toBeInTheDocument();
});

test('maintenance : l’équipe connectée voit le site avec un rappel', () => {
  setSiteMode({ mode: 'maintenance', canBuy: false });
  renderSite(true);
  expect(screen.getByText('Contenu du site')).toBeInTheDocument();
  expect(screen.getByText(/Site en maintenance/)).toBeInTheDocument();
});

// Signalement d'Adam du 18/12/2026 (390 px) : le bandeau est en flex-wrap ; le titre et la suite doivent former UN seul
// élément, et le « : » rester collé au titre (espace insécable), pour qu'aucune ligne ne commence par « : ».
test('maintenance : bandeau équipe sans « : » orphelin (titre et suite dans le même élément)', () => {
  setSiteMode({ mode: 'maintenance', canBuy: false });
  renderSite(true);
  const banner = screen.getByRole('status');
  const items = [...banner.childNodes].filter((n) => n.nodeType === 1 || n.textContent.trim());
  expect(items.map((n) => n.nodeName)).toEqual(['SPAN', 'A']);   // 2 éléments flex : texte, lien
  const strong = items[0].querySelector('strong');
  expect(strong.textContent).toBe('Site en maintenance\u00a0:');
  expect(items[0].textContent).toMatch(/^Site en maintenance\u00a0: le public voit la page/);
  expect(banner.textContent).not.toMatch(/(^| ): /);   // aucun « : » précédé d'une espace ordinaire (sécable)
});

test('maintenance : aucune langue ne fait commencer la suite du bandeau par « : »', () => {
  const key = 'le public voit la page « Bientôt de retour ». Vous le voyez car vous êtes connecté à l’admin.';
  ['en', 'de', 'es', 'it', 'ar', 'zh'].forEach((lang) => {
    const dict = require(`../../locales/${lang}.json`);
    expect(dict[key]).toBeTruthy();
    expect(dict[key]).not.toMatch(/^\s*[:：]/);
    expect(dict['Site en maintenance\u00a0:']).toMatch(/[:：]$/);
  });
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
