import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ShippingAdminPage from './ShippingAdminPage';
import * as api from '../../lib/api/shippingAdminApi';

jest.mock('../../lib/api/shippingAdminApi');

const rate = (country, countryName, tier, tierLabel, cost, price, extra = {}) => ({
  country, countryName, tier, tierLabel, cost, costAdditional: 0, ruleKind: price === 0 ? 'offerte' : 'marge-euros', ruleValue: 0, roundCents: 100,
  price, additionalPrice: 0, minDays: 4, maxDays: 8, dutiesNotice: country === 'CH', enabled: true, pendingReason: null, updatedAt: '2026-12-23T08:00:00Z', ...extra,
});

const admin = {
  rates: [
    rate('FR', 'France', 'toile-s', 'Toile S (≤ 50 cm)', 8, 0),
    rate('CH', 'Suisse', 'toile-s', 'Toile S (≤ 50 cm)', 10.99, 11),
    rate('US', 'États-Unis', 'toile-l', 'Toile L (> 80 cm)', 33.45, 34, { pendingReason: 'hausse de 25,6 % (plus de 20 %)', pendingCost: 42 }),
  ],
  imports: [{ id: 3, createdAt: '2026-12-21T05:00:00Z', trigger: 'auto', status: 'applique', applied: 1, held: 1 }],
  maxAutoIncreasePercent: 20,
};

beforeEach(() => {
  api.getShippingAdmin.mockResolvedValue({ data: admin });
  api.getShippingHistory.mockResolvedValue({ data: [{ id: 1, at: '2026-12-23T08:00:00Z', actor: 'mins', source: 'admin', country: 'CH', tier: 'toile-s', field: 'prix client', oldValue: '11,00 €', newValue: '14,90 €' }] });
  api.updateShippingRate.mockResolvedValue({ data: {} });
  api.resolveShippingRate.mockResolvedValue({ data: {} });
});

test('la grille par pays, le coût Printumo pour info, les lignes à valider et l’historique', async () => {
  render(<ShippingAdminPage />);
  const ch = await screen.findByText('Suisse (CH)');
  expect(within(ch.closest('tr')).getByText('11,00 €')).toBeInTheDocument();
  expect(within(screen.getByText('France (FR)').closest('tr')).getByText('Offerte', { selector: 'strong' })).toBeInTheDocument();
  expect(screen.getByText(/À valider : hausse de 25,6 %/)).toBeInTheDocument();
  expect(screen.getByText('1 ligne(s) à valider (voir le tableau).')).toBeInTheDocument();
  expect(screen.getByText('11,00 € → 14,90 €')).toBeInTheDocument();
});

test('prix saisi à la main envoyé en centimes ; montant négatif refusé sans appel', async () => {
  render(<ShippingAdminPage />);
  const row = (await screen.findByText('Suisse (CH)')).closest('tr');
  const input = within(row).getByLabelText('Prix client CH toile-s');
  fireEvent.change(input, { target: { value: '-3' } });
  fireEvent.click(within(row).getByText('Enregistrer'));
  expect(await within(row).findByRole('alert')).toHaveTextContent('positif ou nul');
  expect(api.updateShippingRate).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: '14,90' } });
  fireEvent.click(within(row).getByText('Enregistrer'));
  await waitFor(() => expect(api.updateShippingRate).toHaveBeenCalledWith('CH', 'toile-s', expect.objectContaining({ priceCents: 1490 })));
});

test('« Charger les tarifs Printumo » montre l’aperçu ; rien n’est appliqué avant « Appliquer »', async () => {
  api.loadPrintumoRates.mockResolvedValue({ data: { success: true, runId: 9, unchanged: 30, lines: [
    { country: 'CH', countryName: 'Suisse', tier: 'toile-l', tierLabel: 'Toile L (> 80 cm)', kind: 'modifie', oldCost: 39.9, newCost: 41.9, oldPrice: 40, newPrice: 42, increasePercent: 5 },
    { country: 'MC', countryName: 'Monaco', tier: 'toile-s', tierLabel: 'Toile S (≤ 50 cm)', kind: 'nouveau', oldCost: null, newCost: 9, oldPrice: null, newPrice: 0 },
  ] } });
  api.applyPrintumoRates.mockResolvedValue({ data: { success: true, lines: [{}, {}] } });
  render(<ShippingAdminPage />);
  fireEvent.click(await screen.findByText('Charger les tarifs Printumo'));
  const preview = await screen.findByLabelText('Aperçu des changements');
  expect(within(preview).getByText('39,90 € → 41,90 €')).toBeInTheDocument();
  expect(within(preview).getByText('Modifié (+5 %)')).toBeInTheDocument();
  expect(within(preview).getByText('Nouveau')).toBeInTheDocument();
  expect(api.applyPrintumoRates).not.toHaveBeenCalled();
  fireEvent.click(within(preview).getByText('Appliquer'));
  await waitFor(() => expect(api.applyPrintumoRates).toHaveBeenCalledWith(9));
  expect(await screen.findByText('2 ligne(s) appliquée(s).')).toBeInTheDocument();
});

test('chargement en échec : message clair, pas d’aperçu', async () => {
  api.loadPrintumoRates.mockRejectedValue({ response: { status: 422, data: { error: 'Format inattendu de la grille toile : en-tête « x ».' } } });
  render(<ShippingAdminPage />);
  fireEvent.click(await screen.findByText('Charger les tarifs Printumo'));
  expect(await screen.findByRole('alert')).toHaveTextContent('Format inattendu');
  expect(screen.queryByLabelText('Aperçu des changements')).toBeNull();
});
