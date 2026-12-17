import { fireEvent, render, screen } from '@testing-library/react';
import ZoomViewer from './ZoomViewer';

test('la loupe zoome, revient à la vue entière et se ferme avec Échap', () => {
  const onClose = jest.fn();
  render(<ZoomViewer src="/media/oeuvre.webp" alt="Lumière du soir" title="Lumière du soir" onClose={onClose} />);
  expect(screen.getByText('100 %')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Dézoomer' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Zoomer' }));
  expect(screen.getByText('150 %')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Vue entière' }));
  expect(screen.getByText('100 %')).toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).toHaveBeenCalled();
});

test('la loupe accepte une scène vivante (pièce + œuvre)', () => {
  render(<ZoomViewer alt="Mise en situation" title="Lumière du soir" ratio={1.6} onClose={() => {}}><div>scène</div></ZoomViewer>);
  expect(screen.getByRole('img', { name: 'Mise en situation' })).toHaveTextContent('scène');
});
