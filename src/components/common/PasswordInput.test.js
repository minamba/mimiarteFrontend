import { fireEvent, render, screen } from '@testing-library/react';
import PasswordInput from './PasswordInput';

test('l’œil affiche puis masque le mot de passe', () => {
  render(<label>Mot de passe <PasswordInput defaultValue="secret" /></label>);
  const input = screen.getByLabelText('Mot de passe', { selector: 'input' });
  expect(input).toHaveAttribute('type', 'password');
  fireEvent.click(screen.getByRole('button', { name: 'Afficher le mot de passe' }));
  expect(input).toHaveAttribute('type', 'text');
  fireEvent.click(screen.getByRole('button', { name: 'Masquer le mot de passe' }));
  expect(input).toHaveAttribute('type', 'password');
});
