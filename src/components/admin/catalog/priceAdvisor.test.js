import { act, fireEvent, render, screen } from '@testing-library/react';
import PriceAdvisor from './PriceAdvisor';
import * as api from '../../../lib/api/pricingApi';

jest.mock('../../../lib/api/pricingApi');
jest.useFakeTimers();

const advice = {
  available: true,
  reference: { support: 'Tirage d’art encadré', size: '30,5 × 20,3 cm', frame: 'Noir', production: 22.4, shipping: 8.99, cost: 31.39 },
  suggestions: [
    { label: 'Accessible', multiplier: 3, details: { price: 109, cost: 31.39, margin: 57.2, rate: 63 } },
    { label: 'Conseillé', multiplier: 4, details: { price: 149, cost: 31.39, margin: 90.29, rate: 72.7 } },
    { label: 'Premium', multiplier: 5, details: { price: 189, cost: 31.39, margin: 123.3, rate: 78.3 } },
  ],
  current: {
    reference: { price: 150, cost: 31.39, margin: 91.12, rate: 72.9 },
    minRate: 60.2, maxRate: 82.4, maxMargin: 272.59,
    rows: [{ support: 'Toile', size: '90 × 60 cm', bare: { price: 389, cost: 87.54, margin: 230, rate: 71 }, framed: { price: 509, cost: 151.58, margin: 264.7, rate: 62.4 } }],
  },
  assumptions: { vatRate: 0.2, feePercent: 1.5, feeFixed: 0.25 },
};

test('le panneau propose des prix TTC avec leur marge HT, et un clic remplit le prix', async () => {
  api.getPriceAdvice.mockResolvedValue({ data: advice });
  const onPick = jest.fn();
  render(<PriceAdvisor ratio={1.5} price="150" onPick={onPick} />);
  await act(async () => { jest.advanceTimersByTime(400); });

  expect(api.getPriceAdvice).toHaveBeenCalledWith(1.5, 150, null);
  expect(screen.getByText(/Prix conseillé \(TTC\)/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Conseillé\s*149\s€ TTC/ }));
  expect(onPick).toHaveBeenCalledWith('149');
  expect(screen.getByText(/Sur l’ensemble des options : de 60 % à 82 %/)).toBeInTheDocument();
});

test('sans image, le panneau invite à l’ajouter', () => {
  render(<PriceAdvisor ratio={null} price="" onPick={() => {}} />);
  expect(screen.getByText('Ajoutez l’image de l’œuvre pour obtenir un prix conseillé.')).toBeInTheDocument();
});

test('en micro-entreprise (franchise de TVA), le panneau parle de prix de vente et de ce qui reste après cotisations', async () => {
  api.getPriceAdvice.mockResolvedValue({ data: {
    ...advice,
    reference: { ...advice.reference, cost: 21.57, costPaid: 25.88 },
    suggestions: [{ label: 'Accessible', multiplier: 3, details: { price: 79, cost: 25.88, margin: 41.96, rate: 53.1 } }],
    current: null,
    assumptions: { vatRate: 0.2, vatFranchise: true, socialRate: 0.123, feePercent: 1.5, feeFixed: 0.25 },
  } });
  render(<PriceAdvisor ratio={1.25} price="" onPick={() => {}} />);
  await act(async () => { jest.advanceTimersByTime(400); });
  expect(screen.getByText('Prix de vente conseillé')).toBeInTheDocument();
  expect(screen.getByText(/25,88\s€ TTC/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Accessible\s*79\s€\s*il vous reste 41,96\s€ \(53\s%\)/ })).toBeInTheDocument();
  expect(screen.getByText(/cotisations sociales \(12,3 % du chiffre d’affaires\)/)).toBeInTheDocument();
});
