import { resolveBundledGallery } from '../bundledGalleries';
import { withRealisticRoom } from '../realisticRooms';
import { toEngineConfig } from '../../../lib/content/exhibitionConfig';
import { toArtwork } from '../../../lib/content/exhibitions';
import { placeArtworks } from './placeArtworks';
import { orderByTour } from './nav/tour';
import { withBundledPavilion } from './pavilion';

// Réponse publique (200) → modèle du moteur : configuration, accrochage et œuvres dans l'ordre de visite
// (navigation.guidedTour de la config : flèches, vignettes et numéros de la page suivent ce parcours ; N1).
// Les œuvres viennent UNIQUEMENT de la réponse (œuvres publiées du catalogue) : jamais d'œuvre de démonstration.
// null = pas de salle 3D possible (moins d'œuvres que le minimum) : la page garde l'ancienne salle.
export const buildEngineModel = (response, { bundledPavilion = false, realistic = false } = {}) => {
  if (!response || !Array.isArray(response.artworks)) return null;
  const bundled = resolveBundledGallery(response.exhibition, toEngineConfig(response));
  const config = realistic ? withRealisticRoom(response.exhibition?.code, bundled) : bundled;
  const published = orderByTour(response.artworks.filter((a) => a && a.isPublished !== false && a.imagePath), config);
  const layout = placeArtworks(published, config);
  if (layout.reason) return null;
  return {
    config: bundledPavilion ? withBundledPavilion(config, layout, { realistic }) : config,
    layout,
    artworks: layout.placements.map((p) => ({
      ...toArtwork(p.artwork, 'abstract', p.index),
      imageWidth: p.artwork.imageWidth ?? null,
      imageHeight: p.artwork.imageHeight ?? null,
    })),
  };
};
