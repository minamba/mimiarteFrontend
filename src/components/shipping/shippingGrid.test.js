import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ShippingInfoPage, { sortCountries } from './ShippingInfoPage';
import * as orderApi from '../../lib/api/orderApi';

jest.mock('../../lib/api/orderApi');

const countries = [
  { country: 'US', free: false, minDays: 4, maxDays: 10, dutiesNotice: true, canvas: true, tiers: [
    { tier: 'toile', label: 'Toile', price: 20, priceMax: 354, additional: 7, additionalMax: 118, sizes: [
      { tier: 'toile-40x30', label: 'Toile 40 × 30 cm', price: 20, additional: 7 }, { tier: 'toile-100x80', label: 'Toile 100 × 80 cm', price: 41, additional: 14 },
      { tier: 'toile-150x120', label: 'Toile 150 × 120 cm', price: 354, additional: 118 }] },
    { tier: 'papier', label: 'Papier roulé', price: 16, priceMax: 16, additional: 0, additionalMax: 0, sizes: [{ tier: 'papier-29.7x21', label: 'Papier roulé 29.7 × 21 cm', price: 16, additional: 0 }] }] },
  { country: 'MC', free: true, minDays: 3, maxDays: 8, dutiesNotice: false, canvas: false, tiers: [{ tier: 'papier', label: 'Papier roulé', price: 0, additional: 0 }] },
  { country: 'FR', free: true, minDays: 3, maxDays: 8, dutiesNotice: false, canvas: true, tiers: [{ tier: 'papier', label: 'Papier roulé', price: 0, additional: 0 }] },
  { country: 'DE', free: true, minDays: 3, maxDays: 8, dutiesNotice: false, canvas: true, tiers: [{ tier: 'papier', label: 'Papier roulé', price: 0, additional: 0 }] },
];

test('France en tête puis les pays par nom', () => {
  expect(sortCountries(countries, (x) => x).map((c) => c.country)[0]).toBe('FR');
});

test('grille rangée par pays : offerte dans l’UE, prix client par format hors UE, douane, Monaco sans toile', async () => {
  orderApi.getShippingZones.mockResolvedValue({ data: { countries } });
  render(<MemoryRouter><ShippingInfoPage /></MemoryRouter>);
  const rows = await screen.findAllByRole('row');
  expect(rows[1]).toHaveAttribute('data-country', 'FR');
  expect(within(rows[1]).getByText('Offerte')).toBeInTheDocument();
  expect(screen.getByText(/Livraison offerte dans l’Union européenne/)).toBeInTheDocument();
  const us = rows.find((r) => r.getAttribute('data-country') === 'US');
  // un tarif par taille : la famille « de … à … » et le détail par format (correction Omar du 23/12/2026)
  const toile = within(us).getByText(/^Toile :/);
  expect(toile.textContent).toMatch(/20.*354/);
  expect(within(us).getByText(/100 × 80 cm/).textContent).toMatch(/41/);
  expect(within(us).getByText(/Papier roulé/).textContent).toMatch(/16/);
  expect(within(us).queryByText(/29.7 × 21 cm/)).toBeNull();   // une seule taille : pas de détail
  expect(within(us).getByText(/Droits de douane/)).toBeInTheDocument();
  const mc = rows.find((r) => r.getAttribute('data-country') === 'MC');
  expect(within(mc).getByText(/Toiles non livrées/)).toBeInTheDocument();
});
