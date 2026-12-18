import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import ExhibitionScene from './ExhibitionScene';
import { clearExhibitionScene, uploadExhibitionScene } from '../../../lib/api/exhibitionApi';

jest.mock('../../../lib/api/exhibitionApi', () => ({
  MAX_SCENE_BYTES: 10 * 1024 * 1024, uploadExhibitionScene: jest.fn(), clearExhibitionScene: jest.fn(),
}));

const EXPO = { id: 4, code: 'EXPO-T', sceneKind: 'Procedural', sceneUrl: null };
const glb = (size = 5424) => new File([new Uint8Array(size)], 'scene.glb', { type: '' });

test('envoi d’une scène : appel API, poids et empreinte affichés, avertissements listés, fiche mise à jour', async () => {
  uploadExhibitionScene.mockResolvedValue({ data: {
    url: '/media/expositions/EXPO-T/scene-8fdea15d3e60.glb', sha256: `8fdea15d3e60${'0'.repeat(52)}`, bytes: 5424,
    warnings: ['COL_* absent : collisions sur WALL_*.'], exhibition: { ...EXPO, sceneKind: 'Glb' },
  } });
  const changed = jest.fn();
  render(<ExhibitionScene exhibition={EXPO} onChanged={changed} />);
  const file = glb();
  fireEvent.change(screen.getByLabelText('Fichier GLB du décor'), { target: { files: [file] } });
  expect(await screen.findByRole('status')).toHaveTextContent('Scène GLB enregistrée (0.01 Mo, empreinte 8fdea15d3e60).');
  expect(uploadExhibitionScene).toHaveBeenCalledWith(4, file);
  expect(screen.getByText('COL_* absent : collisions sur WALL_*.')).toBeInTheDocument();
  expect(changed).toHaveBeenCalledWith(expect.objectContaining({ sceneKind: 'Glb' }));
});

test('scène refusée : message exact du serveur ; trop lourde : refusée sans appel', async () => {
  uploadExhibitionScene.mockRejectedValue({ response: { status: 400, data: { code: 'SCENE_INVALIDE', message: 'Extension requise non prise en charge : KHR_draco_mesh_compression.' } } });
  render(<ExhibitionScene exhibition={EXPO} />);
  fireEvent.change(screen.getByLabelText('Fichier GLB du décor'), { target: { files: [glb()] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('Extension requise non prise en charge : KHR_draco_mesh_compression.');
  uploadExhibitionScene.mockClear();
  fireEvent.change(screen.getByLabelText('Fichier GLB du décor'), { target: { files: [glb(10 * 1024 * 1024 + 1)] } });
  expect(await screen.findByRole('alert')).toHaveTextContent('Scène trop lourde : 10 Mo au plus.');
  expect(uploadExhibitionScene).not.toHaveBeenCalled();
});

test('retour au décor procédural : bouton visible seulement avec une scène GLB', async () => {
  clearExhibitionScene.mockResolvedValue({ data: { ...EXPO } });
  const { rerender } = render(<ExhibitionScene exhibition={EXPO} />);
  expect(screen.queryByText('Revenir au décor procédural')).toBeNull();
  rerender(<ExhibitionScene exhibition={{ ...EXPO, sceneKind: 'Glb', sceneUrl: '/media/expositions/EXPO-T/scene-a.glb' }} />);
  fireEvent.click(screen.getByText('Revenir au décor procédural'));
  await waitFor(() => expect(clearExhibitionScene).toHaveBeenCalledWith(4));
  expect(await screen.findByRole('status')).toHaveTextContent('Retour au décor procédural (fichier gardé).');
});
