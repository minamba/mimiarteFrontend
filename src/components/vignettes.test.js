import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createStore } from 'redux';
import ArtworkPage from './artwork/ArtworkPage';
import ArtworkGrid from './showcase/ArtworkGrid';
import CollectionPage from './CollectionPage';
import ArtImage from './ArtImage';
import { toArtwork } from '../lib/content/exhibitions';
import { cardSizes, mediaUrl, thumbnailSrcSet } from '../lib/images/media';

// Vignettes des images d'œuvres (signalement d'Adam du 18/12/2026) : srcset sur les cartes et grilles,
// page de l'œuvre et zoom inchangés (même fichier pleine taille), repli sur imagePath sans vignette.

jest.mock('../lib/api/siteModeApi', () => ({ getSiteMode: () => new Promise(() => {}) }));
jest.mock('../lib/hooks/useArtworkOffer', () => { const value = {
  offer: {
    supports: [{ code: 'toile', label: 'Toile', sizes: [{ code: '40x30', widthCm: 40, heightCm: 30, matAllowed: false }],
      frames: [{ code: 'aucun', label: 'Sans cadre' }], mats: [] }],
    prices: [{ support: 'toile', size: '40x30', frame: 'aucun', mat: null, price: 109 }],
    reference: { support: 'toile', size: '40x30', frame: 'aucun', mat: null, price: 109 },
  },
  loading: false,
  error: null,
}; return () => value; });
jest.mock('./exhibition/SituationView', () => ({
  ModelRoom: () => null, ROOMS: [{ id: 'salon' }], WALLS: [{}], dimensionsFor: () => ({ w: 40, h: 30 }), matCm: () => 0,
}));
jest.mock('./reviews/ArtworkReviews', () => ({
  __esModule: true, default: () => null, RatingSummaryLink: () => null, useArtworkReviews: () => null,
}));
jest.mock('./ZoomViewer', () => () => null);

const G = '0123456789abcdef0123456789abcdef';
const THUMBS = [
  { width: 1200, url: `/media/artworks/vignettes/${G}-1200w-v1.webp` },   // ordre quelconque : trié à l'affichage
  { width: 400, url: `/media/artworks/vignettes/${G}-400w-v1.webp` },
  { width: 800, url: `/media/artworks/vignettes/${G}-800w-v1.webp` },
];
const confluence = {
  id: 7, slug: 'confluence', title: 'Confluence', collectionId: 1, collectionSlug: 'confluences', imagePath: `/media/artworks/${G}.webp`,
  imageWidth: 2000, imageHeight: 1500, isPublished: true, price: 139, fromPrice: 109, imageThumbnails: THUMBS,
};
const ancienne = { ...confluence, id: 8, slug: 'ancienne', title: 'Ancienne', imagePath: '/media/artworks/ancienne.webp', imageThumbnails: [] };

const makeStore = (items) => createStore((state = {
  auth: { accessToken: null, user: null },
  artwork: { items, loaded: true, loading: false },
  collection: { items: [{ id: 1, slug: 'confluences', name: 'Confluences', fromPrice: 69 }], loaded: true, loading: false },
  cart: { items: [] },
  account: { loaded: true, loading: false, data: null },
  favorites: { ids: [] },
}) => state);

const renderAt = (path, route, element, items = [confluence, ancienne]) => render(
  <Provider store={makeStore(items)}>
    <MemoryRouter initialEntries={[path]}><Routes><Route path={route} element={element} /></Routes></MemoryRouter>
  </Provider>,
);

// ------------------------------------------------------------------ règles

test('srcset : vignettes triées, puis l’original s’il est plus large ; aucune vignette → null (repli imagePath)', () => {
  expect(thumbnailSrcSet(THUMBS, confluence.imagePath, 2000)).toBe([
    `${mediaUrl(THUMBS[1].url)} 400w`, `${mediaUrl(THUMBS[2].url)} 800w`, `${mediaUrl(THUMBS[0].url)} 1200w`,
    `${mediaUrl(confluence.imagePath)} 2000w`,
  ].join(', '));
  expect(thumbnailSrcSet(THUMBS.slice(1), confluence.imagePath, null)).not.toMatch(/ 2000w/);   // largeur inconnue : pas d'original
  expect(thumbnailSrcSet([], '/media/a.webp', 2000)).toBeNull();
  expect(thumbnailSrcSet(undefined, '/media/a.webp', 2000)).toBeNull();
});

test('sizes : proportionnel au rapport de la carte, borné', () => {
  expect(cardSizes(1)).toBe('(max-width: 700px) 50vw, (max-width: 1200px) 34vw, 400px');
  expect(cardSizes(2)).toBe('(max-width: 700px) 100vw, (max-width: 1200px) 68vw, 800px');
  expect(cardSizes(10)).toBe('(max-width: 700px) 100vw, (max-width: 1200px) 85vw, 1000px');
  expect(cardSizes(undefined)).toBe(cardSizes(1));
});

test('toArtwork : image pleine taille inchangée, srcSet en plus', () => {
  const art = toArtwork(confluence);
  expect(art.image).toBe(mediaUrl(confluence.imagePath));
  expect(art.srcSet).toMatch(/400w/);
  expect(toArtwork(ancienne).srcSet).toBeNull();
});

// ------------------------------------------------------------------ rendu

test('cartes de grille : srcset + sizes + chargement différé ; œuvre sans vignette : src seul', () => {
  const { container } = render(<MemoryRouter><ArtworkGrid works={[toArtwork(confluence), toArtwork(ancienne)]} /></MemoryRouter>);
  const [withThumbs, without] = container.querySelectorAll('img.framed__img');
  expect(withThumbs).toHaveAttribute('src', mediaUrl(confluence.imagePath));
  expect(withThumbs.getAttribute('srcset')).toContain(`${mediaUrl(THUMBS[2].url)} 800w`);
  expect(withThumbs).toHaveAttribute('sizes', cardSizes(4 / 3));
  expect(withThumbs).toHaveAttribute('loading', 'lazy');
  expect(without).toHaveAttribute('src', mediaUrl(ancienne.imagePath));
  expect(without).not.toHaveAttribute('srcset');
  expect(without).not.toHaveAttribute('sizes');
});

test('page collection : les images des œuvres ont leur srcset', () => {
  const { container } = renderAt('/collections/confluences', '/collections/:slug', <CollectionPage />);
  const cards = [...container.querySelectorAll('.cwork__art img')];
  expect(cards.length).toBe(2);
  expect(cards.filter((i) => i.hasAttribute('srcset')).length).toBe(1);
});

// Signalement d'Adam du 20/12/2026 : la fiche chargeait le JPEG signé pleine taille (1,7 Mo pour 197 px sur mobile).
test('page de l’œuvre : grande image avec srcset + sizes (vignettes, original en dernier choix), src pleine taille', () => {
  const { container } = renderAt('/artworks/confluence', '/artworks/:slug', <ArtworkPage />);
  const main = container.querySelector('.pdp__art img.framed__img');
  expect(main).toHaveAttribute('src', mediaUrl(confluence.imagePath));
  expect(main).toHaveAttribute('srcset', thumbnailSrcSet(THUMBS, confluence.imagePath, 2000));
  expect(main.getAttribute('srcset')).toContain(`${mediaUrl(THUMBS[1].url)} 400w`);
  expect(main.getAttribute('srcset')).toContain(`${mediaUrl(confluence.imagePath)} 2000w`);
  expect(main).toHaveAttribute('sizes', '(max-width: 720px) 68vw, (max-width: 1120px) 34vw, (max-width: 1560px) 37vw, 580px');
  expect(main).toHaveAttribute('loading', 'eager');
  // toutes les images de la galerie (scène + vues miniatures) : mêmes srcset et sizes → un seul fichier téléchargé
  const imgs = [...container.querySelectorAll('.pdp__gallery img.framed__img')];
  expect(imgs.length).toBeGreaterThan(1);
  imgs.forEach((i) => { expect(i.getAttribute('srcset')).toBe(main.getAttribute('srcset')); expect(i.getAttribute('sizes')).toBe(main.getAttribute('sizes')); });
});

test('page de l’œuvre : vue miniature « détail » et macro mobile sur vignette ; grande vue détail pleine taille', () => {
  const { container } = renderAt('/artworks/confluence', '/artworks/:slug', <ArtworkPage />);
  const detail = container.querySelector('.pdp__thumb .pdp__detail');
  expect(detail.style.backgroundImage).toContain(mediaUrl(confluence.imagePath));        // pleine taille (grande vue)
  expect(detail.style.getPropertyValue('--detail-thumb')).toBe(`url("${mediaUrl(THUMBS[2].url)}")`);   // 800w
  const macro = container.querySelector('.pdp__macro');
  expect(macro.style.backgroundImage).toContain(mediaUrl(confluence.imagePath));
  expect(macro.style.getPropertyValue('--macro-small')).toBe(`url("${mediaUrl(THUMBS[0].url)}")`);    // 1200w
});

test('page de l’œuvre sans vignette : src seul, et les variables CSS retombent sur l’image pleine taille', () => {
  const { container } = renderAt('/artworks/ancienne', '/artworks/:slug', <ArtworkPage />);
  const main = container.querySelector('.pdp__art img.framed__img');
  expect(main).toHaveAttribute('src', mediaUrl(ancienne.imagePath));
  expect(main).not.toHaveAttribute('srcset');
  expect(main).not.toHaveAttribute('sizes');
  const full = `url("${mediaUrl(ancienne.imagePath)}")`;
  expect(container.querySelector('.pdp__thumb .pdp__detail').style.getPropertyValue('--detail-thumb')).toBe(full);
  expect(container.querySelector('.pdp__macro').style.getPropertyValue('--macro-small')).toBe(full);
});

test('ArtImage sans srcSet : rendu identique à avant (aucun attribut ajouté)', () => {
  const { container } = render(<ArtImage image="/x.webp" alt="" />);
  const img = container.querySelector('img');
  expect(img.getAttributeNames().sort()).toEqual(['alt', 'class', 'decoding', 'loading', 'src']);
});
