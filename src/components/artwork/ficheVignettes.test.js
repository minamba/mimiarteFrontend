import { render } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { ModelRoom, ROOMS, WALLS } from '../exhibition/SituationView';
import { toArtwork } from '../../lib/content/exhibitions';
import { PDP_SIZES, mediaUrl, srcSetUrl } from '../../lib/images/media';

// Fiche de l'œuvre (signalement d'Adam du 20/12/2026) : vignettes à l'écran, JPEG pleine taille pour la loupe,
// la grande vue « détail », la page « Voir chez vous » zoomable (et son export) seulement.

jest.mock('../../lib/hooks/useArtworkOffer', () => () => ({ offer: null, loading: false, error: null }));

const G = '0123456789abcdef0123456789abcdef';
const THUMBS = [
  { width: 800, url: `/media/artworks/vignettes/${G}-800w-v1.webp` },
  { width: 400, url: `/media/artworks/vignettes/${G}-400w-v1.webp` },
  { width: 1200, url: `/media/artworks/vignettes/${G}-1200w-v1.webp` },
];
const raw = {
  id: 7, slug: 'confluence', title: 'Confluence', imagePath: `/media/artworks/${G}.jpg`, imageWidth: 1920, imageHeight: 2400,
  imageThumbnails: THUMBS,
};

test('PDP_SIZES : valeur exacte (largeur du cadre de la fiche)', () => {
  expect(PDP_SIZES).toBe('(max-width: 720px) 68vw, (max-width: 1120px) 34vw, (max-width: 1560px) 37vw, 580px');
});

test('srcSetUrl : plus petit candidat assez large, sinon le plus large ; null sans srcset', () => {
  const set = toArtwork(raw).srcSet;
  expect(srcSetUrl(set, 1)).toBe(mediaUrl(THUMBS[1].url));
  expect(srcSetUrl(set, 400)).toBe(mediaUrl(THUMBS[1].url));
  expect(srcSetUrl(set, 401)).toBe(mediaUrl(THUMBS[0].url));
  expect(srcSetUrl(set, 800)).toBe(mediaUrl(THUMBS[0].url));
  expect(srcSetUrl(set, 1200)).toBe(mediaUrl(THUMBS[2].url));
  expect(srcSetUrl(set, 1500)).toBe(mediaUrl(raw.imagePath));          // l'original (1920w) est le dernier candidat
  expect(srcSetUrl(set, 5000)).toBe(mediaUrl(raw.imagePath));
  expect(srcSetUrl(null, 800)).toBeNull();
  expect(srcSetUrl(undefined, 800)).toBeNull();
  expect(srcSetUrl('', 800)).toBeNull();
  expect(srcSetUrl('/a.webp', 800)).toBeNull();                          // pas de largeur : ignoré
});

test('ModelRoom sans zoom (vues de la fiche) : srcset + sizes de la fiche', () => {
  const art = toArtwork(raw);
  const { container } = render(<ModelRoom artwork={art} room={ROOMS[0]} wall={WALLS[0]} format={{ long: 60 }} sceneRef={{ current: null }} />);
  const img = container.querySelector('img.framed__img');
  expect(img).toHaveAttribute('src', mediaUrl(raw.imagePath));
  expect(img).toHaveAttribute('srcset', art.srcSet);
  expect(img).toHaveAttribute('sizes', PDP_SIZES);
});

test('ModelRoom zoomable (page « Voir chez vous », export) : image pleine taille seule', () => {
  const art = toArtwork(raw);
  const zoom = { zoomed: false, style: {}, handlers: {} };
  const { container } = render(<ModelRoom artwork={art} room={ROOMS[0]} wall={WALLS[0]} format={{ long: 60 }} sceneRef={{ current: null }} zoom={zoom} />);
  const img = container.querySelector('img.framed__img');
  expect(img).toHaveAttribute('src', mediaUrl(raw.imagePath));
  expect(img).not.toHaveAttribute('srcset');
  expect(img).not.toHaveAttribute('sizes');
});

test('CSS : la vue miniature « détail » et la macro mobile prennent la vignette (!important)', () => {
  const css = readFileSync(join(__dirname, 'pdpVignettes.css'), 'utf8');
  expect(css).toMatch(/\.pdp__thumb \.pdp__detail \{ background-image: var\(--detail-thumb\) !important; \}/);
  expect(css).toMatch(/@media \(max-width: 720px\) \{\s*\.pdp__macro \{ background-image: var\(--macro-small\) !important; \}/);
});
