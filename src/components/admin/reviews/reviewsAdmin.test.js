import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ReviewsAdminPage from './ReviewsAdminPage';
import ReviewAdminDetailPage from './ReviewAdminDetailPage';
import {
  getAdminReview, publishReview, rejectReview, replyReview, resolveReviewReport, searchAdminReviews, setReviewPhotoHidden,
} from '../../../lib/api/reviewApi';

jest.mock('../../../lib/api/reviewApi', () => ({
  searchAdminReviews: jest.fn(), getAdminReview: jest.fn(), publishReview: jest.fn(), rejectReview: jest.fn(),
  replyReview: jest.fn(), setReviewPhotoHidden: jest.fn(), resolveReviewReport: jest.fn(), getReviewCounts: jest.fn(),
}));

beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
    HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
  }
});

const reasons = [
  { code: 'injurieux', label: 'Propos injurieux, diffamatoires ou discriminatoires' },
  { code: 'donnees_personnelles', label: 'Données personnelles' },
];

const row = {
  id: 12, status: 'en_attente', statusLabel: 'En attente de relecture', rating: 1, title: 'Déçu', excerpt: 'Le cadre est arrivé abîmé, emballage insuffisant.',
  author: 'Camille E.', email: 'camille@example.com', city: null, orderId: 40, orderNumber: 'MA-2026-0042', artworkTitle: 'Le grand calme',
  artworkImage: null, photoCount: 1, openReports: 0, hasReply: false, createdAt: '2026-12-15T10:00:00Z', updatedAt: null,
};
const list = { items: [row], found: 1, page: 1, pageSize: 30, stats: { average: 4.2, published: 18, pending: 3, reported: 1, rejected: 2 }, rejectReasons: reasons };

const detail = (over = {}) => ({
  review: {
    id: 12, status: 'en_attente', statusLabel: 'En attente de relecture', rating: 1, title: 'Déçu', body: 'Le cadre est arrivé abîmé, emballage insuffisant.',
    author: 'Camille E.', city: 'Lyon', consent: true, consentAt: '2026-12-15T10:00:00Z', createdAt: '2026-12-15T10:00:00Z', updatedAt: null,
    publishedAt: null, experienceAt: '2026-12-08T10:00:00Z', moderatedAt: null, moderatedBy: null, rejectReason: null, rejectReasonLabel: null, rejectNote: null,
    reply: null,
    artwork: { id: 3, slug: 'le-grand-calme', title: 'Le grand calme', image: null, finishLabel: 'Toile', sizeLabel: '50 × 70 cm' },
    order: { id: 40, number: 'MA-2026-0042', status: 'livree', statusLabel: 'Livrée', deliveredAt: '2026-12-08T10:00:00Z' },
    customer: { id: 5, email: 'camille@example.com', name: 'Camille Essai', guest: false },
    photos: [{ id: 21, url: '/media/avis/a.webp', hidden: false }],
    reports: [{ id: 31, reason: 'faux_avis', reasonLabel: 'Je pense que cet avis est faux', details: 'Douteux', email: null, createdAt: '2026-12-16T08:00:00Z', handledAt: null, handledBy: null, resolution: null }],
    events: [{ id: 1, createdAt: '2026-12-15T10:00:00Z', action: 'depose', message: 'Avis déposé (1 étoile), 1 photo.', author: 'client (lien de l’e-mail)' }],
    ...over,
  },
  rejectReasons: reasons,
});

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/admin/avis" element={<ReviewsAdminPage />} />
      <Route path="/admin/avis/:id" element={<ReviewAdminDetailPage />} />
    </Routes>
  </MemoryRouter>,
);

test('liste : chiffres, rappel légal, avis à modérer par défaut, filtres', async () => {
  searchAdminReviews.mockResolvedValue({ data: list });
  renderAt('/admin/avis');
  expect(await screen.findByRole('link', { name: 'Déçu' })).toHaveAttribute('href', '/admin/avis/12');
  const kpis = screen.getByRole('list', { name: 'Chiffres des avis' });
  expect(kpis).toHaveTextContent('4,2note moyenne / 5');
  expect(kpis).toHaveTextContent('3en attente');
  expect(kpis).toHaveTextContent('1signalés');
  expect(screen.getByRole('note')).toHaveTextContent('ne peut jamais être refusé parce qu’il est négatif');
  expect(searchAdminReviews).toHaveBeenCalledWith(expect.objectContaining({ status: 'en_attente', page: 1 }));

  fireEvent.click(screen.getByRole('button', { name: 'Signalés' }));
  await waitFor(() => expect(searchAdminReviews).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'signale' })));
  fireEvent.change(screen.getByRole('combobox', { name: 'Note' }), { target: { value: '1' } });
  await waitFor(() => expect(searchAdminReviews).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'signale', rating: '1' })));
  fireEvent.click(screen.getByRole('button', { name: 'Tous' }));
  await waitFor(() => expect(searchAdminReviews).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined })));
});

test('fiche : texte, commande et client liés, historique ; publier un avis négatif', async () => {
  getAdminReview.mockResolvedValue({ data: detail() });
  publishReview.mockResolvedValue({ data: detail({ status: 'publie', statusLabel: 'Publié', publishedAt: '2026-12-16T10:00:00Z' }) });
  renderAt('/admin/avis/12');
  expect(await screen.findByRole('heading', { name: 'Avis de Camille E.', level: 1 })).toBeInTheDocument();
  expect(screen.getByText('Le cadre est arrivé abîmé, emballage insuffisant.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'MA-2026-0042' })).toHaveAttribute('href', '/admin/orders/40');
  expect(screen.getByRole('link', { name: 'Camille Essai' })).toHaveAttribute('href', '/admin/customers/5');
  expect(screen.getByText(/Avis déposé \(1 étoile\)/)).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Publier' }));
  const dialog = screen.getByRole('dialog', { name: 'Publier cet avis ?' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Publier' }));
  await waitFor(() => expect(publishReview).toHaveBeenCalledWith(12));
  expect(await screen.findByText('Avis publié : il est visible sur le site.')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Publier' })).not.toBeInTheDocument();
});

test('fiche : refuser exige un motif de la liste', async () => {
  getAdminReview.mockResolvedValue({ data: detail() });
  rejectReview.mockResolvedValue({ data: detail({ status: 'refuse', statusLabel: 'Non publié', rejectReason: 'donnees_personnelles', rejectReasonLabel: 'Données personnelles' }) });
  renderAt('/admin/avis/12');
  await screen.findByRole('heading', { name: 'Avis de Camille E.', level: 1 });

  fireEvent.click(screen.getByRole('button', { name: 'Refuser…' }));
  const dialog = screen.getByRole('dialog', { name: 'Refuser cet avis' });
  const submit = within(dialog).getByRole('button', { name: 'Refuser l’avis' });
  expect(submit).toBeDisabled();   // pas de motif, pas de refus
  expect(within(dialog).getByText(/ne peut jamais être refusé parce qu’il est négatif/)).toBeInTheDocument();
  const options = within(dialog).getAllByRole('option').map((o) => o.textContent);
  options.forEach((o) => expect(o).not.toMatch(/négatif|note/i));

  fireEvent.change(within(dialog).getByRole('combobox', { name: 'Motif du refus' }), { target: { value: 'donnees_personnelles' } });
  fireEvent.change(within(dialog).getByLabelText('Précision pour l’auteur (facultatif)'), { target: { value: 'Téléphone visible' } });
  expect(submit).toBeEnabled();
  fireEvent.click(submit);
  await waitFor(() => expect(rejectReview).toHaveBeenCalledWith(12, 'donnees_personnelles', 'Téléphone visible'));
  expect(await screen.findByText(/Avis refusé : il n’est pas publié/)).toBeInTheDocument();
});

test('fiche : réponse publique, masquer une photo, traiter un signalement', async () => {
  getAdminReview.mockResolvedValue({ data: detail() });
  replyReview.mockResolvedValue({ data: detail({ reply: { text: 'Nous sommes désolés.', at: '2026-12-16T10:00:00Z', by: 'admin@example.com' } }) });
  setReviewPhotoHidden.mockResolvedValue({ data: detail({ photos: [{ id: 21, url: '/media/avis/a.webp', hidden: true }] }) });
  resolveReviewReport.mockResolvedValue({ data: detail({ reports: [{ ...detail().review.reports[0], handledAt: '2026-12-16T11:00:00Z', handledBy: 'admin@example.com', resolution: 'Achat réel' }] }) });
  renderAt('/admin/avis/12');
  await screen.findByRole('heading', { name: 'Avis de Camille E.', level: 1 });

  const publishReply = screen.getByRole('button', { name: 'Publier la réponse' });
  expect(publishReply).toBeDisabled();
  fireEvent.change(screen.getByPlaceholderText('Merci pour votre avis…'), { target: { value: 'Nous sommes désolés.' } });
  fireEvent.click(publishReply);
  await waitFor(() => expect(replyReview).toHaveBeenCalledWith(12, 'Nous sommes désolés.'));
  expect(await screen.findByRole('button', { name: 'Retirer la réponse' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Masquer la photo 1' }));
  await waitFor(() => expect(setReviewPhotoHidden).toHaveBeenCalledWith(12, 21, true));
  expect(await screen.findByRole('button', { name: 'Afficher la photo 1' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Traiter le signalement' }));
  const dialog = screen.getByRole('dialog', { name: 'Traiter le signalement' });
  fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'Achat réel' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Marquer comme traité' }));
  await waitFor(() => expect(resolveReviewReport).toHaveBeenCalledWith(12, 31, 'Achat réel'));
  expect(await screen.findByText(/Traité le .* par admin@example.com : Achat réel/)).toBeInTheDocument();
});
