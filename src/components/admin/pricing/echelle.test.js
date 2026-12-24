import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AdminAccessProvider } from '../AdminAccess';
import PricingAdminPage from '../PricingAdminPage';
import * as api from '../../../lib/api/pricingApi';
import { grouper, pourcent, verifier } from './echelle';

jest.mock('../../../lib/api/pricingApi');

// Famille carrée de l'échelle validée (toile nue et cadre flottant).
const NUE = [['20x20', 20.3, 79], ['30x30', 30.5, 119], ['50x50', 50.8, 209], ['70x70', 71.1, 329], ['80x80', 81.3, 339]];
const CADRE = [['20x20', 20.3, 129], ['30x30', 30.5, 169], ['50x50', 50.8, 309], ['70x70', 71.1, 399], ['80x80', 81.3, 419]];
const lignes = (finish, finishLabel, list, from) => list.map(([size, side, price], i) => ({
  id: from + i, ratio: '1:1', finish, finishLabel, size, widthCm: side, heightCm: side, price, paidCost: 40, floor: null, minRate: 0.5, margin: 0.55,
}));
const rows = [...lignes('toile-nue', 'Toile sans cadre', NUE, 1), ...lignes('toile-cadre', 'Toile cadre flottant', CADRE, 101)];
const ligne = (finish, size) => rows.find((r) => r.finish === finish && r.size === size);

describe('fonctions pures', () => {
  test('groupées par proportion et finition, par surface croissante', () => {
    expect(grouper([...rows].reverse())['1:1']['toile-nue'].map((r) => r.price)).toEqual([79, 119, 209, 329, 339]);
  });
  test('prix valide : aucun avertissement', () => expect(verifier(ligne('toile-nue', '50x50'), 219, rows)).toEqual([]));
  test('fin en 9, ordre des tailles, cadre, plancher', () => {
    const r = ligne('toile-nue', '50x50');
    expect(verifier(r, 210, rows).join(' ')).toMatch(/finit pas par 9/);
    expect(verifier(r, 119, rows).join(' ')).toMatch(/Pas plus cher que 30x30/);
    expect(verifier(r, 339, rows).join(' ')).toMatch(/Pas moins cher que 70x70/);
    expect(verifier(ligne('toile-cadre', '80x80'), 329, rows).join(' ')).toMatch(/toile sans cadre/);
    expect(verifier({ ...r, floor: 229, minRate: 0.35 }, 219, rows).join(' ')).toMatch(/35 %.*229/);
  });
  test('pourcentage', () => { expect(pourcent(0.61)).toBe('61,0 %'); expect(pourcent(null)).toBe('–'); });
});

describe('onglet Échelle', () => {
  const admin = {
    provider: 'printumo', canImport: true, settings: { coefficient: 2.5 }, imports: [], costs: [],
    schedule: { day: 'Monday', hour: 4, nextRunUtc: null },
  };
  beforeEach(() => {
    api.getPricingAdmin.mockResolvedValue({ data: admin });
    api.getPriceLadder.mockResolvedValue({ data: { minMarginRate: 0.5, largeCanvasMinMarginRate: 0.35, largeCanvasMinAreaCm2: 4600, rows } });
    api.getPriceLadderHistory.mockResolvedValue({ data: [] });
  });
  const page = (isSuperAdmin) => render(
    <AdminAccessProvider initial={{ isSuperAdmin, permissions: ['tarifs'] }}><PricingAdminPage /></AdminAccessProvider>);
  const ouvrir = async () => {
    page(true);
    fireEvent.click(await screen.findByRole('tab', { name: 'Échelle' }));
    return screen.findByRole('spinbutton', { name: 'Nouveau prix Toile sans cadre 50x50' });
  };

  test('absent pour un admin qui n’est pas super-admin', async () => {
    page(false);
    expect(await screen.findByText('Chaque lundi à 4 h')).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Échelle' })).not.toBeInTheDocument();
    expect(api.getPriceLadder).not.toHaveBeenCalled();
  });

  test('prix invalide : bouton bloqué ; prix valide : enregistré puis grille relue', async () => {
    api.updateLadderPrice.mockResolvedValue({ data: { ok: true } });
    const input = await ouvrir();
    const bouton = within(screen.getByRole('row', { name: /^50,8 × 50,8 cm 209 €/ })).getByRole('button', { name: 'Enregistrer' });
    fireEvent.change(input, { target: { value: '210' } });
    expect(bouton).toBeDisabled();
    fireEvent.change(input, { target: { value: '219' } });
    fireEvent.click(bouton);
    await waitFor(() => expect(api.updateLadderPrice).toHaveBeenCalledWith(3, 219));
    expect(await screen.findByText(/219 € enregistré/)).toBeInTheDocument();
    expect(api.getPriceLadder).toHaveBeenCalledTimes(2);
  });

  test('refus du serveur (422) : ses messages sont affichés', async () => {
    api.importPriceLadder.mockRejectedValue({ response: { status: 422, data: { errors: [{ code: 'cadre', message: 'Refus du serveur.' }] } } });
    await ouvrir();
    fireEvent.change(screen.getByRole('textbox', { name: 'Grille au format CSV' }), { target: { value: 'ratio' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aperçu' }));
    expect(await screen.findByText('Refus du serveur.')).toBeInTheDocument();
    expect(api.importPriceLadder).toHaveBeenCalledWith('ratio', true);
  });
});
