import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import axios from 'axios';
import CustomersAdminPage from '../customers/CustomersAdminPage';
import RolesAdminPage from './RolesAdminPage';
import { AdminAccessProvider, buildAccess } from '../AdminAccess';
import { allowedActions } from './AccountActions';
import { endOfDayIso } from './AccountDialogs';
import { normalizePermissions, passwordProblems, permissionForPath } from './permissions';
import { visibleMenu } from '../AdminLayout';
import { searchCustomers } from '../../../lib/api/customerAdminApi';
import { setupHttp } from '../../../lib/api/http';
import {
  banAccount, createAccount, deleteAccount, getRoles, createRole, updateRole, syncCustomer, refreshAccessCache, unbanAccount,
} from '../../../lib/api/userAdminApi';

jest.mock('../../../lib/api/customerAdminApi', () => ({ searchCustomers: jest.fn(), getCustomer: jest.fn() }));
jest.mock('../../../lib/api/userAdminApi', () => ({
  getMyAccess: jest.fn(), refreshAccessCache: jest.fn(), syncCustomer: jest.fn(), getAccount: jest.fn(),
  createAccount: jest.fn(), updateAccount: jest.fn(), setAccountPassword: jest.fn(), setAccountRole: jest.fn(),
  banAccount: jest.fn(), unbanAccount: jest.fn(), unlockAccount: jest.fn(), deleteAccount: jest.fn(),
  getRoles: jest.fn(), createRole: jest.fn(), updateRole: jest.fn(), deleteRole: jest.fn(), getAudit: jest.fn(),
}));

// jsdom 16 ne connaît pas showModal : la fenêtre s'ouvre en posant l'attribut « open ».
beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  }
});

const SUPER = { isSuperAdmin: true, permissions: [], userId: 'moi', role: { name: 'Super-admin' } };
const ADMIN = { isSuperAdmin: false, permissions: ['clients', 'utilisateurs', 'utilisateurs.motdepasse', 'utilisateurs.bannir', 'utilisateurs.supprimer'], userId: 'moi', role: { name: 'Administrateur' } };
const LECTEUR = { isSuperAdmin: false, permissions: ['clients', 'commandes'], userId: 'moi', role: { name: 'Préparateur' } };

const camille = {
  id: 3, userId: 'u-camille', email: 'camille@example.com', emailConfirmed: true, firstName: 'Camille', lastName: 'Essai',
  city: 'Paris', country: 'FR', offersEmail: false, createdAt: '2026-12-15T10:00:00Z', lastSeenAt: null,
  role: { id: null, name: 'Client', systemKey: 'client', opensAdmin: false }, isTeam: false, isSuperAdmin: false, isSelf: false, banned: null, lockedUntil: null,
};
const paul = {
  ...camille, id: 4, userId: 'u-paul', email: 'paul@example.com', firstName: 'Paul', lastName: 'Banni',
  banned: { reason: 'Fraude', until: '2027-01-31T22:59:59Z', since: '2026-12-15T10:00:00Z' },
};
const equipe = {
  ...camille, id: 5, userId: 'u-equipe', email: 'equipe@example.com', firstName: 'Eva', lastName: 'Équipe', isTeam: true,
  role: { id: 9, name: 'Préparateur commandes', systemKey: '', opensAdmin: true },
};
const page = { items: [camille, paul, equipe], found: 3, page: 1, pageSize: 50, stats: { total: 3, offersEmail: 0, emailConfirmed: 3, newLast30Days: 3, activeLast30Days: 0, team: 1, banned: 1 } };

const renderList = (access) => render(
  <AdminAccessProvider initial={access}>
    <MemoryRouter initialEntries={['/admin/customers']}>
      <Routes><Route path="/admin/customers" element={<CustomersAdminPage />} /></Routes>
    </MemoryRouter>
  </AdminAccessProvider>,
);

const ok = (data = {}) => Promise.resolve({ data });
// Ligne du tableau (ou carte) qui contient le lien (ou le titre) donné.
const rowOf = (name) => screen.getAllByRole('row').find((r) => within(r).queryByRole('link', { name }));
const cardOf = (name) => screen.getAllByRole('listitem').find((li) => within(li).queryByRole('heading', { name }));

beforeEach(() => {
  jest.clearAllMocks();
  searchCustomers.mockResolvedValue({ data: page });
  syncCustomer.mockReturnValue(ok());
  refreshAccessCache.mockReturnValue(ok());
});

// ---------------------------------------------------------------- Règles pures

test('droits : normalisation identique au serveur', () => {
  expect(normalizePermissions(['utilisateurs.bannir', 'commandes'])).toEqual(['commandes']);
  expect(normalizePermissions(['utilisateurs', 'inconnu'])).toEqual(['clients', 'utilisateurs']);
  expect(permissionForPath('/admin/orders/12')).toBe('commandes');
  expect(permissionForPath('/admin/roles')).toBeNull();
  expect(permissionForPath('/admin')).toBeUndefined();
});

test('mot de passe : règles du serveur d’identité', () => {
  expect(passwordProblems('court')).toEqual(expect.arrayContaining(['12 caractères minimum', 'un chiffre', 'un caractère spécial']));
  expect(passwordProblems('Essai-test-2026!')).toEqual([]);
});

test('protections : super-admin, soi-même, équipe', () => {
  const admin = buildAccess({ ...ADMIN, loaded: true });
  const sup = buildAccess({ ...SUPER, loaded: true });
  expect(allowedActions(admin, camille)).toEqual(['edit', 'password', 'ban', 'delete']);
  expect(allowedActions(sup, camille)).toContain('role');
  expect(allowedActions(admin, equipe)).toEqual([]);                       // équipe : super-admin seulement
  expect(allowedActions(sup, equipe)).toEqual(expect.arrayContaining(['edit', 'role', 'ban', 'delete']));
  expect(allowedActions(admin, { ...camille, isSuperAdmin: true, isTeam: true })).toEqual([]);
  expect(allowedActions(sup, { ...camille, isSuperAdmin: true, isSelf: true })).toEqual(['edit', 'password']);
  expect(allowedActions(admin, { ...camille, isSelf: true })).toEqual(['edit', 'password']);
  expect(allowedActions(admin, { ...camille, lockedUntil: '2999-01-01T00:00:00Z' })).toContain('unlock');
});

test('menu : sections masquées selon les droits, groupe vide retiré, Rôles pour le super-admin', () => {
  const menu = [
    { group: 'Catalogue' }, { to: '/admin/collections', label: 'Collections', ready: true },
    { group: 'Ventes' }, { to: '/admin/orders', label: 'Commandes', ready: true }, { to: '/admin/customers', label: 'Clients', ready: true },
    { group: 'Équipe' }, { to: '/admin/roles', label: 'Rôles', ready: true },
  ];
  const labels = (access) => visibleMenu(menu, buildAccess({ ...access, loaded: true })).map((m) => m.label ?? m.group);
  expect(labels(LECTEUR)).toEqual(['Ventes', 'Commandes', 'Clients']);
  expect(labels(SUPER)).toEqual(['Catalogue', 'Collections', 'Ventes', 'Commandes', 'Clients', 'Équipe', 'Rôles']);
  // Droits illisibles (Api pas à jour) : tout sauf Rôles.
  expect(visibleMenu(menu, buildAccess({ loaded: true, error: 'x' })).map((m) => m.label ?? m.group))
    .toEqual(['Catalogue', 'Collections', 'Ventes', 'Commandes', 'Clients']);
});

test('fin de bannissement : fin du jour choisi', () => {
  const iso = endOfDayIso('2027-01-31');
  const d = new Date(iso);
  expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2027, 0, 31, 23, 59]);
});

// ---------------------------------------------------------------- Liste des clients

test('liste : badges rôle / banni et icônes selon les droits (administrateur)', async () => {
  renderList(ADMIN);
  await screen.findByRole('link', { name: 'Camille Essai' });
  const row = rowOf('Camille Essai');
  expect(within(row).getByRole('button', { name: 'Modifier : Camille Essai' })).toHaveAttribute('title', 'Modifier');
  expect(within(row).getByRole('button', { name: 'Bannir : Camille Essai' })).toBeInTheDocument();
  expect(within(row).getByRole('button', { name: 'Supprimer : Camille Essai' })).toBeInTheDocument();
  expect(within(row).queryByRole('button', { name: /Changer le rôle/ })).toBeNull();   // super-admin seulement
  const paulRow = rowOf('Paul Banni');
  expect(within(paulRow).getByText(/Banni jusqu’au/)).toBeInTheDocument();
  expect(within(paulRow).getByRole('button', { name: 'Lever le bannissement : Paul Banni' })).toBeInTheDocument();
  const evaRow = rowOf('Eva Équipe');
  expect(within(evaRow).getByText('Préparateur commandes')).toBeInTheDocument();
  expect(within(evaRow).queryAllByRole('button')).toHaveLength(0);                      // équipe : protégée
  expect(screen.getByRole('button', { name: 'Ajouter un client' })).toBeInTheDocument();
});

test('liste : sans droit sur les comptes, aucune icône ni bouton d’ajout', async () => {
  renderList(LECTEUR);
  await screen.findByRole('link', { name: 'Camille Essai' });
  const row = rowOf('Camille Essai');
  expect(within(row).queryByRole('button')).toBeNull();
  expect(screen.queryByRole('button', { name: /Ajouter/ })).toBeNull();
});

test('liste : le filtre « Bannis » relance la recherche', async () => {
  renderList(ADMIN);
  await screen.findByRole('link', { name: 'Camille Essai' });
  fireEvent.click(within(screen.getByRole('group', { name: 'Type de compte' })).getByRole('button', { name: 'Bannis' }));
  await waitFor(() => expect(searchCustomers).toHaveBeenLastCalledWith(expect.objectContaining({ segment: 'bannis' })));
});

test('bannir : motif obligatoire, durée jusqu’à une date, liste rechargée', async () => {
  banAccount.mockReturnValue(ok({ status: 'actif' }));
  renderList(ADMIN);
  fireEvent.click(await screen.findByRole('button', { name: 'Bannir : Camille Essai' }));
  const dialog = await screen.findByRole('dialog', { name: 'Bannir ce compte' });
  const submit = within(dialog).getByRole('button', { name: 'Bannir' });
  expect(submit).toBeDisabled();
  fireEvent.change(within(dialog).getByLabelText(/^Motif/), { target: { value: 'Fraude au paiement' } });
  fireEvent.change(within(dialog).getByLabelText('Date de fin du bannissement'), { target: { value: '2999-12-31' } });
  expect(submit).toBeEnabled();
  fireEvent.click(submit);
  await waitFor(() => expect(banAccount).toHaveBeenCalledWith('u-camille', 'Fraude au paiement', endOfDayIso('2999-12-31')));
  expect(refreshAccessCache).toHaveBeenCalled();
  expect(await screen.findByText(/Camille Essai est banni jusqu’au/)).toBeInTheDocument();
  await waitFor(() => expect(searchCustomers).toHaveBeenCalledTimes(2));
});

test('lever un bannissement : confirmation puis appel', async () => {
  unbanAccount.mockReturnValue(ok());
  renderList(ADMIN);
  fireEvent.click(await screen.findByRole('button', { name: 'Lever le bannissement : Paul Banni' }));
  const dialog = await screen.findByRole('dialog', { name: 'Lever le bannissement ?' });
  expect(within(dialog).getByText(/Fraude/)).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Lever le bannissement' }));
  await waitFor(() => expect(unbanAccount).toHaveBeenCalledWith('u-paul'));
});

test('supprimer : confirmation explicite obligatoire, fiche client effacée', async () => {
  deleteAccount.mockReturnValue(ok());
  renderList(ADMIN);
  fireEvent.click(await screen.findByRole('button', { name: 'Supprimer : Camille Essai' }));
  const dialog = await screen.findByRole('dialog', { name: 'Supprimer ce compte ?' });
  const confirm = within(dialog).getByRole('button', { name: 'Supprimer définitivement' });
  expect(confirm).toBeDisabled();
  fireEvent.click(within(dialog).getByLabelText(/suppression est définitive/));
  fireEvent.click(confirm);
  await waitFor(() => expect(deleteAccount).toHaveBeenCalledWith('u-camille'));
  await waitFor(() => expect(syncCustomer).toHaveBeenCalledWith('u-camille'));
});

test('ajouter un client : e-mail vérifié, mot de passe facultatif, fiche créée', async () => {
  createAccount.mockReturnValue(ok({ id: 'u-new', emailSent: true, opensAdmin: false }));
  renderList(ADMIN);
  fireEvent.click(await screen.findByRole('button', { name: 'Ajouter un client' }));
  const dialog = await screen.findByRole('dialog', { name: 'Ajouter un client' });
  fireEvent.change(within(dialog).getByLabelText(/^E-mail/), { target: { value: 'pas-un-email' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Créer le compte' }));
  expect(await within(dialog).findByText('Saisissez une adresse e-mail valide.')).toBeInTheDocument();
  expect(createAccount).not.toHaveBeenCalled();
  fireEvent.change(within(dialog).getByLabelText('Prénom'), { target: { value: 'Léa' } });
  fireEvent.change(within(dialog).getByLabelText(/^E-mail/), { target: { value: 'lea@example.com' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Créer le compte' }));
  await waitFor(() => expect(createAccount).toHaveBeenCalledWith(expect.objectContaining({ email: 'lea@example.com', firstName: 'Léa', password: undefined })));
  await waitFor(() => expect(syncCustomer).toHaveBeenCalledWith('u-new', true));
  expect(await screen.findByText(/un e-mail l’invite à choisir son mot de passe/)).toBeInTheDocument();
});

// ---------------------------------------------------------------- Rôles

const rolesData = {
  roles: [
    { id: 3, name: 'Super-admin', systemKey: 'superadmin', isSystem: true, assignable: false, opensAdmin: true, permissions: [], accounts: 1 },
    { id: 2, name: 'Administrateur', systemKey: 'administrateur', isSystem: true, editable: true, allSections: true, assignable: true, opensAdmin: true, permissions: ['commandes', 'clients'], accounts: 2 },
    { id: 9, name: 'Préparateur commandes', systemKey: null, isSystem: false, assignable: true, opensAdmin: true, permissions: ['commandes', 'clients'], accounts: 1 },
    { id: 1, name: 'Client', systemKey: 'client', isSystem: true, assignable: true, opensAdmin: false, permissions: [], accounts: 40 },
  ],
  permissions: [
    { key: 'commandes', label: 'Commandes', group: 'Ventes' },
    { key: 'clients', label: 'Clients', group: 'Ventes' },
    { key: 'utilisateurs', label: 'Comptes clients', group: 'Équipe' },
    { key: 'utilisateurs.bannir', label: 'Bannir', group: 'Équipe', parent: 'utilisateurs' },
  ],
};

const renderRoles = (access) => render(
  <AdminAccessProvider initial={access}>
    <MemoryRouter initialEntries={['/admin/roles']}>
      <Routes><Route path="/admin/roles" element={<RolesAdminPage />} /></Routes>
    </MemoryRouter>
  </AdminAccessProvider>,
);

test('rôles : cartes avec badges, création avec cases à cocher', async () => {
  getRoles.mockReturnValue(ok(rolesData));
  createRole.mockReturnValue(ok({}));
  renderRoles(SUPER);
  await screen.findByRole('heading', { name: 'Préparateur commandes' });
  const card = cardOf('Préparateur commandes');
  expect(within(card).getByText('Accès admin')).toBeInTheDocument();
  expect(within(card).getByText('1 compte')).toBeInTheDocument();
  expect(within(card).getByRole('button', { name: 'Modifier le rôle Préparateur commandes' })).toBeInTheDocument();
  expect(within(card).getByRole('button', { name: 'Supprimer le rôle Préparateur commandes' })).toBeInTheDocument();
  const system = cardOf('Administrateur');
  expect(within(system).getByText('Système')).toBeInTheDocument();
  expect(within(system).getByText('Toutes les sections')).toBeInTheDocument();
  expect(within(system).getByRole('button', { name: 'Modifier le rôle Administrateur' })).toBeInTheDocument();
  expect(within(system).queryByRole('button', { name: /Supprimer/ })).toBeNull();   // rôle système : jamais supprimé
  expect(within(cardOf('Super-admin')).queryByRole('button')).toBeNull();
  expect(within(cardOf('Client')).queryByRole('button')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: /Nouveau rôle/ }));
  const dialog = await screen.findByRole('dialog', { name: 'Nouveau rôle' });
  const bannir = within(dialog).getByLabelText(/^Bannir/);
  expect(bannir).toBeDisabled();                                     // geste sensible : section parente d'abord
  fireEvent.click(within(dialog).getByLabelText(/^Comptes clients/));
  expect(within(dialog).getByLabelText(/^Clients/)).toBeChecked();   // « Comptes clients » coche « Clients »
  expect(bannir).toBeEnabled();
  fireEvent.click(bannir);
  fireEvent.change(within(dialog).getByLabelText('Nom du rôle'), { target: { value: 'Service client' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Créer le rôle' }));
  await waitFor(() => expect(createRole).toHaveBeenCalledWith({ name: 'Service client', description: null, permissions: ['clients', 'utilisateurs', 'utilisateurs.bannir'] }));
});

test('rôles : régler les sections de l’Administrateur (nom fixe, au moins une section)', async () => {
  getRoles.mockReturnValue(ok(rolesData));
  updateRole.mockReturnValue(ok({}));
  renderRoles(SUPER);
  await screen.findByRole('heading', { name: 'Administrateur' });
  fireEvent.click(within(cardOf('Administrateur')).getByRole('button', { name: 'Modifier le rôle Administrateur' }));
  const dialog = await screen.findByRole('dialog', { name: 'Modifier « Administrateur »' });
  expect(within(dialog).queryByLabelText('Nom du rôle')).toBeNull();
  fireEvent.click(within(dialog).getByLabelText(/^Commandes/));
  fireEvent.click(within(dialog).getByLabelText(/^Clients/));
  expect(within(dialog).getByRole('button', { name: 'Enregistrer' })).toBeDisabled();   // aucune section : refusé
  fireEvent.click(within(dialog).getByLabelText(/^Commandes/));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(updateRole).toHaveBeenCalledWith(2, expect.objectContaining({ name: 'Administrateur', permissions: ['commandes'] })));
});

test('rôles : page réservée au super-admin', async () => {
  renderRoles(ADMIN);
  expect(await screen.findByText('Les rôles sont réservés au super-admin.')).toBeInTheDocument();
  expect(getRoles).not.toHaveBeenCalled();
});

// ---------------------------------------------------------------- Déconnexion du banni

test('intercepteur : 403 BANNI ou MAINTENANCE déconnecte avec le message du serveur', async () => {
  const dispatch = jest.fn();
  const store = { getState: () => ({ auth: { accessToken: 'jeton' } }), dispatch };
  const before = axios.interceptors.response.handlers.length;
  setupHttp(store);
  const reject = axios.interceptors.response.handlers[before].rejected;
  await expect(reject({ response: { status: 403, data: { code: 'BANNI', message: 'Ce compte n’est plus accessible.' } } })).rejects.toBeTruthy();
  expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ payload: 'Ce compte n’est plus accessible.' }));
  await expect(reject({ response: { status: 403, data: { code: 'MAINTENANCE', message: 'Le site est en maintenance.' } } })).rejects.toBeTruthy();
  expect(dispatch).toHaveBeenLastCalledWith(expect.objectContaining({ payload: 'Le site est en maintenance.' }));
  dispatch.mockClear();
  await expect(reject({ response: { status: 403, data: { code: 'DROIT_MANQUANT' } } })).rejects.toBeTruthy();
  expect(dispatch).not.toHaveBeenCalled();
});
