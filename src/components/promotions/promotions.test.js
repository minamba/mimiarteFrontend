import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PromoPrice, PromoCountdown } from './PromoPrice';
import PromoBanner, { ROTATION_MS, bannerHiddenOn, bannerPath } from './PromoBanner';
import { I18nProvider } from '../../lib/i18n/I18nProvider';
import { BANNER_STORAGE_KEY, findPromo, remaining, resetPromotionsCache } from '../../lib/hooks/usePromotions';

jest.mock('../../lib/api/promotionApi', () => ({ getPromoBanner: jest.fn(), getArtworkPromotion: jest.fn(), getCardPromotions: jest.fn() }));
const api = require('../../lib/api/promotionApi');

const euros = (v) => `${v.toFixed(2).replace('.', ',')} €`;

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

// ------------------------------------------------------------------ bandeau sous la navigation

const ITEMS = [
  { id: 3, text: '−20 % sur la collection Horizons', link: '/collections/horizons', collectionSlug: 'horizons', artworkSlug: null, endsAt: null },
  { id: 4, text: 'Lumière du soir à −15 %', link: '/oeuvres/lumiere-du-soir', artworkSlug: 'lumiere-du-soir', endsAt: '2099-12-31T22:59:00Z' },
  { id: 5, text: 'Offre d’hiver sur tout un choix', link: null, endsAt: null },
];
const renderBanner = (path = '/') => render(<MemoryRouter initialEntries={[path]}><I18nProvider><PromoBanner /></I18nProvider></MemoryRouter>);
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

beforeEach(() => { resetPromotionsCache(); window.localStorage.clear(); api.getPromoBanner.mockReset(); });
afterEach(() => { jest.useRealTimers(); });

test('adresse du bandeau construite par le site : vrais chemins des routes, slug d’abord', () => {
  expect(bannerPath(ITEMS[0])).toBe('/collections/horizons');
  expect(bannerPath(ITEMS[1])).toBe('/artworks/lumiere-du-soir');
  expect(bannerPath({ link: '/en/oeuvres/estuaire' })).toBe('/artworks/estuaire');
  expect(bannerPath({ link: 'https://ailleurs.example/x' })).toBeNull();
  expect(bannerPath(ITEMS[2])).toBeNull();
  expect(bannerHiddenOn('/admin/promotions')).toBe(true);
  expect(bannerHiddenOn('/de/expositions/horizons')).toBe(true);
  expect(bannerHiddenOn('/expositions')).toBe(false);
  expect(bannerHiddenOn('/en/cart')).toBe(false);
});

test('aucune promotion : pas de bandeau ; Api muette : pas de bandeau', async () => {
  api.getPromoBanner.mockResolvedValue({ data: { items: [] } });
  const { container, unmount } = renderBanner();
  await flush();
  expect(container).toBeEmptyDOMElement();
  unmount();
  resetPromotionsCache();
  api.getPromoBanner.mockRejectedValue(new Error('réseau'));
  const view = renderBanner();
  await flush();
  expect(view.container).toBeEmptyDOMElement();
});

test('langue de l’adresse : lien localisé (/en/collections/…), lecture avec ?lang=en', async () => {
  api.getPromoBanner.mockResolvedValue({ data: { items: [ITEMS[0]] } });
  renderBanner('/en/cart');
  expect(await screen.findByText('−20 % sur la collection Horizons')).toBeInTheDocument();
  expect(api.getPromoBanner).toHaveBeenCalledWith('en');
  expect(screen.getByRole('link')).toHaveAttribute('href', '/en/collections/horizons');
  expect(screen.queryByRole('button')).toBeNull();   // une seule promotion : ni flèches ni pause
});

test('plusieurs promotions : défilement toutes les 5 s, pause au survol, flèches, compte à rebours', async () => {
  jest.useFakeTimers();
  api.getPromoBanner.mockResolvedValue({ data: { items: ITEMS } });
  renderBanner();
  await flush();
  const active = () => document.querySelector('.promobar__item.is-active');   // eslint-disable-line testing-library/no-node-access
  expect(active()).toHaveAttribute('data-promo', '3');
  expect(screen.getByRole('region')).toHaveAttribute('aria-label', 'Offres en cours');
  act(() => { jest.advanceTimersByTime(ROTATION_MS); });
  expect(active()).toHaveAttribute('data-promo', '4');
  expect(active()).toHaveTextContent(/Fin de l’offre dans \d+ j \d+ h/);
  fireEvent.mouseEnter(screen.getByRole('region'));
  act(() => { jest.advanceTimersByTime(ROTATION_MS * 3); });
  expect(active()).toHaveAttribute('data-promo', '4');
  expect(document.querySelector('.promobar__track')).toHaveAttribute('aria-live', 'polite');   // eslint-disable-line testing-library/no-node-access
  fireEvent.mouseLeave(screen.getByRole('region'));
  expect(document.querySelector('.promobar__track')).toHaveAttribute('aria-live', 'off');   // eslint-disable-line testing-library/no-node-access
  fireEvent.click(screen.getByRole('button', { name: 'Offre suivante' }));
  expect(active()).toHaveAttribute('data-promo', '5');
  fireEvent.click(screen.getByRole('button', { name: 'Offre précédente' }));
  expect(active()).toHaveAttribute('data-promo', '4');
  // Pause : plus de défilement ; les promotions cachées ne sont ni lues ni atteignables au clavier.
  fireEvent.click(screen.getByRole('button', { name: 'Mettre en pause le défilement des offres' }));
  act(() => { jest.advanceTimersByTime(ROTATION_MS * 2); });
  expect(active()).toHaveAttribute('data-promo', '4');
  const hidden = document.querySelector('[data-promo="3"]');   // eslint-disable-line testing-library/no-node-access
  expect(hidden).toHaveAttribute('aria-hidden', 'true');
  expect(hidden.querySelector('a')).toHaveAttribute('tabindex', '-1');   // eslint-disable-line testing-library/no-node-access
});

test('mouvement réduit demandé : aucun défilement automatique', async () => {
  jest.useFakeTimers();
  const original = window.matchMedia;
  window.matchMedia = (q) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} });
  try {
    api.getPromoBanner.mockResolvedValue({ data: { items: ITEMS } });
    renderBanner();
    await flush();
    act(() => { jest.advanceTimersByTime(ROTATION_MS * 2); });
    expect(document.querySelector('.promobar__item.is-active')).toHaveAttribute('data-promo', '3');   // eslint-disable-line testing-library/no-node-access
    expect(screen.queryByRole('button', { name: /pause/ })).toBeNull();
  } finally { window.matchMedia = original; }
});

test('dernière réponse gardée : le bandeau s’affiche tout de suite au chargement suivant (pas de saut)', () => {
  window.localStorage.setItem(`${BANNER_STORAGE_KEY}.fr`, JSON.stringify({ items: [ITEMS[0]] }));
  api.getPromoBanner.mockReturnValue(new Promise(() => {}));
  renderBanner();
  expect(screen.getByText('−20 % sur la collection Horizons')).toBeInTheDocument();
});

test('jamais dans l’admin ni dans l’exposition plein écran', async () => {
  window.localStorage.setItem(`${BANNER_STORAGE_KEY}.fr`, JSON.stringify({ items: [ITEMS[0]] }));
  api.getPromoBanner.mockResolvedValue({ data: { items: [ITEMS[0]] } });
  const { container } = renderBanner('/expositions/horizons');
  await flush();
  expect(container).toBeEmptyDOMElement();
});
