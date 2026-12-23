import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ShippingInfoPage, { sortCountries } from './ShippingInfoPage';
import * as orderApi from '../../lib/api/orderApi';

jest.mock('../../lib/api/orderApi');

const countries = [
  { country: 'US', free: false, minDays: 4, maxDays: 10, dutiesNotice: true, canvas: true, tiers: [
    { tier: 'toile-s', label: 'Toile S (≤ 50 cm)', price: 16, additional: 6 }, { tier: 'papier', label: 'Papier roulé', price: 14, additional: 0 }] },
  { country: 'MC', free: true, minDays: 3, maxDays: 7, dutiesNotice: false, canvas: false, tiers: [{ tier: 'papier', label: 'Papier roulé', price: 0, additional: 0 }] },
  { country: 'FR', free: true, minDays: 3, maxDays: 7, dutiesNotice: false, canvas: true, tiers: [{ tier: 'papier', label: 'Papier roulé', price: 0, additional: 0 }] },
  { country: 'DE', free: true, minDays: 3, maxDays: 7, dutiesNotice: false, canvas: true, tiers: [{ tier: 'papier', label: 'Papier roulé', price: 0, additional: 0 }] },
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
  expect(within(us).getByText(/Toile S \(≤ 50 cm\)/).textContent).toMatch(/16/);
  expect(within(us).getByText(/Droits de douane/)).toBeInTheDocument();
  const mc = rows.find((r) => r.getAttribute('data-country') === 'MC');
  expect(within(mc).getByText(/Toiles non livrées/)).toBeInTheDocument();
});
