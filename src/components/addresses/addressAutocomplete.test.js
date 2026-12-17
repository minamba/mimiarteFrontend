import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AddressForm from './AddressForm';
import { EMPTY_ADDRESS } from './addressRules';
import { suggestAddresses } from '../../lib/api/accountApi';

jest.mock('../../lib/api/accountApi', () => ({ suggestAddresses: jest.fn() }));

const Form = () => {
  const [value, setValue] = useState({ ...EMPTY_ADDRESS, country: 'FR' });
  return <AddressForm value={value} onChange={setValue} withName={false} withCompany={false} withPhone={false} />;
};

test('adresse : suggestions du pays choisi, le choix remplit code postal et ville', async () => {
  suggestAddresses.mockResolvedValue({ data: { provider: 'ign', items: [
    { label: '8 Boulevard du Port 80000 Amiens', line1: '8 Boulevard du Port', postalCode: '80000', city: 'Amiens', country: 'FR' },
  ] } });
  render(<Form />);
  // Le pays d'abord : le menu des pays précède le champ adresse dans la page.
  const country = screen.getByRole('combobox', { name: 'Pays' });
  const address = screen.getByRole('combobox', { name: 'Adresse' });
  expect(country.compareDocumentPosition(address) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

  fireEvent.change(screen.getByRole('combobox', { name: 'Adresse' }), { target: { value: '8 bd du port' } });
  const option = await screen.findByRole('option', { name: '8 Boulevard du Port 80000 Amiens' }, { timeout: 2000 });
  expect(suggestAddresses).toHaveBeenCalledWith('8 bd du port', 'FR', 'fr');
  fireEvent.mouseDown(option);

  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Adresse' })).toHaveValue('8 Boulevard du Port'));
  expect(screen.getByLabelText('Code postal')).toHaveValue('80000');
  expect(screen.getByLabelText('Ville')).toHaveValue('Amiens');
  expect(screen.queryByRole('listbox', { name: 'Adresses suggérées' })).not.toBeInTheDocument();
});

test('adresse : rien demandé avant 3 caractères', async () => {
  suggestAddresses.mockClear();
  render(<Form />);
  fireEvent.change(screen.getByRole('combobox', { name: 'Adresse' }), { target: { value: '8 ' } });
  await new Promise((r) => setTimeout(r, 400));
  expect(suggestAddresses).not.toHaveBeenCalled();
});
