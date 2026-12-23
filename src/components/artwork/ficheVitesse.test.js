import { render } from '@testing-library/react';
import { readFileSync } from 'fs';
import { join } from 'path';
import ArtImage from '../ArtImage';
import { ModelRoom, ROOMS, WALLS } from '../exhibition/SituationView';
import { toArtwork } from '../../lib/content/exhibitions';

// Vitesse mobile de la fiche (audit conversion du 23/12/2026 : LCP 3,7 s, CLS 0,91, 4,2 Mo).

const art = toArtwork({ id: 7, slug: 'crue', title: 'Crue', imagePath: '/media/artworks/a.jpg', imageWidth: 1600, imageHeight: 2000 });
const roomImgs = (container) => [...container.querySelectorAll('img.situ__room')];

test('pièce : seule la photo du mur choisi est dans la page au départ (plus 5 photos superposées)', () => {
  const { container, rerender } = render(<ModelRoom artwork={art} room={ROOMS[0]} wall={WALLS[0]} format={{ long: 60 }} sceneRef={{ current: null }} />);
  expect(roomImgs(container)).toHaveLength(1);
  expect(roomImgs(container)[0]).toHaveAttribute('src', ROOMS[0].photos[WALLS[0].id]);
  expect(roomImgs(container)[0]).toHaveClass('is-active');
  // Autre couleur : la nouvelle s'ajoute (active), l'ancienne reste pour le fondu.
  rerender(<ModelRoom artwork={art} room={ROOMS[0]} wall={WALLS[2]} format={{ long: 60 }} sceneRef={{ current: null }} />);
  const imgs = roomImgs(container);
  expect(imgs.map((i) => i.getAttribute('src'))).toEqual([ROOMS[0].photos[WALLS[0].id], ROOMS[0].photos[WALLS[2].id]]);
  expect(imgs.filter((i) => i.classList.contains('is-active')).map((i) => i.getAttribute('src'))).toEqual([ROOMS[0].photos[WALLS[2].id]]);
  // Retour à la première : rien de plus.
  rerender(<ModelRoom artwork={art} room={ROOMS[0]} wall={WALLS[0]} format={{ long: 60 }} sceneRef={{ current: null }} />);
  expect(roomImgs(container)).toHaveLength(2);
});

test('image principale : priorité haute et chargement immédiat ; les autres restent différées', () => {
  const { container, rerender } = render(<ArtImage image="/a.jpg" alt="x" priority />);
  const img = container.querySelector('img');
  expect(img).toHaveAttribute('fetchpriority', 'high');
  expect(img).toHaveAttribute('loading', 'eager');
  rerender(<ArtImage image="/a.jpg" alt="x" />);
  expect(container.querySelector('img')).toHaveAttribute('loading', 'lazy');
  expect(container.querySelector('img')).not.toHaveAttribute('fetchpriority');
  rerender(<ArtImage image="/a.jpg" alt="x" eager />);
  expect(container.querySelector('img')).toHaveAttribute('loading', 'eager');
  expect(container.querySelector('img')).not.toHaveAttribute('fetchpriority');
});

test('CSS : la fiche en chargement réserve la hauteur de l’écran (pied de page hors écran, pas de saut)', () => {
  const css = readFileSync(join(__dirname, 'pdpVignettes.css'), 'utf8');
  expect(css).toMatch(/\.pdp--loading \{ min-height: 100vh; \}/);
});

test('routes : l’administration et l’exposition 3D sont chargées à part (import dynamique), la fiche non', () => {
  const src = readFileSync(join(__dirname, '..', '..', 'views', 'components', 'index.js'), 'utf8');
  expect(src).not.toMatch(/^import \w+ from '\.\.\/\.\.\/components\/admin\/(?!RequireAdmin')/m);
  expect(src).toMatch(/const AdminLayout = lazy\(\(\) => import\('\.\.\/\.\.\/components\/admin\/AdminLayout'\)\);/);
  expect(src).toMatch(/const ExhibitionPage = lazy\(/);
  expect(src).toMatch(/^import ArtworkPage from '\.\.\/\.\.\/components\/artwork\/ArtworkPage';$/m);
  expect(src).toMatch(/<Suspense fallback=/);
});
