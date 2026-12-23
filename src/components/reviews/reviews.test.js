import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { StarInput } from './Stars';
import ReviewsPage from './ReviewsPage';
import ReviewOrderPage from './ReviewOrderPage';
import ArtworkReviewsSection, { RatingSummaryLink, productJsonLd } from './ArtworkReviews';
import { getReviewFormByToken, getReviews, submitReviewByToken } from '../../lib/api/reviewApi';

jest.mock('../../lib/api/reviewApi', () => ({
  ...jest.requireActual('../../lib/api/reviewApi'),
  getReviews: jest.fn(),
  reportReview: jest.fn(),
  getReviewFormByToken: jest.fn(),
  submitReviewByToken: jest.fn(),
  getMyReviewForm: jest.fn(),
  submitMyReview: jest.fn(),
}));

// jsdom ne connaît pas showModal : la fenêtre s'ouvre en posant l'attribut « open ».
beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  }
});

const policy = { moderationDays: 3, retentionYears: 3, minBody: 20, maxBody: 2000, maxTitle: 120, maxPhotos: 3 };
const reportReasons = [{ code: 'faux_avis', label: 'Je pense que cet avis est faux' }, { code: 'autre', label: 'Autre raison' }];

const review = (over = {}) => ({
  id: 7, rating: 5, title: 'Magnifique', body: 'Les couleurs sont fidèles et le cadre est superbe.', author: 'Camille E.', city: 'Lyon',
  createdAt: '2026-12-10T10:00:00Z', updatedAt: null, experienceAt: '2026-12-03T10:00:00Z', verified: true,
  artwork: { id: 3, slug: 'le-grand-calme', title: 'Le grand calme', image: null }, finishLabel: 'Tirage d’art encadré · Noir',
  photos: [{ id: 1, url: '/media/avis/a.webp' }], reply: { text: 'Merci Camille !', at: '2026-12-11T10:00:00Z' },
  ...over,
});

const page = (items = [review()], over = {}) => ({
  summary: { average: 4.5, count: 2, distribution: [{ stars: 5, count: 1 }, { stars: 4, count: 1 }, { stars: 3, count: 0 }, { stars: 2, count: 0 }, { stars: 1, count: 0 }] },
  items, found: items.length, page: 1, pageSize: 10, policy, reportReasons, ...over,
});

// ================================================================ étoiles

const Stars = () => {
  const [value, setValue] = useState(0);
  return (
    <>
      <p id="label">Votre note</p>
      <StarInput value={value} onChange={setValue} labelledBy="label" />
      <output data-testid="value">{value}</output>
    </>
  );
};

test('étoiles : groupe radio libellé, utilisable au clavier (flèches, Début, Fin)', () => {
  render(<Stars />);
  const group = screen.getByRole('radiogroup', { name: 'Votre note' });
  const radios = within(group).getAllByRole('radio');
  expect(radios).toHaveLength(5);
  // Une seule étoile dans l'ordre de tabulation (la première tant qu'aucune note n'est choisie).
  expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1, -1, -1]);
  expect(radios[3]).toHaveAccessibleName('4 étoiles — Très bien');

  radios[0].focus();
  fireEvent.keyDown(group, { key: 'ArrowRight' });
  expect(screen.getByTestId('value')).toHaveTextContent('1');
  fireEvent.keyDown(group, { key: 'ArrowRight' });
  expect(screen.getByTestId('value')).toHaveTextContent('2');
  expect(radios[1]).toHaveAttribute('aria-checked', 'true');
  expect(radios[1]).toHaveFocus();
  fireEvent.keyDown(group, { key: 'End' });
  expect(screen.getByTestId('value')).toHaveTextContent('5');
  fireEvent.keyDown(group, { key: 'ArrowLeft' });
  expect(screen.getByTestId('value')).toHaveTextContent('4');
  fireEvent.keyDown(group, { key: 'Home' });
  expect(screen.getByTestId('value')).toHaveTextContent('1');
  fireEvent.click(radios[2]);
  expect(screen.getByTestId('value')).toHaveTextContent('3');
  expect(radios[2]).toHaveAttribute('tabindex', '0');
});

// ================================================================ formulaire « Donner votre avis »

const form = (over = {}) => ({
  orderNumber: 'MA-2026-0042', firstName: 'Camille', author: 'Camille E.', city: 'Paris', deliveredAt: '2026-12-03T10:00:00Z',
  canReview: true, reason: null, policy,
  items: [
    { artworkId: 3, slug: 'le-grand-calme', title: 'Le grand calme', image: null, finishLabel: 'Tirage d’art encadré · Noir', sizeLabel: '50 × 70 cm', review: null },
    { artworkId: 4, slug: 'aube', title: 'Aube', image: null, finishLabel: 'Toile', sizeLabel: '40 × 60 cm', review: null },
  ],
  ...over,
});

const renderToken = () => render(
  <MemoryRouter initialEntries={['/avis/MA-2026-0042.signature']}>
    <Routes><Route path="/avis/:jeton" element={<ReviewOrderPage mode="token" />} /></Routes>
  </MemoryRouter>,
);

test('formulaire : un bloc par œuvre, champs obligatoires vérifiés, envoi puis remerciement', async () => {
  getReviewFormByToken.mockResolvedValue({ data: form() });
  submitReviewByToken.mockImplementation((token, artworkId, body) => Promise.resolve({ data: {
    message: 'Merci, votre avis sera publié après relecture.',
    review: { id: 9, status: 'en_attente', statusLabel: 'En attente de relecture', rating: Number(body.get('rating')), title: body.get('title'), body: body.get('body'), city: null, createdAt: '2026-12-16T10:00:00Z', updatedAt: null, photos: [] },
  } }));
  renderToken();

  expect(await screen.findByRole('heading', { name: 'Le grand calme' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Aube' })).toBeInTheDocument();
  expect(screen.getByText('Commande MA-2026-0042', { exact: false })).toBeInTheDocument();
  expect(getReviewFormByToken).toHaveBeenCalledWith('MA-2026-0042.signature');

  const block = screen.getByRole('form', { name: 'Votre avis sur « Le grand calme »' });
  // Envoi sans note : refusé côté navigateur, rien n'est envoyé.
  fireEvent.click(within(block).getByRole('button', { name: 'Envoyer mon avis' }));
  expect(within(block).getByRole('alert')).toHaveTextContent('Choisissez une note de 1 à 5 étoiles.');
  expect(submitReviewByToken).not.toHaveBeenCalled();

  fireEvent.click(within(block).getByRole('radio', { name: /4 étoiles/ }));
  fireEvent.change(within(block).getByLabelText(/Votre avis/), { target: { value: 'Trop court' } });
  fireEvent.click(within(block).getByRole('button', { name: 'Envoyer mon avis' }));
  expect(within(block).getByRole('alert')).toHaveTextContent('au moins 20 caractères');

  fireEvent.change(within(block).getByLabelText(/Votre avis/), { target: { value: 'Les couleurs sont fidèles, le cadre est très soigné.' } });
  fireEvent.click(within(block).getByRole('button', { name: 'Envoyer mon avis' }));
  expect(within(block).getByRole('alert')).toHaveTextContent('consentement');
  expect(within(block).getByText(/prénom et l’initiale de mon nom \(Camille E\.\)/)).toBeInTheDocument();

  fireEvent.click(within(block).getByRole('checkbox'));
  fireEvent.click(within(block).getByRole('button', { name: 'Envoyer mon avis' }));
  await waitFor(() => expect(submitReviewByToken).toHaveBeenCalledTimes(1));
  const [token, artworkId, sent] = submitReviewByToken.mock.calls[0];
  expect(token).toBe('MA-2026-0042.signature');
  expect(artworkId).toBe(3);
  expect(sent.get('rating')).toBe('4');
  expect(sent.get('consent')).toBe('true');

  expect(await screen.findByText('Merci, votre avis sera publié après relecture.')).toBeInTheDocument();
  expect(screen.getAllByText(/En attente de relecture/).length).toBeGreaterThan(0);
  // L'autre œuvre garde son formulaire.
  expect(screen.getByRole('form', { name: 'Votre avis sur « Aube »' })).toBeInTheDocument();
});

test('formulaire : commande pas encore livrée → message, aucun formulaire ; avis refusé → motif montré', async () => {
  getReviewFormByToken.mockResolvedValue({ data: form({
    canReview: false, reason: 'Vous pourrez donner votre avis dès que votre commande vous aura été livrée.',
    items: [{ artworkId: 3, title: 'Le grand calme', finishLabel: 'Toile', review: null }],
  }) });
  const { unmount } = renderToken();
  expect(await screen.findByText(/dès que votre commande vous aura été livrée/)).toBeInTheDocument();
  expect(screen.queryByRole('form')).not.toBeInTheDocument();
  unmount();

  getReviewFormByToken.mockResolvedValue({ data: form({ items: [{
    artworkId: 3, title: 'Le grand calme', finishLabel: 'Toile',
    review: { id: 9, status: 'refuse', statusLabel: 'Non publié', rating: 2, title: null, body: 'Un texte de plus de vingt caractères.', createdAt: '2026-12-10T10:00:00Z', updatedAt: null, photos: [], rejectReason: 'Votre avis contient des données personnelles.', rejectNote: null },
  }] }) });
  renderToken();
  expect(await screen.findByText(/Motif : Votre avis contient des données personnelles/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Modifier mon avis' }));
  expect(screen.getByRole('button', { name: 'Envoyer mon avis modifié' })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /2 étoiles/ })).toHaveAttribute('aria-checked', 'true');
});

test('formulaire : lien invalide', async () => {
  getReviewFormByToken.mockRejectedValue({ response: { status: 404, data: {} } });
  renderToken();
  expect(await screen.findByRole('alert')).toHaveTextContent('Ce lien d’avis n’est pas valide.');
});

// ================================================================ page publique « Avis clients »

const renderPublic = (url = '/avis') => render(
  <MemoryRouter initialEntries={[url]}>
    <Routes><Route path="/avis" element={<ReviewsPage />} /></Routes>
  </MemoryRouter>,
);

test('page publique : résumé, répartition, avis complet (achat vérifié, dates, œuvre, réponse) et encart de modération', async () => {
  getReviews.mockResolvedValue({ data: page() });
  renderPublic();
  expect(await screen.findByText('Achat vérifié')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ce que nos clients en disent');
  expect(screen.getAllByRole('img', { name: 'Note : 4,5 sur 5' }).length).toBeGreaterThan(0);
  expect(screen.getByText('2 avis vérifiés')).toBeInTheDocument();
  expect(screen.getByRole('list', { name: 'Répartition des notes' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Filtrer : 5 étoiles : 1 avis (50 %)' })).toBeInTheDocument();

  expect(screen.getByText('Camille E.')).toBeInTheDocument();
  expect(screen.getByText(/Avis du 10 décembre 2026/)).toHaveTextContent('Livraison du 3 décembre 2026');
  expect(screen.getByRole('link', { name: 'Le grand calme' })).toHaveAttribute('href', '/artworks/le-grand-calme');
  expect(screen.getByText('Merci Camille !')).toBeInTheDocument();
  expect(screen.getByText(/Réponse de Mimiarte/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Comment les avis sont-ils collectés et modérés ?' })).toBeInTheDocument();
  expect(screen.getByText(/Les avis négatifs sont publiés comme les autres/)).toBeInTheDocument();
  expect(screen.getByText(/Aucune contrepartie/)).toBeInTheDocument();
  expect(getReviews).toHaveBeenCalledWith(expect.objectContaining({ sort: 'recent', page: 1 }));

  // Photo en grand, fermée par Échap.
  fireEvent.click(screen.getByRole('button', { name: 'Agrandir la photo 1' }));
  expect(screen.getByRole('dialog', { name: 'Photo 1 sur 1' })).toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('dialog', { name: 'Photo 1 sur 1' })).not.toBeInTheDocument();

  // « Signaler cet avis » ouvre le formulaire court.
  fireEvent.click(screen.getByRole('button', { name: 'Signaler cet avis' }));
  expect(screen.getByRole('radio', { name: 'Je pense que cet avis est faux' })).toBeInTheDocument();
});

test('page publique : filtres par note, avec photos et tri relancent la recherche', async () => {
  getReviews.mockResolvedValue({ data: page() });
  renderPublic();
  await screen.findByText('Achat vérifié');

  fireEvent.click(screen.getByRole('button', { name: '5 étoiles' }));
  await waitFor(() => expect(getReviews).toHaveBeenLastCalledWith(expect.objectContaining({ rating: 5 })));

  fireEvent.click(screen.getByRole('checkbox', { name: 'Avec photos' }));
  await waitFor(() => expect(getReviews).toHaveBeenLastCalledWith(expect.objectContaining({ rating: 5, photos: true })));

  fireEvent.change(screen.getByRole('combobox', { name: 'Trier les avis' }), { target: { value: 'worst' } });
  await waitFor(() => expect(getReviews).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'worst' })));

  fireEvent.click(screen.getByRole('button', { name: 'Toutes' }));
  await waitFor(() => expect(getReviews).toHaveBeenLastCalledWith(expect.objectContaining({ rating: undefined })));
});

test('page publique : aucun avis', async () => {
  getReviews.mockResolvedValue({ data: page([], { summary: { average: 0, count: 0, distribution: [] } }) });
  renderPublic();
  expect(await screen.findByText('Aucun avis publié pour le moment.')).toBeInTheDocument();
  // Audit conversion (23/12/2026) : pas de « 0,0/5 · 0 avis vérifié » en grand, ni étoiles vides, ni barres à 0.
  expect(screen.queryByText(/0[,.]0/)).toBeNull();
  expect(screen.queryByText('/5')).toBeNull();
  expect(screen.queryByText(/avis vérifiés?$/)).toBeNull();
  expect(screen.queryByRole('list', { name: 'Répartition des notes' })).toBeNull();
});

test('page publique : avec de vrais avis, la note et le nombre restent affichés', async () => {
  getReviews.mockResolvedValue({ data: page([review()], { summary: { average: 5, count: 1, distribution: [{ stars: 5, count: 1 }] } }) });
  renderPublic();
  expect(await screen.findByText('1 avis vérifié')).toBeInTheDocument();
  expect(screen.getByText('/5')).toBeInTheDocument();
});

// ================================================================ page produit

test('page produit : note près du titre, 3 derniers avis, données structurées seulement avec de vrais avis', () => {
  const art = { title: 'Le grand calme', slug: 'le-grand-calme', image: '/media/art.webp', description: 'Un paysage.' };
  const data = page([review(), review({ id: 8, rating: 4, title: null, reply: null, photos: [] })]);
  render(
    <MemoryRouter>
      <RatingSummaryLink data={data} />
      <ArtworkReviewsSection art={art} data={data} />
    </MemoryRouter>,
  );
  expect(screen.getByRole('link', { name: 'Note moyenne 4,5 sur 5, 2 avis : voir les avis' })).toHaveAttribute('href', '#avis');
  expect(screen.getByRole('heading', { name: 'Avis sur cette œuvre' })).toBeInTheDocument();
  expect(screen.getAllByText('Achat vérifié')).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'Voir tous les avis' })).toHaveAttribute('href', '/avis');

  const json = JSON.parse(screen.getByTestId('rv-jsonld').textContent);
  expect(json['@type']).toBe('Product');
  expect(json.aggregateRating).toEqual({ '@type': 'AggregateRating', ratingValue: 4.5, reviewCount: 2, bestRating: 5, worstRating: 1 });
  expect(json.review).toHaveLength(2);
  expect(json.review[0].author.name).toBe('Camille E.');
  expect(json.review[0].datePublished).toBe('2026-12-10');
});

test('page produit : sans avis publié, ni note, ni données structurées inventées', () => {
  const art = { title: 'Aube', slug: 'aube' };
  const empty = page([], { summary: { average: 0, count: 0, distribution: [] } });
  render(
    <MemoryRouter>
      <RatingSummaryLink data={empty} />
      <ArtworkReviewsSection art={art} data={empty} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole('link', { name: /Note moyenne/ })).not.toBeInTheDocument();
  expect(screen.getByText(/Aucun avis publié sur cette œuvre/)).toBeInTheDocument();
  expect(screen.queryByTestId('rv-jsonld')).not.toBeInTheDocument();
  expect(productJsonLd(art, empty)).toBeNull();
  expect(productJsonLd(art, null)).toBeNull();
});
