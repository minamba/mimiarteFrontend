import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PricingAdminPage from './PricingAdminPage';
import * as api from '../../lib/api/pricingApi';

jest.mock('../../lib/api/pricingApi');

const admin = {
  provider: 'printumo',
  canImport: true,
  settings: { coefficient: 2.5, vatRate: 0.2, country: 'FR' },
  schedule: { day: 'Monday', hour: 4, timeZone: 'Europe/Paris', nextRunUtc: '2026-12-21T03:00:00Z' },
  imports: [
    { id: 2, trigger: 'planifie', startedAt: '2026-12-14T03:00:05Z', success: true, added: 0, updated: 3, message: '128 tarifs lus.' },
    { id: 1, trigger: 'demarrage', startedAt: '2026-12-13T10:00:00Z', success: false, added: 0, updated: 0, message: 'Délai dépassé' },
  ],
  costs: [
    { id: 1, support: 'papier', size: '70x50', framed: true, cost: 48, shipping: 10.99, mat: 0, source: 'import' },
    { id: 2, support: 'papier', size: '21x14.8', framed: true, cost: 19.2, shipping: 8.99, mat: 0, source: 'import' },
    { id: 3, support: 'toile', size: '40x30', framed: false, cost: 17.76, shipping: 8, mat: 0, source: 'manuel' },
  ],
};

beforeEach(() => {
  api.getPricingAdmin.mockResolvedValue({ data: admin });
  api.importPricing.mockResolvedValue({ data: { added: 0, updated: 5 } });
});

test('la page Tarifs montre la planification hebdomadaire, le dernier import et la grille triée', async () => {
  render(<PricingAdminPage />);
  expect(await screen.findByText('Chaque lundi à 4 h')).toBeInTheDocument();
  expect(screen.getByText(/Automatique · 0 ajoutés, 3 modifiés/)).toBeInTheDocument();
  expect(screen.getByText('Échec : Délai dépassé')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Tirage d’art · encadré' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Toile · tendue, sans cadre' })).toBeInTheDocument();
  // Plus petit format en premier.
  const formats = screen.getAllByRole('row').map((r) => r.cells[0].textContent).filter((t) => t.includes('cm'));
  expect(formats.slice(0, 2)).toEqual(['21 × 14,8 cm', '70 × 50 cm']);
});

test('« Mettre à jour maintenant » lance l’import et affiche le résultat', async () => {
  render(<PricingAdminPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Mettre à jour maintenant' }));
  expect(await screen.findByText('Tarifs à jour : 0 ajoutés, 5 modifiés.')).toBeInTheDocument();
  expect(api.importPricing).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(api.getPricingAdmin).toHaveBeenCalledTimes(2));   // grille rechargée
});

test('le statut fiscal se change dans l’admin (micro-entreprise → société)', async () => {
  const fiscal = { status: 'micro', vatFranchise: true, socialRate: 0.123, source: 'admin', changedAt: '2026-12-15T10:00:00Z', history: [] };
  api.getPricingAdmin.mockResolvedValue({ data: { ...admin, fiscal } });
  api.updateFiscalProfile.mockResolvedValue({ data: { ...admin, fiscal: { ...fiscal, status: 'societe', vatFranchise: false, socialRate: 0 } } });
  render(<PricingAdminPage />);
  expect(await screen.findByText('Statut fiscal')).toBeInTheDocument();
  expect(screen.getByText('En vigueur depuis le 15 décembre 2026')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: /Cotisations sociales/ })).toHaveValue('12,3');
  const save = screen.getByRole('button', { name: 'Enregistrer le statut' });
  expect(save).toBeDisabled();
  fireEvent.click(screen.getByRole('radio', { name: /Société/ }));
  expect(screen.queryByRole('textbox', { name: /Cotisations sociales/ })).not.toBeInTheDocument();
  fireEvent.click(save);
  await waitFor(() => expect(api.updateFiscalProfile).toHaveBeenCalledWith('societe', 0));
  expect(await screen.findByText(/Les prix de vente ne changent pas/)).toBeInTheDocument();
});

test('les repères de prix de marché se règlent dans l’admin et montrent la courbe par taille', async () => {
  const market = {
    paperAnchor: 89, canvasAnchor: 69, exponent: 0.6, source: 'config', changedAt: null,
    levels: [{ label: 'Accessible', factor: 0.85 }, { label: 'Conseillé', factor: 1 }, { label: 'Premium', factor: 1.25 }],
    samples: [{ support: 'papier', size: '30,5×20,3', price: 89 }, { support: 'toile', size: '60×40', price: 159 }],
  };
  api.getPricingAdmin.mockResolvedValue({ data: { ...admin, market } });
  api.updateMarketProfile.mockResolvedValue({ data: { ...admin, market: { ...market, paperAnchor: 99, source: 'admin' } } });
  render(<PricingAdminPage />);
  expect(await screen.findByText('Prix de marché')).toBeInTheDocument();
  expect(screen.getByText('60×40 cm')).toBeInTheDocument();
  const save = screen.getByRole('button', { name: 'Enregistrer les repères' });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox', { name: /Tirage d’art encadré 30 × 20 cm/ }), { target: { value: '99' } });
  fireEvent.click(save);
  await waitFor(() => expect(api.updateMarketProfile).toHaveBeenCalledWith(99, 69));
});
