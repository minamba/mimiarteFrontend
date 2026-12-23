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
    expect(box).toHaveTextContent('Imprimé à la commande, expédié sous 2 à 5 jours ouvrés');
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

// Délai lu dans la configuration de livraison (Minsu-PC), texte fixe en secours (correction Omar, 23/12/2026).
describe('délai du pays lu dans la configuration de livraison', () => {
  const { delayForCountry } = jest.requireActual('./deliveryDelay');
  const GRID = {
    countries: [
      { country: 'FR', minDays: 3, maxDays: 8, tiers: [] },
      { country: 'US', minDays: 4, maxDays: 10, tiers: [] },
      { country: 'XX', minDays: 9, maxDays: 2, tiers: [] },
    ],
    zones: [{ code: 'UE', countries: ['BE', 'DE'], minDays: 3, maxDays: 7 }],
  };

  test('grille par pays d’abord, puis la zone ; délai incohérent ou pays inconnu = null (texte de secours)', () => {
    expect(delayForCountry(GRID, 'fr')).toEqual({ min: 3, max: 8 });
    expect(delayForCountry(GRID, 'US')).toEqual({ min: 4, max: 10 });
    expect(delayForCountry(GRID, 'DE')).toEqual({ min: 3, max: 7 });
    expect(delayForCountry(GRID, 'XX')).toBeNull();
    expect(delayForCountry(GRID, 'JP')).toBeNull();
    expect(delayForCountry(null, 'FR')).toBeNull();
    expect(delayForCountry({ countries: [{ country: 'FR', minDays: '3', maxDays: 'huit' }] }, 'FR')).toBeNull();
    expect(delayForCountry({ countries: [{ country: 'FR', minDays: 0, maxDays: 5 }] }, 'FR')).toBeNull();
  });

  test('plusieurs lignes pour un pays : l’écart le plus large, jamais plus court', () => {
    const g = { countries: [{ country: 'FR', minDays: 3, maxDays: 7 }, { country: 'FR', minDays: 4, maxDays: 8 }] };
    expect(delayForCountry(g, 'FR')).toEqual({ min: 3, max: 8 });
    expect(delayForCountry({ countries: [{ country: 'FR', minDays: 3, maxDays: 7 }, { country: 'FR', minDays: 5, maxDays: 2 }] }, 'FR')).toBeNull();
  });

  test('configuration lue : le délai du pays remplace le texte fixe (France par défaut)', async () => {
    render(<DeliveryTimes now={new Date(2027, 1, 3)} loadGrid={() => Promise.resolve({ countries: [{ country: 'FR', minDays: 4, maxDays: 9 }] })} />);
    expect(await screen.findByText('Livraison en 4 à 9 jours ouvrés')).toBeInTheDocument();
    expect(screen.queryByText('Livraison en 3 à 8 jours ouvrés dans l’UE')).toBeNull();
    expect(screen.getByText('Imprimé à la commande, expédié sous 2 à 5 jours ouvrés')).toBeInTheDocument();
  });

  test('pays donné : son délai ; route en erreur ou vide : texte fixe 3 à 8 jours dans l’UE', async () => {
    const grid = () => Promise.resolve(GRID);
    const { unmount } = render(<DeliveryTimes now={new Date(2027, 1, 3)} country="US" loadGrid={grid} />);
    expect(await screen.findByText('Livraison en 4 à 10 jours ouvrés')).toBeInTheDocument();
    unmount();
    const failing = () => Promise.reject(new Error('404'));
    const r2 = render(<DeliveryTimes now={new Date(2027, 1, 3)} loadGrid={failing} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.getByText('Livraison en 3 à 8 jours ouvrés dans l’UE')).toBeInTheDocument();
    r2.unmount();
    render(<DeliveryTimes now={new Date(2027, 1, 3)} loadGrid={() => Promise.resolve(null)} />);
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.getByText('Livraison en 3 à 8 jours ouvrés dans l’UE')).toBeInTheDocument();
  });

  test('« Livraison et retours » de la fiche utilise les mêmes lignes (plus de liste fixe)', () => {
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'artwork', 'ArtworkPage.js'), 'utf8');
    expect(src).toMatch(/const deliveryLines = useDeliveryLines\(\);/);
    expect(src).toMatch(/<p>\{deliveryLines\.join\(' · '\)\}\.<\/p>/);
    expect(src).not.toMatch(/DELIVERY_LINES/);
  });
});
