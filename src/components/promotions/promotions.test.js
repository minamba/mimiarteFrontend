import { act, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import PromoHero from './PromoHero';
import { PromoPrice, PromoCountdown } from './PromoPrice';
import { findPromo, remaining } from '../../lib/hooks/usePromotions';

jest.mock('../../lib/api/promotionApi', () => ({ getPromotionsHome: jest.fn(), getArtworkPromotion: jest.fn() }));
const api = require('../../lib/api/promotionApi');

const IMAGE = { id: 3, mediaKind: 'image', desktopUrl: '/media/promotions/a.webp', mobileUrl: '/media/promotions/m.webp',
  width: 1920, height: 800, mobileWidth: 900, mobileHeight: 1200, alt: 'Offre d’hiver sur Horizons', link: '/collections/horizons' };
const VIDEO = { id: 4, mediaKind: 'video', desktopUrl: '/media/promotions/v.mp4', posterUrl: '/media/promotions/p.webp',
  width: 1920, height: 1080, alt: 'Film Horizons', link: null };
const euros = (v) => `${v.toFixed(2).replace('.', ',')} €`;

test('visuel image : lien, dimensions réservées, priorité, version téléphone en <source>', () => {
  const { container } = render(<MemoryRouter><PromoHero visual={IMAGE} /></MemoryRouter>);
  const img = screen.getByRole('img', { name: 'Offre d’hiver sur Horizons' });
  expect(img).toHaveAttribute('width', '1920');
  expect(img).toHaveAttribute('height', '800');
  expect(img).toHaveAttribute('fetchpriority', 'high');
  expect(screen.getByRole('link')).toHaveAttribute('href', '/collections/horizons');
  const source = container.querySelector('source');   // eslint-disable-line testing-library/no-node-access
  expect(source.getAttribute('media')).toBe('(max-width: 640px)');
  expect(source.getAttribute('srcset')).toMatch(/m\.webp$/);
});

test('visuel vidéo : muette, en boucle, lecture auto, inline, image d’affiche, sans lien', () => {
  const { container } = render(<MemoryRouter><PromoHero visual={VIDEO} /></MemoryRouter>);
  const video = container.querySelector('video');   // eslint-disable-line testing-library/no-node-access
  expect(video.muted).toBe(true);
  expect(video).toHaveAttribute('loop');
  expect(video).toHaveAttribute('autoplay');
  expect(video).toHaveAttribute('playsinline');
  expect(video.getAttribute('poster')).toMatch(/p\.webp$/);
  expect(video).toHaveAttribute('width', '1920');
  expect(screen.queryByRole('link')).toBeNull();
});

test('prix barré seulement avec le prix de référence du serveur ; sinon mention + nouveau prix', () => {
  const { rerender } = render(<PromoPrice promo={{ price: 87.2, reference: 109, mention: 'Offre d’hiver' }} format={euros} />);
  expect(screen.getByText('109,00 €').tagName).toBe('DEL');
  expect(screen.getByText('87,20 €')).toBeInTheDocument();
  expect(screen.getByText('Offre d’hiver')).toHaveClass('promo-badge');
  rerender(<PromoPrice promo={{ price: 87.2, reference: null, mention: 'Offre d’hiver' }} format={euros} />);
  expect(screen.queryByText('109,00 €')).toBeNull();
  expect(document.querySelector('del')).toBeNull();   // eslint-disable-line testing-library/no-node-access
});

test('compte à rebours = vraie date de fin ; rien une fois passée', () => {
  const now = Date.parse('2026-12-23T10:00:00Z');
  expect(remaining('2026-12-25T13:30:00Z', now)).toEqual({ days: 2, hours: 3, minutes: 30 });
  expect(remaining('2026-12-23T10:00:00Z', now)).toBeNull();
  expect(remaining(null, now)).toBeNull();
  const { container } = render(<PromoCountdown endsAt="2000-01-01T00:00:00Z" mention="X" />);
  expect(container).toBeEmptyDOMElement();
});

test('remise de la combinaison choisie (même clé que le prix)', () => {
  const promo = { prices: [{ support: 'toile', size: '40x30', frame: 'aucun', mat: null, price: 87.2 }] };
  expect(findPromo(promo, { support: 'toile', size: '40x30', frame: 'aucun', mat: null }).price).toBe(87.2);
  expect(findPromo(promo, { support: 'toile', size: '60x45', frame: 'aucun', mat: null })).toBeNull();
  expect(findPromo(null, { support: 'toile' })).toBeNull();
});

// ------------------------------------------------------------------ héros de l'accueil

const renderHero = async () => {
  const { default: Hero } = await import('../Hero');
  const store = createStore(() => ({ media: { homeImages: {}, preview: {}, loaded: true, error: null }, collection: { items: [], loaded: true } }));
  return render(<Provider store={store}><MemoryRouter><Hero /></MemoryRouter></Provider>);
};

test('accueil : visuel affiché → il remplace le héros ; aucun → héros normal ; Api en échec → héros normal', async () => {
  const { resetPromotionsCache } = require('../../lib/hooks/usePromotions');
  api.getPromotionsHome.mockResolvedValue({ data: { visual: IMAGE, countdown: null } });
  resetPromotionsCache();
  let view;
  await act(async () => { view = await renderHero(); });
  await waitFor(() => expect(screen.getByRole('img', { name: 'Offre d’hiver sur Horizons' })).toBeInTheDocument());
  expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  view.unmount();

  api.getPromotionsHome.mockResolvedValue({ data: { visual: null, countdown: null } });
  resetPromotionsCache();
  await act(async () => { view = await renderHero(); });
  await waitFor(() => expect(view.container.querySelector('img.hero__bg')).not.toBeNull());   // eslint-disable-line testing-library/no-node-access
  view.unmount();

  api.getPromotionsHome.mockRejectedValue(new Error('réseau'));
  resetPromotionsCache();
  await act(async () => { view = await renderHero(); });
  await waitFor(() => expect(view.container.querySelector('img.hero__bg')).not.toBeNull());   // eslint-disable-line testing-library/no-node-access
});
