import { render, screen } from '@testing-library/react';
import DeliveryTimes, { isPeakSeason } from './DeliveryTimes';

// Délais affichés sous le bouton d'achat et dans le panier (audit conversion du 23/12/2026).
describe('délais de fabrication et de livraison', () => {
  test('période des fêtes : du 15 novembre au 24 décembre inclus, bornes comprises', () => {
    expect(isPeakSeason(new Date(2026, 10, 14))).toBe(false);
    expect(isPeakSeason(new Date(2026, 10, 15))).toBe(true);
    expect(isPeakSeason(new Date(2026, 11, 1))).toBe(true);
    expect(isPeakSeason(new Date(2026, 11, 24, 23, 59))).toBe(true);
    expect(isPeakSeason(new Date(2026, 11, 25))).toBe(false);
    expect(isPeakSeason(new Date(2027, 0, 10))).toBe(false);
    expect(isPeakSeason(new Date(2027, 5, 15))).toBe(false);
  });

  test('hors période : fabrication et livraison, sans mention des fêtes', () => {
    render(<DeliveryTimes now={new Date(2027, 1, 3)} />);
    const box = screen.getByRole('group', { name: 'Délais de fabrication et de livraison' });
    expect(box).toHaveTextContent('Imprimé à la commande, expédié sous 1 à 3 jours ouvrés');
    expect(box).toHaveTextContent('Livraison en 3 à 8 jours ouvrés dans l’UE');
    expect(box).not.toHaveTextContent(/fêtes/);
  });

  test('pendant les fêtes : la fabrication jusqu’à 5 jours est annoncée', () => {
    render(<DeliveryTimes now={new Date(2026, 11, 23)} />);
    expect(screen.getByText('Période des fêtes : fabrication jusqu’à 5 jours ouvrés')).toBeInTheDocument();
  });

  test('aucune date promise : ni « demain », ni « 24 h », ni « 48 h », ni jour précis', () => {
    const { container } = render(<DeliveryTimes now={new Date(2026, 11, 23)} />);
    expect(container.textContent).not.toMatch(/demain|24 ?h|48 ?h|avant Noël|le \d{1,2} (décembre|janvier)/i);
  });
});
