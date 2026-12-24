import { act, render, screen } from '@testing-library/react';
import { signalerDevis, useDevisIndisponible } from './devisIndisponible';

const Temoin = () => <p>{useDevisIndisponible() ? 'refusé' : 'libre'}</p>;

test('un devis réussi n’efface pas le refus d’un autre ; tout revient à la normale quand le dernier refus tombe', () => {
  const [panier, livraison] = [{}, {}];
  render(<Temoin />);
  expect(screen.getByText('libre')).toBeInTheDocument();
  act(() => { signalerDevis(panier, true); signalerDevis(livraison, true); });
  expect(screen.getByText('refusé')).toBeInTheDocument();
  act(() => signalerDevis(livraison, false));
  expect(screen.getByText('refusé')).toBeInTheDocument();
  act(() => signalerDevis(panier, false));
  expect(screen.getByText('libre')).toBeInTheDocument();
});
