import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import ArtworkZoom from './ArtworkZoom';
import { getArtworkPrintFileLink } from '../../../lib/api/artworkApi';

jest.mock('../../../lib/api/artworkApi', () => ({ getArtworkPrintFileLink: jest.fn() }));

test('sans fichier HD : la loupe montre l’image du site, sans choix de fichier', () => {
  render(<ArtworkZoom src="/media/site.webp" title="Montagnes de brume" artwork={{ id: 7, hasPrintFile: false }} onClose={() => {}} />);
  expect(screen.getByRole('dialog', { name: /Montagnes de brume/ })).toBeInTheDocument();
  expect(screen.getByAltText('Montagnes de brume')).toHaveAttribute('src', '/media/site.webp');
  expect(screen.queryByRole('button', { name: /Fichier d’impression HD/ })).not.toBeInTheDocument();
});

test('avec fichier HD : le bouton charge le fichier d’impression par un lien temporaire', async () => {
  getArtworkPrintFileLink.mockResolvedValue({ data: { url: 'http://api/print-files/jeton' } });
  render(<ArtworkZoom src="/media/site.webp" title="Montagnes de brume" artwork={{ id: 7, hasPrintFile: true }} onClose={() => {}} />);
  fireEvent.click(screen.getByRole('button', { name: /Fichier d’impression HD/ }));
  await waitFor(() => expect(screen.getByAltText('Montagnes de brume')).toHaveAttribute('src', 'http://api/print-files/jeton'));
  expect(getArtworkPrintFileLink).toHaveBeenCalledWith(7);
  fireEvent.click(screen.getByRole('button', { name: 'Image du site' }));
  expect(screen.getByAltText('Montagnes de brume')).toHaveAttribute('src', '/media/site.webp');
});
