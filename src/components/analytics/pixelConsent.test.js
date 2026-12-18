import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CookieConsent from './CookieConsent';
import { getAnalyticsConfig } from '../../lib/api/analyticsApi';
import { resetGaMeasurementId } from '../../lib/analytics/config';
import { CONSENT_KEY, openCookieSettings, readConsent, saveConsent } from '../../lib/analytics/consent';
import { resetGa } from '../../lib/analytics/ga';
import { resetPixel } from '../../lib/analytics/pixel';

// Case « Publicité (Meta) » du bandeau : séparée, décochée par défaut, refusable ; pixel chargé seulement après elle.
jest.mock('../../lib/api/analyticsApi', () => ({ getAnalyticsConfig: jest.fn(), getAnalyticsReport: jest.fn() }));

const ID = '1234567890123';   // identifiant fictif
/* eslint-disable testing-library/no-node-access */
const fbScripts = () => document.querySelectorAll('script[src*="facebook.net"]');
const gaScript = () => document.head.querySelector('script[data-mimiarte-ga]');
/* eslint-enable testing-library/no-node-access */
const calls = () => (window.fbq?.queue ?? []).map((args) => Array.from(args));
const renderAt = (path = '/') => render(<MemoryRouter initialEntries={[path]}><CookieConsent /></MemoryRouter>);
const config = (data) => getAnalyticsConfig.mockResolvedValue({ data });
const settle = async () => {
  await waitFor(() => expect(getAnalyticsConfig).toHaveBeenCalled());
  await act(() => new Promise((r) => setTimeout(r, 20)));
};
const expectNoPixel = () => {
  expect(fbScripts()).toHaveLength(0);
  expect(window.fbq).toBeUndefined();
};

beforeEach(() => {
  window.localStorage.clear();
  resetGaMeasurementId();
  resetGa();
  resetPixel();
  // eslint-disable-next-line testing-library/no-node-access
  document.head.querySelectorAll('script').forEach((s) => s.remove());
  delete window.fbq;
  delete window._fbq;
  delete window.gtag;
  window.dataLayer = [];
  window.history.replaceState({}, '', '/');
  getAnalyticsConfig.mockReset();
  config({ googleMeasurementId: 'G-TEST123', clarityProjectId: null, metaPixelId: ID });
});

test('sans choix : bandeau, aucun pixel', async () => {
  renderAt();
  expect(await screen.findByRole('dialog', { name: 'Un petit cookie ?' })).toBeInTheDocument();
  expect(screen.getByText(/Meta \(Facebook, Instagram\) mesure aussi/)).toBeInTheDocument();
  expectNoPixel();
});

test('le bandeau s’ouvre aussi quand SEUL le pixel est configuré', async () => {
  config({ googleMeasurementId: null, clarityProjectId: null, metaPixelId: ID });
  renderAt();
  expect(await screen.findByRole('dialog', { name: 'Un petit cookie ?' })).toBeInTheDocument();
  expectNoPixel();
});

test('« Refuser » : marketing false, aucun pixel', async () => {
  renderAt();
  fireEvent.click(await screen.findByRole('button', { name: 'Refuser' }));
  expect(readConsent()).toMatchObject({ analytics: false, marketing: false });
  await settle();
  expectNoPixel();
});

test('statistiques seules (analytics true, marketing false) : GA oui, pixel non, pas de bandeau', async () => {
  saveConsent(true, false);
  renderAt();
  await waitFor(() => expect(gaScript()).not.toBeNull());
  expect(screen.queryByRole('dialog')).toBeNull();
  expectNoPixel();
});

test('ancien enregistrement sans « marketing » : bandeau rouvert une fois, statistiques pré-réglées, GA gardé, pas de pixel', async () => {
  window.localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics: true, date: new Date().toISOString() }));
  expect(readConsent()).toMatchObject({ analytics: true, marketing: false, legacy: true });
  const { unmount } = renderAt();
  expect(await screen.findByRole('dialog', { name: 'Un petit cookie ?' })).toBeInTheDocument();
  expect(screen.getByRole('switch', { name: 'Statistiques et amélioration du site' })).toBeChecked();
  expect(screen.getByRole('switch', { name: 'Publicité (Meta)' })).not.toBeChecked();
  await waitFor(() => expect(gaScript()).not.toBeNull());   // l'ancien choix s'applique en attendant
  expectNoPixel();
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer mes choix' }));
  expect(JSON.parse(window.localStorage.getItem(CONSENT_KEY))).toMatchObject({ analytics: true, marketing: false });
  unmount();
  renderAt();   // une seule fois : plus de bandeau ensuite
  await settle();
  expect(screen.queryByRole('dialog')).toBeNull();
  expectNoPixel();
});

test('case « Publicité » décochée par défaut dans les choix détaillés', async () => {
  renderAt();
  await screen.findByRole('dialog', { name: 'Un petit cookie ?' });
  act(() => openCookieSettings());
  const ads = await screen.findByRole('switch', { name: 'Publicité (Meta)' });
  expect(ads).not.toBeChecked();
  expect(screen.getByText(/peut vous montrer des œuvres MimiArte\. Cookies conservés 13 mois au plus\./)).toBeInTheDocument();
});

test('« Accepter » = tout : pixel chargé une fois, PageView de la page en cours', async () => {
  window.history.replaceState({}, '', '/collections/abstrait');
  renderAt('/collections/abstrait');
  fireEvent.click(await screen.findByRole('button', { name: 'Accepter' }));
  expect(readConsent()).toMatchObject({ analytics: true, marketing: true });
  await waitFor(() => expect(fbScripts()).toHaveLength(1));
  expect(calls()).toEqual([['set', 'autoConfig', false, ID], ['consent', 'grant'], ['init', ID], ['track', 'PageView']]);
  expect(window.fbq.disablePushState).toBe(true);
});

test('« Enregistrer mes choix » avec Publicité seule : pixel oui, GA non', async () => {
  renderAt();
  await screen.findByRole('dialog', { name: 'Un petit cookie ?' });
  act(() => openCookieSettings());
  fireEvent.click(await screen.findByRole('switch', { name: 'Publicité (Meta)' }));
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer mes choix' }));
  expect(readConsent()).toMatchObject({ analytics: false, marketing: true });
  await waitFor(() => expect(fbScripts()).toHaveLength(1));
  expect(gaScript()).toBeNull();
});

test('retrait par « Gérer les cookies » : consent revoke, _fbp/_fbc effacés, plus d’envoi', async () => {
  saveConsent(true, true);
  renderAt();
  await waitFor(() => expect(fbScripts()).toHaveLength(1));
  document.cookie = '_fbp=fb.1.1.1; path=/';
  document.cookie = '_fbc=fb.1.1.abc; path=/';
  act(() => openCookieSettings());
  const ads = await screen.findByRole('switch', { name: 'Publicité (Meta)' });
  expect(ads).toBeChecked();
  fireEvent.click(ads);
  fireEvent.click(screen.getByRole('button', { name: 'Enregistrer mes choix' }));
  expect(readConsent()).toMatchObject({ analytics: true, marketing: false });
  expect(calls()).toContainEqual(['consent', 'revoke']);
  expect(document.cookie).not.toMatch(/_fbp|_fbc/);
  const before = calls().length;
  const { pixelPageView } = jest.requireActual('../../lib/analytics/pixel');
  pixelPageView('/artworks/aube');
  expect(calls()).toHaveLength(before);
});

test('sans pixel configuré : pas de case « Publicité »', async () => {
  config({ googleMeasurementId: 'G-TEST123', clarityProjectId: null, metaPixelId: null });
  renderAt();
  await screen.findByRole('dialog', { name: 'Un petit cookie ?' });
  act(() => openCookieSettings());
  await screen.findByRole('switch', { name: 'Statistiques et amélioration du site' });
  expect(screen.queryByRole('switch', { name: 'Publicité (Meta)' })).toBeNull();
});
