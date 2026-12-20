import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ExhibitionsAdminPage from './ExhibitionsAdminPage';
import ExhibitionFormPage from './ExhibitionFormPage';
import CollectionExhibitionSettingsPage from './CollectionExhibitionSettingsPage';
import { checkImportFile, effectiveExhibition, exploreTarget, toSettings } from './exhibitionFormat';
import { menu, visibleMenu } from '../AdminLayout';
import { buildAccess } from '../AdminAccess';
import { PERMISSIONS, normalizePermissions, permissionForPath } from '../users/permissions';
import {
  MAX_IMPORT_BYTES, getCollectionExhibitionSettings, getExhibition, getExhibitions, importExhibition, publishExhibition,
  saveCollectionExhibitionSettings, setCollectionExhibition, updateExhibition, withdrawExhibition, deleteExhibition,
} from '../../../lib/api/exhibitionApi';
import { getArtworks } from '../../../lib/api/artworkApi';

jest.mock('../../../lib/api/exhibitionApi', () => ({
  MAX_IMPORT_BYTES: 1024 * 1024,
  getExhibitions: jest.fn(), getExhibition: jest.fn(), updateExhibition: jest.fn(), importExhibition: jest.fn(),
  publishExhibition: jest.fn(), withdrawExhibition: jest.fn(), deleteExhibition: jest.fn(),
  getCollectionExhibitionSettings: jest.fn(), saveCollectionExhibitionSettings: jest.fn(), getCollectionExhibition: jest.fn(),
  setCollectionExhibition: jest.fn(), getExhibitionPreview: jest.fn(),
}));
jest.mock('../../../lib/api/artworkApi', () => ({ getArtworks: jest.fn() }));

// jsdom ne connaît pas showModal : la fenêtre s'ouvre en posant l'attribut « open ».
beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  }
});

// Paramètres tels que renvoyés par le serveur (AdminParameterView), lus dans adminParameters du JSON de L'Hémicycle.
const PARAMETERS = [
  { key: 'plaster', label: 'Teinte d\'enduit', kind: 'list', allowed: ['CHAUX_OS', 'CHAUX_GREGE', 'CHAUX_ARGILE', 'CHAUX_ARDOISE'], default: 'CHAUX_GREGE' },
  { key: 'wood', label: 'Essence de bois', kind: 'list', allowed: ['CHENE_NATUREL', 'CHENE_FUME', 'NOYER'], default: 'CHENE_NATUREL' },
  { key: 'floor', label: 'Sol', kind: 'list', allowed: ['CALCAIRE_CLAIR', 'CALCAIRE_GRIS'], default: 'CALCAIRE_CLAIR' },
  { key: 'artLightTemperature_K', label: 'Température de la lumière', kind: 'list', allowed: [3000, 3500, 4000], default: 3500 },
  { key: 'timeOfDay', label: 'Moment', kind: 'list', allowed: ['JOUR', 'FIN_DE_JOURNEE'], default: 'JOUR' },
  { key: 'capacityMode', label: 'Taille de la salle', kind: 'list', allowed: ['AUTO', 'S', 'M', 'L', 'XL'], default: 'AUTO' },
  { key: 'featuredArtwork', label: 'Œuvre signature', kind: 'artwork', allowed: [], default: null },
  { key: 'frame', label: 'Cadre par défaut', kind: 'unavailable', allowed: [], default: null },
];

const HEMICYCLE = {
  id: 1, code: 'EXPO-DEFAUT-01', slug: 'expo-defaut-01', title: { fr: 'L\'Hémicycle', en: 'The Hemicycle' }, collectionId: null,
  isDefault: true, status: 'Draft', sceneKind: 'Procedural', sceneUrl: null, thumbnailPath: null, configVersion: '1.0.0',
  settings: { plaster: 'CHAUX_ARDOISE' }, createdAt: '2026-12-18T03:00:00Z', updatedAt: '2026-12-18T03:10:00Z', publishedAt: null,
  parameters: PARAMETERS, config: null,
};
const DEDIEE = {
  ...HEMICYCLE, id: 2, code: 'EXPO-HORIZONS', slug: 'expo-horizons', title: { fr: 'Salle Horizons' }, collectionId: 7,
  isDefault: false, status: 'Published', sceneKind: 'Glb', settings: null, publishedAt: '2026-12-18T04:00:00Z',
};
const LIST = {
  exhibitions: [{ ...HEMICYCLE, config: null }, { ...DEDIEE, config: null }],
  collections: [
    { collectionId: 7, slug: 'horizons', name: 'Horizons', publishedArtworks: 3, exhibition: 'dedicated', code: 'EXPO-HORIZONS', reason: 'exposition dédiée' },
    { collectionId: 8, slug: 'alluvions', name: 'Alluvions', publishedArtworks: 1, exhibition: 'none', code: null, reason: 'moins de 2 œuvres publiées (1)' },
    { collectionId: 9, slug: 'abstrait', name: 'Abstrait', publishedArtworks: 4, exhibition: 'default', code: 'EXPO-DEFAUT-01', reason: 'exposition par défaut' },
  ],
};
const ARTWORKS = [
  { id: 101, title: 'Aube', slug: 'aube', isPublished: true },
  { id: 102, title: 'Zénith', slug: 'zenith', isPublished: true },
];

const ok = (data) => Promise.resolve({ data });
const httpError = (status, code, message) => Object.assign(new Error(message), { response: { status, data: { code, message } } });

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/admin/expositions" element={<ExhibitionsAdminPage />} />
      <Route path="/admin/expositions/collections/:id" element={<CollectionExhibitionSettingsPage />} />
      <Route path="/admin/expositions/:id" element={<ExhibitionFormPage />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => {
  jest.clearAllMocks();
  getExhibitions.mockReturnValue(ok(LIST));
  getExhibition.mockImplementation((id) => ok(String(id) === '2' ? DEDIEE : HEMICYCLE));
  getArtworks.mockReturnValue(ok(ARTWORKS));
});

const optionsOf = (label) => within(screen.getByLabelText(label)).getAllByRole('option').map((o) => o.textContent);

// ---------------------------------------------------------------- droit et menu

test('droit : « expositions » existe dans permissions.js (groupe Site) et garde /admin/expositions', () => {
  expect(PERMISSIONS.find((p) => p.key === 'expositions')).toEqual({ key: 'expositions', label: 'Expositions', group: 'Site' });
  expect(normalizePermissions(['expositions', 'inconnu'])).toEqual(['expositions']);
  expect(permissionForPath('/admin/expositions')).toBe('expositions');
  expect(permissionForPath('/admin/expositions/1')).toBe('expositions');
  expect(permissionForPath('/admin/expositions/collections/7')).toBe('expositions');
});

test('menu : « Expositions 3D » absent sans le droit, présent avec (et pour le super-admin)', () => {
  const labels = (access) => visibleMenu(menu, buildAccess({ ...access, loaded: true })).map((m) => m.label ?? m.group);
  expect(labels({ permissions: ['accueil', 'mode'] })).not.toContain('Expositions 3D');
  expect(labels({ permissions: ['accueil', 'expositions'] })).toEqual(['Site', 'Page d’accueil', 'Expositions 3D', 'Son d’ambiance']);   // même droit : sons des expositions
  expect(labels({ isSuperAdmin: true, permissions: [] })).toContain('Expositions 3D');
});

// ---------------------------------------------------------------- liste

test('liste : expositions (code, titre, état, collection, défaut, scène) et collections avec exposition effective et raison', async () => {
  renderAt('/admin/expositions');
  const expos = await screen.findByRole('table', { name: 'Expositions' });
  const rows = within(expos).getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell').map((c) => c.textContent));
  expect(rows[0].slice(0, 6)).toEqual(['EXPO-DEFAUT-01', 'L\'Hémicycle', 'Brouillon', '—', 'oui', 'Procédurale']);
  expect(rows[1].slice(0, 6)).toEqual(['EXPO-HORIZONS', 'Salle Horizons', 'Publiée', 'Horizons', 'non', 'GLB']);

  const rowsOf = within(screen.getByRole('table', { name: 'Collections' })).getAllByRole('row').slice(1);
  const cols = rowsOf.map((r) => within(r).getAllByRole('cell').map((c) => c.textContent));
  const effective = rowsOf.map((r) => within(r).getByTestId('effective').textContent);
  expect(cols.map((c) => [c[0], c[1], c[3]])).toEqual([
    ['Horizons', '3', 'exposition dédiée'],
    ['Alluvions', '1', 'moins de 2 œuvres publiées (1)'],
    ['Abstrait', '4', 'exposition par défaut'],
  ]);
  expect(effective).toEqual(['Dédiée : EXPO-HORIZONS', 'Aucune', 'Par défaut : L\'Hémicycle']);
  expect(screen.getAllByRole('link', { name: 'Réglages' })[1]).toHaveAttribute('href', '/admin/expositions/collections/8');
});

test('liste : chaque collection choisit n’importe quelle exposition (brouillon signalé), ou « Automatique »', async () => {
  renderAt('/admin/expositions');
  const select = await screen.findByRole('combobox', { name: 'Exposition de « Alluvions »' });
  expect(select).toHaveValue('');
  expect(within(select).getAllByRole('option').map((o) => o.textContent))
    .toEqual(['Automatique', 'L\'Hémicycle', 'Salle Horizons']);

  // L'espace dédié à Horizons sert aussi Abstrait : le serveur renvoie la ligne recalculée.
  setCollectionExhibition.mockReturnValue(ok({ ...LIST.collections[2], exhibition: 'chosen', code: 'EXPO-HORIZONS',
    reason: 'exposition choisie', chosenExhibitionId: 2, exhibitionId: 2 }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Exposition de « Abstrait »' }), { target: { value: '2' } });
  expect(setCollectionExhibition).toHaveBeenCalledWith(9, 2);
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Exposition de « Abstrait »' })).toHaveValue('2'));
  const abstrait = screen.getAllByRole('row').find((r) => r.textContent.startsWith('Abstrait'));
  expect(within(abstrait).getByTestId('effective')).toHaveTextContent('Choisie : Salle Horizons (EXPO-HORIZONS)');
  expect(abstrait).toHaveTextContent('exposition choisie');

  // Retour à « Automatique » : null est envoyé.
  setCollectionExhibition.mockReturnValue(ok(LIST.collections[2]));
  fireEvent.change(screen.getByRole('combobox', { name: 'Exposition de « Abstrait »' }), { target: { value: '' } });
  expect(setCollectionExhibition).toHaveBeenLastCalledWith(9, null);
});

test('liste : refus du serveur affiché, le choix reste celui d’avant', async () => {
  setCollectionExhibition.mockRejectedValue(httpError(404, 'INTROUVABLE', 'Exposition introuvable.'));
  renderAt('/admin/expositions');
  fireEvent.change(await screen.findByRole('combobox', { name: 'Exposition de « Horizons »' }), { target: { value: '1' } });
  expect(await screen.findByRole('alert')).toHaveTextContent('Exposition introuvable.');
  expect(screen.getByRole('combobox', { name: 'Exposition de « Horizons »' })).toHaveValue('');
});

test('liste : « Explorer » ouvre l’exposition publique, sinon son aperçu avec la collection ; « Aperçu » chaque exposition', async () => {
  renderAt('/admin/expositions');
  const explore = await screen.findAllByRole('link', { name: 'Explorer ↗' });
  // Horizons et Abstrait : exposition publique ; Alluvions (rien de visible) : aperçu de l'exposition par défaut.
  expect(explore.map((a) => a.getAttribute('href')))
    .toEqual(['/expositions/horizons', '/apercu-exposition/1?collection=8', '/expositions/abstrait']);
  expect(explore[0]).toHaveAttribute('target', '_blank');

  expect(screen.getAllByRole('link', { name: 'Aperçu ↗' }).map((a) => a.getAttribute('href')))
    .toEqual(['/apercu-exposition/1', '/apercu-exposition/2']);
});

test('exploreTarget : exposition choisie en priorité pour l’aperçu, rien si aucune exposition n’existe', () => {
  const none = { collectionId: 8, slug: 'alluvions', exhibition: 'none' };
  expect(exploreTarget({ ...none, chosenExhibitionId: 2 }, LIST.exhibitions).href).toBe('/apercu-exposition/2?collection=8');
  expect(exploreTarget(none, [])).toBeNull();
});

test('liste : erreur 403 du serveur affichée telle quelle', async () => {
  getExhibitions.mockRejectedValue(httpError(403, 'DROIT_MANQUANT', 'Droit « expositions » requis.'));
  renderAt('/admin/expositions');
  expect(await screen.findByRole('alert')).toHaveTextContent('Droit « expositions » requis.');
});

test('effectiveExhibition : dédiée, par défaut (titre de l’exposition par défaut), aucune', () => {
  expect(effectiveExhibition(LIST.collections[0], LIST.exhibitions)).toBe('Dédiée : EXPO-HORIZONS');
  expect(effectiveExhibition(LIST.collections[2], LIST.exhibitions)).toBe('Par défaut : L\'Hémicycle');
  expect(effectiveExhibition(LIST.collections[1], LIST.exhibitions)).toBe('Aucune');
  expect(effectiveExhibition({ exhibition: 'chosen', code: 'EXPO-HORIZONS', exhibitionId: 2 }, LIST.exhibitions))
    .toBe('Choisie : Salle Horizons (EXPO-HORIZONS)');
});

// ---------------------------------------------------------------- fiche

test('fiche : titre, rattachement désactivé pour le défaut, réglages en listes fermées du JSON (frame jamais affiché)', async () => {
  renderAt('/admin/expositions/1');
  expect(await screen.findByLabelText('Titre (français)')).toHaveValue('L\'Hémicycle');
  expect(screen.getByLabelText(/Titre \(anglais\)/)).toHaveValue('The Hemicycle');
  expect(screen.getByLabelText('Collection')).toBeDisabled();

  expect(optionsOf('Teinte d\'enduit')).toEqual(['Par défaut (CHAUX_GREGE)', 'CHAUX_OS', 'CHAUX_GREGE', 'CHAUX_ARGILE', 'CHAUX_ARDOISE']);
  expect(screen.getByLabelText('Teinte d\'enduit')).toHaveValue('CHAUX_ARDOISE');
  expect(optionsOf('Température de la lumière')).toEqual(['Par défaut (3500)', '3000', '3500', '4000']);
  expect(optionsOf('Taille de la salle')).toEqual(['Par défaut (AUTO)', 'AUTO', 'S', 'M', 'L', 'XL']);
  expect(screen.getByLabelText('Œuvre signature')).toBeDisabled();   // défaut : pas de collection
  expect(screen.queryByLabelText('Cadre par défaut')).toBeNull();
  // Aucune saisie libre : tous les réglages sont des listes.
  ['Teinte d\'enduit', 'Essence de bois', 'Sol', 'Température de la lumière', 'Moment', 'Taille de la salle']
    .forEach((l) => expect(screen.getByLabelText(l).tagName).toBe('SELECT'));
});

test('fiche dédiée : enregistrer envoie titre, collection et réglages typés (3000 en nombre, œuvre publiée)', async () => {
  updateExhibition.mockReturnValue(ok({ ...DEDIEE, settings: { artLightTemperature_K: 3000, featuredArtwork: 102 } }));
  renderAt('/admin/expositions/2');
  await screen.findByLabelText('Titre (français)');
  expect(screen.getByLabelText('Collection')).not.toBeDisabled();
  expect(optionsOf('Collection')).toEqual(['— Aucune —', 'Horizons', 'Alluvions', 'Abstrait']);
  await waitFor(() => expect(optionsOf('Œuvre signature')).toEqual(['Par défaut (première œuvre de la collection)', 'Aube', 'Zénith']));
  expect(getArtworks).toHaveBeenCalledWith(7);

  fireEvent.change(screen.getByLabelText('Température de la lumière'), { target: { value: '3000' } });
  fireEvent.change(screen.getByLabelText('Œuvre signature'), { target: { value: '102' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

  await waitFor(() => expect(updateExhibition).toHaveBeenCalledWith(2, {
    title: { fr: 'Salle Horizons', en: '' }, collectionId: 7, settings: { artLightTemperature_K: 3000, featuredArtwork: 102 },
  }));
  expect(await screen.findByRole('status')).toHaveTextContent('Exposition enregistrée.');
});

test('toSettings : une valeur hors liste ne part jamais', () => {
  expect(toSettings({ plaster: 'ROSE', artLightTemperature_K: '3500', capacityMode: '' }, PARAMETERS))
    .toEqual({ artLightTemperature_K: 3500 });
  expect(toSettings({ featuredArtwork: '999' }, PARAMETERS, ARTWORKS)).toEqual({});
});

test('fiche : 400 REGLAGES_INVALIDES affiché tel que renvoyé', async () => {
  updateExhibition.mockRejectedValue(httpError(400, 'REGLAGES_INVALIDES', 'Valeur refusée pour « plaster ».'));
  renderAt('/admin/expositions/1');
  fireEvent.click(await screen.findByRole('button', { name: 'Enregistrer' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Valeur refusée pour « plaster ».');
});

test('Publier demande confirmation ; Annuler = aucun appel ; Confirmer = …/publish', async () => {
  publishExhibition.mockReturnValue(ok({ changed: true, exhibition: { ...HEMICYCLE, status: 'Published' } }));
  renderAt('/admin/expositions/1');
  fireEvent.click(await screen.findByRole('button', { name: 'Publier' }));
  const dialog = screen.getByRole('dialog', { hidden: true });
  expect(dialog).toHaveTextContent('Publier L\'Hémicycle ?');
  expect(dialog).toHaveTextContent('Elle sera visible du public pour toutes les collections sans exposition dédiée.');
  expect(publishExhibition).not.toHaveBeenCalled();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Annuler', hidden: true }));
  expect(publishExhibition).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Publier' }));
  fireEvent.click(within(screen.getByRole('dialog', { hidden: true })).getByRole('button', { name: 'Publier', hidden: true }));
  await waitFor(() => expect(publishExhibition).toHaveBeenCalledWith(1));
  expect(await screen.findByRole('status')).toHaveTextContent('Exposition publiée.');
  expect(screen.getByRole('button', { name: 'Retirer' })).toBeInTheDocument();
});

test('Retirer : confirmation puis …/withdraw', async () => {
  withdrawExhibition.mockReturnValue(ok({ changed: true, exhibition: { ...DEDIEE, status: 'Withdrawn' } }));
  renderAt('/admin/expositions/2');
  fireEvent.click(await screen.findByRole('button', { name: 'Retirer' }));
  const dialog = screen.getByRole('dialog', { hidden: true });
  expect(dialog).toHaveTextContent('Retirer Salle Horizons ?');
  expect(withdrawExhibition).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Retirer', hidden: true }));
  await waitFor(() => expect(withdrawExhibition).toHaveBeenCalledWith(2));
  expect(publishExhibition).not.toHaveBeenCalled();
});

test('409 EXPOSITION_DEJA_PUBLIEE affiché tel que renvoyé', async () => {
  publishExhibition.mockRejectedValue(httpError(409, 'EXPOSITION_DEJA_PUBLIEE',
    'La collection a déjà une exposition dédiée publiée (EXPO-A) : retirez-la d\'abord.'));
  getExhibition.mockReturnValue(ok({ ...DEDIEE, status: 'Draft' }));
  renderAt('/admin/expositions/2');
  fireEvent.click(await screen.findByRole('button', { name: 'Publier' }));
  fireEvent.click(within(screen.getByRole('dialog', { hidden: true })).getByRole('button', { name: 'Publier', hidden: true }));
  expect(await screen.findByRole('alert')).toHaveTextContent('La collection a déjà une exposition dédiée publiée (EXPO-A) : retirez-la d\'abord.');
});

// ---------------------------------------------------------------- import

const jsonFile = (content, name = 'expo.json', size) => {
  const file = new File([content], name, { type: 'application/json' });
  if (size !== undefined) Object.defineProperty(file, 'size', { value: size });
  return file;
};

test('import : appelle …/import avec le JSON lu et annonce « configuration mise à jour, état inchangé »', async () => {
  importExhibition.mockReturnValue(ok({ created: false, exhibition: HEMICYCLE }));
  renderAt('/admin/expositions');
  const input = await screen.findByLabelText('Fichier JSON de l’exposition');
  fireEvent.change(input, { target: { files: [jsonFile('{"exhibitionId":"EXPO-DEFAUT-01","unit":"m"}')] } });
  await waitFor(() => expect(importExhibition).toHaveBeenCalledWith({ exhibitionId: 'EXPO-DEFAUT-01', unit: 'm' }));
  expect(await screen.findByRole('status')).toHaveTextContent('Exposition EXPO-DEFAUT-01 : configuration mise à jour, état inchangé.');
  expect(getExhibitions).toHaveBeenCalledTimes(2);   // liste rechargée
});

test('import : refuse un fichier de plus de 1 Mo sans appeler le serveur', async () => {
  renderAt('/admin/expositions');
  const input = await screen.findByLabelText('Fichier JSON de l’exposition');
  fireEvent.change(input, { target: { files: [jsonFile('{}', 'gros.json', MAX_IMPORT_BYTES + 1)] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('1 Mo au plus');
  expect(importExhibition).not.toHaveBeenCalled();
  expect(checkImportFile({ name: 'a.json', size: MAX_IMPORT_BYTES }, MAX_IMPORT_BYTES)).toBeNull();
  expect(checkImportFile({ name: 'a.txt', size: 10 }, MAX_IMPORT_BYTES)).toMatch(/\.json/);
});

test('import : JSON illisible refusé sans appel ; erreur IMPORT_INVALIDE du serveur affichée', async () => {
  renderAt('/admin/expositions');
  const input = await screen.findByLabelText('Fichier JSON de l’exposition');
  fireEvent.change(input, { target: { files: [jsonFile('{pas du json')] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('ce n’est pas un JSON valide');
  expect(importExhibition).not.toHaveBeenCalled();

  importExhibition.mockRejectedValue(httpError(400, 'IMPORT_INVALIDE', 'Unité « cm » refusée : le JSON doit être en mètres.'));
  fireEvent.change(input, { target: { files: [jsonFile('{"exhibitionId":"X","unit":"cm"}')] } });
  expect(await screen.findByText('Unité « cm » refusée : le JSON doit être en mètres.')).toBeInTheDocument();
});

// ---------------------------------------------------------------- réglages par collection

test('réglages par collection : listes du serveur, enregistrement par exhibition-settings, 400 affiché', async () => {
  getCollectionExhibitionSettings.mockReturnValue(ok({
    collectionId: 9, settings: { timeOfDay: 'FIN_DE_JOURNEE' }, merged: {}, updatedAt: null, parameters: PARAMETERS,
  }));
  saveCollectionExhibitionSettings.mockRejectedValueOnce(httpError(400, 'REGLAGES_INVALIDES', 'Œuvre signature refusée.'));
  renderAt('/admin/expositions/collections/9');
  expect(await screen.findByRole('heading', { name: /Abstrait/ })).toBeInTheDocument();
  expect(screen.getByText(/Par défaut : L'Hémicycle/)).toBeInTheDocument();
  expect(screen.getByLabelText('Moment')).toHaveValue('FIN_DE_JOURNEE');
  expect(optionsOf('Œuvre signature')).toEqual(['Par défaut (première œuvre de la collection)', 'Aube', 'Zénith']);

  fireEvent.change(screen.getByLabelText('Sol'), { target: { value: 'CALCAIRE_GRIS' } });
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(saveCollectionExhibitionSettings).toHaveBeenCalledWith('9', { floor: 'CALCAIRE_GRIS', timeOfDay: 'FIN_DE_JOURNEE' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Œuvre signature refusée.');
});

// ---------------------------------------------------------------- réserve d'Omar : œuvre signature jamais perdue

test('toSettings : liste des œuvres inconnue (null) → œuvre signature enregistrée renvoyée telle quelle', () => {
  expect(toSettings({ featuredArtwork: '' }, PARAMETERS, null, { featuredArtwork: 102 })).toEqual({ featuredArtwork: 102 });
  expect(toSettings({ featuredArtwork: '' }, PARAMETERS, null, null)).toEqual({});
  // Liste vraiment chargée et choix « Par défaut » de l'admin : la clé part bien vide.
  expect(toSettings({ featuredArtwork: '' }, PARAMETERS, ARTWORKS, { featuredArtwork: 102 })).toEqual({});
});

test('fiche : chargement des œuvres raté puis Enregistrer → le PUT garde featuredArtwork et le message s’affiche', async () => {
  getExhibition.mockImplementation(() => ok({ ...DEDIEE, settings: { featuredArtwork: 102, plaster: 'CHAUX_OS' } }));
  getArtworks.mockRejectedValue(httpError(500, 'ERREUR', 'panne'));
  updateExhibition.mockReturnValue(ok({ ...DEDIEE, settings: { featuredArtwork: 102, plaster: 'CHAUX_OS' } }));
  renderAt('/admin/expositions/2');
  await screen.findByLabelText('Titre (français)');
  expect(await screen.findByRole('note')).toHaveTextContent('Liste des œuvres indisponible : l’œuvre signature enregistrée est conservée.');
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(updateExhibition).toHaveBeenCalledWith(2, {
    title: { fr: 'Salle Horizons', en: '' }, collectionId: 7, settings: { plaster: 'CHAUX_OS', featuredArtwork: 102 },
  }));
});

test('fiche : Enregistrer pendant le chargement des œuvres → featuredArtwork conservé', async () => {
  getExhibition.mockImplementation(() => ok({ ...DEDIEE, settings: { featuredArtwork: 101 } }));
  getArtworks.mockReturnValue(new Promise(() => {}));   // jamais résolu
  updateExhibition.mockReturnValue(ok({ ...DEDIEE, settings: { featuredArtwork: 101 } }));
  renderAt('/admin/expositions/2');
  await screen.findByLabelText('Titre (français)');
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(updateExhibition).toHaveBeenCalledWith(2, expect.objectContaining({ settings: { featuredArtwork: 101 } })));
});

test('réglages par collection : œuvres indisponibles → PUT garde featuredArtwork et le message s’affiche', async () => {
  getCollectionExhibitionSettings.mockReturnValue(ok({
    collectionId: 9, settings: { featuredArtwork: 102 }, merged: {}, updatedAt: null, parameters: PARAMETERS,
  }));
  saveCollectionExhibitionSettings.mockReturnValue(ok({ collectionId: 9, settings: { featuredArtwork: 102 }, parameters: PARAMETERS }));
  getArtworks.mockRejectedValue(httpError(500, 'ERREUR', 'panne'));
  renderAt('/admin/expositions/collections/9');
  expect(await screen.findByRole('note')).toHaveTextContent('Liste des œuvres indisponible : l’œuvre signature enregistrée est conservée.');
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(saveCollectionExhibitionSettings).toHaveBeenCalledWith('9', { featuredArtwork: 102 }));
});

// ---------------------------------------------------------------- suppression (demande de l'utilisateur, 20/12/2026)

test('Supprimer : jamais sur l’exposition par défaut', async () => {
  renderAt('/admin/expositions/1');
  await screen.findByRole('button', { name: 'Publier' });
  expect(screen.queryByRole('button', { name: 'Supprimer' })).not.toBeInTheDocument();
});

test('Supprimer : publiée → bouton grisé avec l’explication', async () => {
  renderAt('/admin/expositions/2');
  const button = await screen.findByRole('button', { name: 'Supprimer' });
  expect(button).toBeDisabled();
  expect(button).toHaveAttribute('title', 'Retirez d’abord l’exposition pour pouvoir la supprimer.');
});

test('Supprimer : confirmation, DELETE, retour à la liste avec le message', async () => {
  getExhibition.mockImplementation(() => ok({ ...DEDIEE, status: 'Withdrawn' }));
  deleteExhibition.mockReturnValue(ok(true));
  renderAt('/admin/expositions/2');
  fireEvent.click(await screen.findByRole('button', { name: 'Supprimer' }));
  const dialog = screen.getByRole('dialog', { hidden: true });
  expect(dialog).toHaveTextContent('Supprimer Salle Horizons ?');
  expect(dialog).toHaveTextContent('repasseront en « Automatique »');
  expect(deleteExhibition).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Supprimer', hidden: true }));
  await waitFor(() => expect(deleteExhibition).toHaveBeenCalledWith(2));
  expect(await screen.findByText('Exposition EXPO-HORIZONS supprimée.')).toBeInTheDocument();
});

test('Supprimer : refus du serveur affiché sur la fiche', async () => {
  getExhibition.mockImplementation(() => ok({ ...DEDIEE, status: 'Draft' }));
  deleteExhibition.mockRejectedValue(httpError(409, 'TRANSITION_INTERDITE', 'Exposition publiée : retirez-la d’abord, puis supprimez-la.'));
  renderAt('/admin/expositions/2');
  fireEvent.click(await screen.findByRole('button', { name: 'Supprimer' }));
  fireEvent.click(within(screen.getByRole('dialog', { hidden: true })).getByRole('button', { name: 'Supprimer', hidden: true }));
  expect(await screen.findByText(/retirez-la d’abord/)).toBeInTheDocument();
});
