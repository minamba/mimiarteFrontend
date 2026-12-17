import { STEPS, messageFor, stepOf, stepStates, trackingView } from './orderTracking';

// Correspondance validée par le propriétaire : statut de commande → étape de la frise (1 à 5).
test('chaque statut tombe sur la bonne étape de la frise', () => {
  expect(STEPS.map((s) => s.label)).toEqual([
    'Commande confirmée', 'Préparation de votre œuvre', 'Impression et encadrement', 'Expédition', 'Livraison',
  ]);
  expect(stepOf('confirmee')).toBe(1);
  expect(stepOf('preparation')).toBe(2);
  expect(stepOf('impression')).toBe(3);
  expect(stepOf('expediee')).toBe(4);
  expect(stepOf('livree')).toBe(5);
  ['en_attente_paiement', 'annulee', 'incident', 'remboursee'].forEach((s) => expect(stepOf(s)).toBeNull());
});

test('étapes passées cochées, étape actuelle, étapes futures grisées', () => {
  const states = stepStates('impression').map((s) => s.state);
  expect(states).toEqual(['done', 'done', 'current', 'todo', 'todo']);
  expect(stepStates('livree').map((s) => s.state)).toEqual(['done', 'done', 'done', 'done', 'done']);
  expect(stepStates('confirmee').map((s) => s.state)).toEqual(['current', 'todo', 'todo', 'todo', 'todo']);
});

test('hors frise (incident) : les étapes atteintes restent cochées, aucune n’est « actuelle », message rassurant', () => {
  const states = stepStates('incident', 2).map((s) => s.state);
  expect(states).toEqual(['done', 'done', 'todo', 'todo', 'todo']);
  const view = trackingView({ status: 'incident', tracking: { reachedStep: 2 } });
  expect(view.offTrack).toBe(true);
  expect(view.message.title).toBe('Votre œuvre demande un soin particulier.');
  expect(view.message.text).not.toMatch(/PRINTING|erreur/i);
});

test('textes de l’encart « Votre œuvre » de la maquette', () => {
  expect(messageFor('impression')).toEqual({ title: 'Votre œuvre prend vie.', text: 'Votre tableau est en cours d’impression et d’encadrement.' });
  // Le message envoyé par le serveur est prioritaire.
  expect(trackingView({ status: 'preparation', tracking: { message: { title: 'A', text: 'B' } } }).message.title).toBe('A');
});
