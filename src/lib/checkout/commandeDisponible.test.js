import React from 'react';
import { render, screen } from '@testing-library/react';
import { commandeIndisponible, prixIndisponibles, MESSAGE_COMMANDE_INDISPONIBLE } from './commandeDisponible';
import CommandeIndisponible from '../../components/checkout/CommandeIndisponible';

test('offre : seul orderAvailable === false rend la commande indisponible', () => {
  expect(commandeIndisponible({ orderAvailable: false })).toBe(true);
  expect(commandeIndisponible({ orderAvailable: true })).toBe(false);
  expect(commandeIndisponible({})).toBe(false);          // ancienne API : rien ne change
  expect(commandeIndisponible(null)).toBe(false);
});

test('devis : seul le 503 PRIX_INDISPONIBLES est reconnu', () => {
  expect(prixIndisponibles({ response: { status: 503, data: { code: 'PRIX_INDISPONIBLES' } } })).toBe(true);
  expect(prixIndisponibles({ response: { status: 503, data: {} } })).toBe(false);
  expect(prixIndisponibles({ response: { status: 500, data: { code: 'PRIX_INDISPONIBLES' } } })).toBe(false);
  expect(prixIndisponibles(new Error('réseau'))).toBe(false);
});

test('bandeau : message affiché seulement si visible', () => {
  const { rerender } = render(<CommandeIndisponible visible={false} />);
  expect(screen.queryByText(MESSAGE_COMMANDE_INDISPONIBLE)).toBeNull();
  rerender(<CommandeIndisponible visible />);
  expect(screen.getByRole('status')).toHaveTextContent(MESSAGE_COMMANDE_INDISPONIBLE);
});
