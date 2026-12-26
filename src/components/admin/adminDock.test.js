import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import AdminDock, { canSeeDock, dockHiddenOn } from './AdminDock';

jest.mock('../../lib/api/userAdminApi', () => ({ getMyAccess: jest.fn() }));
jest.mock('../../lib/api/mailboxApi', () => ({ getMailboxCounters: jest.fn() }));
const { getMyAccess } = require('../../lib/api/userAdminApi');
const { getMailboxCounters } = require('../../lib/api/mailboxApi');

const auth = (roles) => ({ auth: { accessToken: 't', expiresAt: new Date(Date.now() + 3600e3).toISOString(), user: { roles } } });
const renderAt = (state, path = '/') => render(
  <Provider store={createStore(() => state)}><MemoryRouter initialEntries={[path]}><AdminDock /></MemoryRouter></Provider>,
);

beforeEach(() => {
  getMyAccess.mockReset(); getMailboxCounters.mockReset(); window.localStorage.clear();
  getMailboxCounters.mockResolvedValue({ data: { unread: 6 } });
});

test('règles : super-admin ou administrateur seulement ; caché en exposition plein écran', () => {
  expect(canSeeDock({ isSuperAdmin: true })).toBe(true);
  expect(canSeeDock({ role: { systemKey: 'administrateur' } })).toBe(true);
  expect(canSeeDock({ role: { systemKey: 'redacteur' } })).toBe(false);
  expect(dockHiddenOn('/expositions/horizons')).toBe(true);
  expect(dockHiddenOn('/en/expositions/horizons')).toBe(true);
  expect(dockHiddenOn('/admin/promotions')).toBe(false);
});

test('administrateur : boîte mail (6 non lus), administration, planning des publications', async () => {
  getMyAccess.mockResolvedValue({ data: { isSuperAdmin: false, role: { systemKey: 'administrateur' } } });
  renderAt(auth(['Admin']));
  const mail = await screen.findByRole('link', { name: 'Ma boîte mail, 6 non lus' });
  expect(mail).toHaveAttribute('href', '/admin/emails/messagerie');
  expect(screen.getByRole('link', { name: 'Administration' })).toHaveAttribute('href', '/admin');
  expect(screen.getByRole('link', { name: 'Planning des publications' })).toHaveAttribute('href', '/admin/reseaux?tab=planning');
});

test('visiteur ou client : aucun menu, aucun appel', () => {
  renderAt({ auth: { accessToken: null, user: null } });
  expect(screen.queryByRole('navigation', { name: 'Raccourcis administration' })).toBeNull();
  expect(getMyAccess).not.toHaveBeenCalled();
});

test('le menu se réduit et se rouvre ; le choix est gardé dans le navigateur', async () => {
  getMyAccess.mockResolvedValue({ data: { isSuperAdmin: true } });
  const { unmount } = renderAt(auth(['Admin']));
  fireEvent.click(await screen.findByRole('button', { name: 'Réduire les raccourcis' }));
  expect(screen.queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument();
  unmount();
  renderAt(auth(['Admin']));
  fireEvent.click(await screen.findByRole('button', { name: 'Afficher les raccourcis' }));
  expect(screen.getByRole('link', { name: 'Administration' })).toBeInTheDocument();
});
