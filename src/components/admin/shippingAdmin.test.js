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
    rate('FR', 'France', 'toile-40x30', 'Toile 40 × 30 cm', 8, 0),
    rate('CH', 'Suisse', 'toile-40x30', 'Toile 40 × 30 cm', 10.99, 11),
    rate('US', 'États-Unis', 'toile-100x80', 'Toile 100 × 80 cm', 33.45, 34, { pendingReason: 'hausse de 25,6 % (plus de 20 %)', pendingCost: 42 }),
  ],
  imports: [{ id: 3, createdAt: '2026-12-21T05:00:00Z', trigger: 'auto', status: 'applique', applied: 1, held: 1 }],
  maxAutoIncreasePercent: 20,
  maxDecreasePercent: 50,
  families: [{ family: 'toile', label: 'Toile' }, { family: 'toile-cadre', label: 'Toile encadrée' }],
  nonEuDefault: { ruleKind: 'marge-pourcent', ruleValue: 20, roundCents: 100 },
};

const allCountries = async () => fireEvent.change(await screen.findByLabelText('Pays'), { target: { value: '' } });

beforeEach(() => {
  api.getShippingAdmin.mockResolvedValue({ data: admin });
  api.getShippingHistory.mockResolvedValue({ data: [{ id: 1, at: '2026-12-23T08:00:00Z', actor: 'mins', source: 'admin', country: 'CH', tier: 'toile-40x30', field: 'prix client', oldValue: '11,00 €', newValue: '14,90 €' }] });
  api.updateShippingRate.mockResolvedValue({ data: {} });
  api.resolveShippingRate.mockResolvedValue({ data: {} });
  api.applyNonEuRule.mockResolvedValue({ data: { updated: 2 } });
});

test('la grille par pays, le coût Printumo pour info, les lignes à valider et l’historique', async () => {
  render(<ShippingAdminPage />);
  await allCountries();
  const ch = await screen.findByText('Suisse (CH)', { selector: 'td' });
  expect(within(ch.closest('tr')).getByText('11,00 €')).toBeInTheDocument();
  expect(within(screen.getByText('France (FR)', { selector: 'td' }).closest('tr')).getByText('Offerte', { selector: 'strong' })).toBeInTheDocument();
  expect(screen.getByText(/À valider : hausse de 25,6 %/)).toBeInTheDocument();
  expect(screen.getByText('1 ligne(s) à valider (voir le tableau).')).toBeInTheDocument();
  expect(screen.getByText('11,00 € → 14,90 €')).toBeInTheDocument();
});

test('prix saisi à la main envoyé en centimes ; montant négatif refusé sans appel', async () => {
  render(<ShippingAdminPage />);
  await allCountries();
  const row = (await screen.findByText('Suisse (CH)', { selector: 'td' })).closest('tr');
  const input = within(row).getByLabelText('Prix client CH toile-40x30');
  fireEvent.change(input, { target: { value: '-3' } });
  fireEvent.click(within(row).getByText('Enregistrer'));
  expect(await within(row).findByRole('alert')).toHaveTextContent('positif ou nul');
  expect(api.updateShippingRate).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: '14,90' } });
  fireEvent.click(within(row).getByText('Enregistrer'));
  await waitFor(() => expect(api.updateShippingRate).toHaveBeenCalledWith('CH', 'toile-40x30', expect.objectContaining({ priceCents: 1490 })));
});

test('« Charger les tarifs Printumo » montre l’aperçu ; rien n’est appliqué avant « Appliquer »', async () => {
  api.loadPrintumoRates.mockResolvedValue({ data: { success: true, runId: 9, unchanged: 30, lines: [
    { country: 'CH', countryName: 'Suisse', tier: 'toile-100x80', tierLabel: 'Toile 100 × 80 cm', kind: 'modifie', oldCost: 39.9, newCost: 41.9, oldPrice: 40, newPrice: 42, increasePercent: 5 },
    { country: 'MC', countryName: 'Monaco', tier: 'papier-29.7x21', tierLabel: 'Papier roulé 29.7 × 21 cm', kind: 'nouveau', oldCost: null, newCost: 9, oldPrice: null, newPrice: 0 },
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

test('un pays à la fois (France par défaut), filtre par famille', async () => {
  render(<ShippingAdminPage />);
  expect(await screen.findByText('France (FR)', { selector: 'td' })).toBeInTheDocument();
  expect(screen.queryByText('Suisse (CH)', { selector: 'td' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Pays'), { target: { value: 'US' } });
  expect(screen.getByText('États-Unis (US)', { selector: 'td' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Famille'), { target: { value: 'toile-cadre' } });
  expect(screen.queryByText('États-Unis (US)', { selector: 'td' })).toBeNull();
});

test('règle hors UE appliquée à toutes les lignes hors UE (défaut : coût + 20 %, arrondi 1 €)', async () => {
  render(<ShippingAdminPage />);
  const form = await screen.findByRole('form', { name: 'Règle hors UE' });
  expect(within(form).getByLabelText('Marge hors UE')).toHaveValue('20');
  fireEvent.change(within(form).getByLabelText('Marge hors UE'), { target: { value: '25' } });
  fireEvent.click(within(form).getByText('Appliquer à toutes les lignes hors UE'));
  await waitFor(() => expect(api.applyNonEuRule).toHaveBeenCalledWith({ ruleKind: 'marge-pourcent', ruleValue: 25, roundCents: 100 }));
  expect(await within(form).findByRole('status')).toHaveTextContent('2 ligne(s) hors UE modifiée(s).');
});

test('aperçu : la raison d’une ligne « à valider » est affichée (baisse > 50 %, coût 0 €)', async () => {
  api.loadPrintumoRates.mockResolvedValue({ data: { success: true, runId: 4, unchanged: 0, lines: [
    { country: 'US', countryName: 'États-Unis', tier: 'toile-150x120', tierLabel: 'Toile 150 × 120 cm', kind: 'modifie', oldCost: 295, newCost: 100, oldPrice: 354, newPrice: 120, increasePercent: -66.1, held: true, holdReason: 'baisse de 66.1 % (plus de 50 %)' },
  ] } });
  render(<ShippingAdminPage />);
  fireEvent.click(await screen.findByText('Charger les tarifs Printumo'));
  const preview = await screen.findByLabelText('Aperçu des changements');
  expect(within(preview).getByText('baisse de 66.1 % (plus de 50 %)')).toBeInTheDocument();
});
