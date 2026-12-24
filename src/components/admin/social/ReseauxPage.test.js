import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { within } from '@testing-library/react';
import ReseauxPage, { PostForm } from './ReseauxPage';
import * as api from '../../../lib/api/socialApi';
import * as mirrorApi from '../../../lib/api/planningMirrorApi';

jest.mock('../../../lib/api/socialApi', () => ({
  getSocialNetworks: jest.fn(), getInstagramOverview: jest.fn(), instagramThumbnailUrl: jest.fn((id) => `/thumb/${id}`),
  getBestTimes: jest.fn(), listSocialPosts: jest.fn(), createSocialPost: jest.fn(), updateSocialPost: jest.fn(),
  deleteSocialPost: jest.fn(), setSocialPostStatus: jest.fn(), moveSocialPost: jest.fn(), socialPostAction: jest.fn(),
  importSocialCsv: jest.fn(), createBulkIdeas: jest.fn(), getSocialLabels: jest.fn(), createSocialLabel: jest.fn(),
  deleteSocialLabel: jest.fn(),
}));
jest.mock('../../../lib/api/planningMirrorApi', () => ({ getPlanningMirror: jest.fn() }));
jest.mock('../../../lib/api/collectionApi', () => ({ getCollections: jest.fn(() => Promise.resolve({ data: [] })) }));
jest.mock('../../../lib/api/artworkApi', () => ({ getArtworks: jest.fn(() => Promise.resolve({ data: [] })) }));

const networks = {
  canValidate: false, publishMode: 'essai',
  networks: [
    { key: 'facebook', name: 'Facebook', short: 'FB', connected: false, canPublish: false, connectHint: 'Même jeton Meta' },
    { key: 'instagram', name: 'Instagram', short: 'IG', connected: false, canPublish: false },
    { key: 'x', name: 'X', short: 'X', connected: false, canPublish: false, connectHint: 'Accès API payant' },
    { key: 'youtube', name: 'YouTube', short: 'YT', connected: false, canPublish: false, connectHint: 'Compte Google + clé API' },
    { key: 'tiktok', name: 'TikTok', short: 'TT', connected: false, canPublish: false, connectHint: 'TikTok for Developers' },
  ],
};

beforeEach(() => {
  api.getSocialNetworks.mockResolvedValue({ data: networks });
  api.listSocialPosts.mockResolvedValue({ data: [] });
  api.getSocialLabels.mockResolvedValue({ data: [] });
  mirrorApi.getPlanningMirror.mockResolvedValue({ data: { synced: false, items: [] } });
});

test('sans jeton : « Connexion Instagram à faire », sans erreur, mode essai affiché', async () => {
  api.getInstagramOverview.mockResolvedValue({ data: { configured: false, media: [] } });
  render(<MemoryRouter><ReseauxPage /></MemoryRouter>);
  expect(await screen.findByText('Connexion Instagram à faire')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByText(/Mode essai/)).toBeInTheDocument();
  ['Facebook', 'Instagram', 'X', 'YouTube', 'TikTok'].forEach((n) => expect(screen.getByRole('tab', { name: new RegExp(n) })).toBeInTheDocument());
  expect(screen.getByRole('tab', { name: /Planning/ })).toBeInTheDocument();
});

test('réseau non connecté : même mise en page, « Compte à connecter » et ce qu\'il faut', async () => {
  api.getInstagramOverview.mockResolvedValue({ data: { configured: false, media: [] } });
  render(<MemoryRouter><ReseauxPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('tab', { name: /YouTube/ }));
  expect(screen.getByText('YouTube : compte à connecter')).toBeInTheDocument();
  expect(screen.getByText('Compte Google + clé API')).toBeInTheDocument();
  expect(screen.getByTestId('table-publications')).toBeInTheDocument();
});

test('Instagram connecté : en direct, cartes, vues et portée affichées, Actualiser vide le cache', async () => {
  api.getInstagramOverview.mockResolvedValue({ data: {
    configured: true, fetchedAtUtc: new Date().toISOString(), profile: { username: 'mimiarteoff', followers: 1200 },
    followers: [{ day: '2026-12-01', followers: 1150 }, { day: '2026-12-22', followers: 1200 }], gainedSinceFirst: 50,
    media: [{ id: 'm1', productType: 'REELS', caption: 'Alluvions', permalink: 'https://instagram.com/reel/x', views: 1500, reach: 700, avgWatchTimeMs: 7400 }],
  } });
  render(<MemoryRouter><ReseauxPage /></MemoryRouter>);
  expect(await screen.findByText('@mimiarteoff')).toBeInTheDocument();
  expect(screen.getByTestId('en-direct')).toHaveTextContent(/En direct · il y a \d+ s/);
  expect(screen.getByText('1 500')).toBeInTheDocument();
  expect(screen.getByText('700')).toBeInTheDocument();
  expect(screen.getByText('7,4 s')).toBeInTheDocument();
  expect(screen.getByText('Ouvrir ↗')).toHaveAttribute('href', 'https://instagram.com/reel/x');
  fireEvent.click(screen.getByRole('button', { name: 'Actualiser' }));
  await waitFor(() => expect(api.getInstagramOverview).toHaveBeenLastCalledWith(28, true));
});

test('planning : calendrier, boutons ; fiche de l’admin seulement À PART, marquée hors planning', async () => {
  api.getInstagramOverview.mockResolvedValue({ data: { configured: false, media: [] } });
  const now = new Date();
  const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  api.listSocialPosts.mockResolvedValue({ data: [{ id: 3, network: 'instagram', kind: 'Reel', title: 'Reel Alluvions', status: 'AValider', scheduledAtParis: `${key}T12:30` }] });
  render(<MemoryRouter><ReseauxPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('tab', { name: /Planning/ }));
  expect(await screen.findByText('Planning automatique pas encore synchronisé.')).toBeInTheDocument();
  expect(screen.queryByText(/Reel Alluvions/)).toBeNull();
  fireEvent.click(await screen.findByLabelText(/Afficher à part les fiches saisies dans l’admin \(1\)/));
  expect(within(screen.getByTestId('fiches-hors-planning')).getByText(/Reel Alluvions/)).toBeInTheDocument();
  expect(within(screen.getByTestId('calendrier')).queryByText(/Reel Alluvions/)).toBeNull();
  expect(screen.getByText(/non validée, hors planning automatique/)).toBeInTheDocument();
  ['Aujourd’hui', '+ Ajouter', 'Mois', 'Semaine', 'Générer les Reels d’une collection'].forEach((n) => expect(screen.getByRole('button', { name: n })).toBeInTheDocument());
  expect(screen.getByText('Importer un CSV')).toBeInTheDocument();
  expect(screen.getByLabelText('Réseau')).toHaveDisplayValue('Tous les réseaux');
});

test('fiche : « Prêt » réservé au droit reseaux-validation', async () => {
  const post = { id: 9, network: 'instagram', kind: 'Reel', title: 'Reel', status: 'AValider', scheduledAtParis: '2026-12-12T12:30', reference: 'IG-09', mediaUrls: [] };
  const { unmount } = render(<PostForm post={post} canValidate={false} onClose={() => {}} onSaved={() => {}} />);
  expect(screen.getByText(/Instagram · Reel · samedi 12 décembre 2026 à 12h30 · IG-09/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Prêt' })).toBeDisabled();
  unmount();
  api.setSocialPostStatus.mockResolvedValue({ data: {} });
  render(<PostForm post={post} canValidate onClose={() => {}} onSaved={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Prêt' }));
  await waitFor(() => expect(api.setSocialPostStatus).toHaveBeenCalledWith(9, expect.objectContaining({ status: 'ValideParMins' })));
});

const shown = { id: 9, network: 'instagram', kind: 'Reel', title: 'Reel', status: 'AValider', scheduledAtParis: '2026-12-12T12:30',
  mediaUrls: ['https://mimiarte.com/media/r.mp4'], caption: 'Alluvions', hashtags: '#art', contentHash: 'abc123' };

test('fiche : « Prêt » envoie l’empreinte du contenu affiché', async () => {
  api.setSocialPostStatus.mockReset();
  api.setSocialPostStatus.mockResolvedValue({ data: {} });
  render(<PostForm post={shown} canValidate onClose={() => {}} onSaved={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Prêt' }));
  await waitFor(() => expect(api.setSocialPostStatus).toHaveBeenCalledWith(9,
    expect.objectContaining({ status: 'ValideParMins', contentHash: 'abc123' })));
});

test('fiche : légende modifiée sans enregistrer, « Prêt » ne part pas', async () => {
  api.setSocialPostStatus.mockReset();
  render(<PostForm post={shown} canValidate onClose={() => {}} onSaved={() => {}} />);
  fireEvent.change(screen.getByLabelText('Légende'), { target: { value: 'Alluvions, autre texte' } });
  fireEvent.click(screen.getByRole('button', { name: 'Prêt' }));
  expect(await screen.findByText('Enregistre d’abord tes modifications : « Prêt » valide la version enregistrée.')).toBeInTheDocument();
  expect(api.setSocialPostStatus).not.toHaveBeenCalled();
});

test('fiche : contenu changé entre l’affichage et le clic, refus du serveur affiché', async () => {
  api.setSocialPostStatus.mockReset();
  const message = 'Le contenu a changé depuis son affichage : recharge la fiche et relis-le avant de valider.';
  api.setSocialPostStatus.mockRejectedValue({ response: { status: 409, data: { code: 'ETAT_CHANGE', message } } });
  const onSaved = jest.fn();
  render(<PostForm post={shown} canValidate onClose={() => {}} onSaved={onSaved} />);
  fireEvent.click(screen.getByRole('button', { name: 'Prêt' }));
  expect(await screen.findByText(message)).toBeInTheDocument();
  expect(onSaved).not.toHaveBeenCalled();
});

test('fiche : les autres états n’envoient pas d’empreinte', async () => {
  api.setSocialPostStatus.mockReset();
  api.setSocialPostStatus.mockResolvedValue({ data: {} });
  render(<PostForm post={shown} canValidate onClose={() => {}} onSaved={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: 'Annulé' }));
  await waitFor(() => expect(api.setSocialPostStatus).toHaveBeenCalled());
  expect(api.setSocialPostStatus.mock.calls[0][1]).not.toHaveProperty('contentHash');
});

test('planning automatique : une mini card IG ET une FB par publication, chacune avec son état et sa story', async () => {
  api.getInstagramOverview.mockResolvedValue({ data: { configured: false, media: [] } });
  const now = new Date();
  const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  mirrorApi.getPlanningMirror.mockResolvedValue({ data: { synced: true, receivedAtUtc: '2026-12-24T17:42:00Z', items: [
    { id: 'p1', scheduledAtParis: `${key}T11:00`, kind: 'Carousel', title: 'Les Bougies', reference: 'ABL-004', channels: [
      { network: 'instagram', state: 'Publie', mediaId: '179', link: 'https://www.instagram.com/p/DhVGlGlG5WB/', story: { state: 'Publie' } },
      { network: 'facebook', state: 'Echec', detail: 'code 100', story: { state: 'Echec', detail: 'non envoyée' } }] },
  ] } });
  render(<MemoryRouter><ReseauxPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('tab', { name: /Planning/ }));
  const ig = await screen.findByTestId('card-p1-instagram');
  const fb = screen.getByTestId('card-p1-facebook');
  expect(ig).toHaveTextContent('IG11:00CarrouselLes Bougies');
  expect(fb).toHaveTextContent('FB11:00CarrouselLes Bougies');
  expect(within(ig).getByTestId('etat-card')).toHaveTextContent('Publié');
  expect(within(fb).getByTestId('etat-card')).toHaveTextContent('Échec');
  expect(within(ig).getByTestId('story-card')).toHaveTextContent('story publiée');
  expect(within(fb).getByTestId('story-card')).toHaveTextContent('story en échec');
  expect(ig).toHaveAttribute('href', 'https://www.instagram.com/p/DhVGlGlG5WB/');
  expect(fb.tagName).toBe('DIV');
  expect(fb.getAttribute('title')).toContain('code 100');
  expect(screen.getByTestId('planning-auto')).toHaveTextContent('1 publication(s)');
  fireEvent.change(screen.getByLabelText('Réseau'), { target: { value: 'facebook' } });
  expect(screen.queryByTestId('card-p1-instagram')).toBeNull();
  expect(screen.getByTestId('card-p1-facebook')).toBeInTheDocument();
});

test('planning automatique illisible : message, aucune card inventée', async () => {
  api.getInstagramOverview.mockResolvedValue({ data: { configured: false, media: [] } });
  mirrorApi.getPlanningMirror.mockRejectedValue({ response: { data: { message: 'Accès refusé.' } } });
  render(<MemoryRouter><ReseauxPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('tab', { name: /Planning/ }));
  expect(await screen.findByText(/Planning automatique illisible : Accès refusé\./)).toBeInTheDocument();
  expect(screen.queryByTestId(/^card-/)).toBeNull();
});

test('« + » : la fiche créée s’affiche aussitôt à part, mise en évidence, même hors filtres ; jamais dans le calendrier', async () => {
  api.getInstagramOverview.mockResolvedValue({ data: { configured: false, media: [] } });
  api.createSocialPost.mockResolvedValue({ data: { id: 41, network: 'instagram', kind: 'Post', title: 'Idée neuve', status: 'Brouillon', scheduledAtParis: '2027-03-02T12:30' } });
  render(<MemoryRouter><ReseauxPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('tab', { name: /Planning/ }));
  fireEvent.change(screen.getByLabelText('État'), { target: { value: 'Publie' } });
  expect(screen.queryByTestId('fiches-hors-planning')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '+ Ajouter' }));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  const list = await screen.findByTestId('fiches-hors-planning');
  expect(within(list).getByRole('status')).toHaveTextContent('Fiche ajoutée hors planning automatique, l’équipe la programmera.');
  expect(within(list).getByRole('button', { name: /Idée neuve/ })).toHaveClass('is-new');
  expect(screen.getByLabelText(/Afficher à part les fiches saisies dans l’admin \(1\)/)).toBeChecked();
  expect(within(screen.getByTestId('calendrier')).queryByText(/Idée neuve/)).toBeNull();
});

test('modifier une fiche existante n’annonce aucune création', async () => {
  api.getInstagramOverview.mockResolvedValue({ data: { configured: false, media: [] } });
  const now = new Date();
  const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const post = { id: 3, network: 'instagram', kind: 'Reel', title: 'Reel Alluvions', status: 'AValider', scheduledAtParis: `${key}T12:30` };
  api.listSocialPosts.mockResolvedValue({ data: [post] });
  api.updateSocialPost.mockResolvedValue({ data: post });
  render(<MemoryRouter><ReseauxPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('tab', { name: /Planning/ }));
  fireEvent.click(await screen.findByLabelText(/Afficher à part les fiches saisies dans l’admin \(1\)/));
  fireEvent.click(screen.getByRole('button', { name: /Reel Alluvions/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Enregistrer' })).toBeNull());
  expect(screen.queryByText(/Fiche ajoutée/)).toBeNull();
});
