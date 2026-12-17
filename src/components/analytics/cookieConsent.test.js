import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CookieConsent from './CookieConsent';
import { getAnalyticsConfig } from '../../lib/api/analyticsApi';
import { loadGaMeasurementId, resetGaMeasurementId } from '../../lib/analytics/config';
import { CONSENT_KEY, openCookieSettings, readConsent, saveConsent } from '../../lib/analytics/consent';
import { resetGa } from '../../lib/analytics/ga';

jest.mock('../../lib/api/analyticsApi', () => ({ getAnalyticsConfig: jest.fn(), getAnalyticsReport: jest.fn() }));

// Le script gtag.js est ajouté hors du rendu React : lecture directe du <head>.
// eslint-disable-next-line testing-library/no-node-access
const gaScript = () => document.head.querySelector('script[data-mimiarte-ga]');
const renderAt = (path = '/') => render(<MemoryRouter initialEntries={[path]}><CookieConsent /></MemoryRouter>);

beforeEach(() => {
  window.localStorage.clear();
  resetGaMeasurementId();
  resetGa();
  // eslint-disable-next-line testing-library/no-node-access
  document.head.querySelectorAll('script[data-mimiarte-ga]').forEach((s) => s.remove());
  delete window.gtag;
  window.dataLayer = [];
  getAnalyticsConfig.mockReset();
  getAnalyticsConfig.mockResolvedValue({ data: { googleMeasurementId: 'G-TEST123' } });
});

test('bandeau affiché si GA est configuré, avec « Tout accepter » et « Tout refuser » au même niveau', async () => {
  renderAt();
  expect(await screen.findByRole('dialog', { name: 'Un petit cookie ?' })).toBeInTheDocument();
  const accept = screen.getByRole('button', { name: 'Accepter' });
  const refuse = screen.getByRole('button', { name: 'Refuser' });
  expect(accept.className).toBe(refuse.className);
  // Premier message simple : deux boutons, le détail passe par « Gérer les cookies » en bas de page.
  expect(screen.queryByRole('button', { name: 'Personnaliser' })).toBeNull();
  expect(gaScript()).toBeNull();   // rien n'est chargé avant le choix
});

test('« Tout refuser » : choix mémorisé et Google Analytics jamais chargé', async () => {
  renderAt();
  fireEvent.click(await screen.findByRole('button', { name: 'Refuser' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(readConsent()).toMatchObject({ analytics: false });
  expect(gaScript()).toBeNull();
});

test('« Tout accepter » : gtag.js chargé avec IP anonymisée et première page vue envoyée', async () => {
  renderAt();
  fireEvent.click(await screen.findByRole('button', { name: 'Accepter' }));
  expect(readConsent()).toMatchObject({ analytics: true });
  expect(gaScript().src).toContain('id=G-TEST123');
  const calls = window.dataLayer.map((args) => Array.from(args));
  expect(calls).toContainEqual(['config', 'G-TEST123', expect.objectContaining({ anonymize_ip: true, send_page_view: false })]);
  expect(calls).toContainEqual(['event', 'page_view', expect.objectContaining({ page_path: '/' })]);
});

test('choix valable 6 mois : redemandé ensuite', async () => {
  const sevenMonthsAgo = new Date(Date.now() - 213 * 24 * 3600 * 1000);
  window.localStorage.setItem(CONSENT_KEY, JSON.stringify({ analytics: true, date: sevenMonthsAgo.toISOString() }));
  expect(readConsent()).toBeNull();
  renderAt();
  expect(await screen.findByRole('dialog', { name: 'Un petit cookie ?' })).toBeInTheDocument();
});

test('choix déjà fait : pas de bandeau, et GA chargé si accepté', async () => {
  saveConsent(true);
  renderAt();
  await waitFor(() => expect(gaScript()).not.toBeNull());
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('lien « Gérer les cookies » : rouvre les choix détaillés', async () => {
  saveConsent(false);
  renderAt();
  await waitFor(() => expect(getAnalyticsConfig).toHaveBeenCalled());
  act(() => openCookieSettings());
  expect(await screen.findByRole('switch', { name: 'Statistiques et amélioration du site' })).toBeInTheDocument();
});

test('sans identifiant GA : aucun bandeau ni script', async () => {
  getAnalyticsConfig.mockResolvedValue({ data: { googleMeasurementId: null } });
  renderAt();
  await waitFor(() => expect(getAnalyticsConfig).toHaveBeenCalled());
  await act(() => loadGaMeasurementId());
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(gaScript()).toBeNull();
});

test('pas de bandeau dans l’administration', async () => {
  renderAt('/admin/frequentation');
  await waitFor(() => expect(getAnalyticsConfig).toHaveBeenCalled());
  await act(() => loadGaMeasurementId());
  expect(screen.queryByRole('dialog')).toBeNull();
});

// --- Microsoft Clarity : même consentement que Google Analytics, jamais pour l'équipe.
// eslint-disable-next-line testing-library/no-node-access
const clarityScript = () => document.head.querySelector('script[data-mimiarte-clarity]');
const resetClarityState = () => {
  // eslint-disable-next-line testing-library/no-node-access
  document.head.querySelectorAll('script[data-mimiarte-clarity]').forEach((s) => s.remove());
  delete window.clarity;
  jest.requireActual('../../lib/analytics/clarity').resetClarity();
};

test('Clarity : chargé seulement après « Accepter »', async () => {
  resetClarityState();
  getAnalyticsConfig.mockResolvedValue({ data: { googleMeasurementId: null, clarityProjectId: 'abc123xyz' } });
  renderAt();
  expect(await screen.findByRole('dialog', { name: 'Un petit cookie ?' })).toBeInTheDocument();
  expect(clarityScript()).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Accepter' }));
  await waitFor(() => expect(clarityScript()).not.toBeNull());
  expect(clarityScript().src).toContain('https://www.clarity.ms/tag/abc123xyz');
});

test('Clarity : jamais sur un appareil de l’équipe, même accepté', async () => {
  resetClarityState();
  window.localStorage.setItem('mimiarte.appareil-equipe', '1');
  saveConsent(true);
  getAnalyticsConfig.mockResolvedValue({ data: { googleMeasurementId: null, clarityProjectId: 'abc123xyz' } });
  renderAt();
  await waitFor(() => expect(getAnalyticsConfig).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 50));
  expect(clarityScript()).toBeNull();
});
