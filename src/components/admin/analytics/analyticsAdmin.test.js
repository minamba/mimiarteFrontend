import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AnalyticsAdminPage from './AnalyticsAdminPage';
import { getAnalyticsReport } from '../../../lib/api/analyticsApi';
import { countryFlag, countryLabel, evolution, formatShare } from './format';
import { niceMax } from './VisitsChart';

jest.mock('../../../lib/api/analyticsApi', () => ({ getAnalyticsReport: jest.fn(), getAnalyticsConfig: jest.fn() }));

const report = {
  from: '2026-11-16', to: '2026-12-15', days: 30,
  previous: { from: '2026-10-17', to: '2026-11-15', totals: { visitors: 80, pageviews: 300, visits: 100, bounces: 50 } },
  totals: { visitors: 100, pageviews: 420, visits: 120, bounces: 48 },
  series: [
    { day: '2026-12-14', visitors: 40, pageviews: 150 },
    { day: '2026-12-15', visitors: 60, pageviews: 270 },
  ],
  channels: [{ key: 'Instagram', visitors: 55, visits: 60 }, { key: 'Accès direct', visitors: 30, visits: 40 }, { key: 'Google (recherche)', visitors: 15, visits: 20 }],
  referrers: [{ key: 'instagram.com', visitors: 55, visits: 60 }],
  campaigns: [],
  countries: [{ key: 'FR', visitors: 70, visits: 80 }, { key: 'BE', visitors: 20, visits: 25 }, { key: null, visitors: 10, visits: 15 }],
  devices: [{ key: 'mobile', visitors: 65, visits: 70 }, { key: 'ordinateur', visitors: 35, visits: 50 }],
  pages: [{ path: '/', pageviews: 200, visitors: 90 }, { path: '/artworks/aube-doree', pageviews: 80, visitors: 40 }],
  artworks: [{ slug: 'aube-doree', title: 'Aube dorée', views: 80, visitors: 40 }],
  exhibitions: [],
  funnel: { artworkViews: 50, addToCart: 10, beginCheckout: 5, purchases: 2, revenue: 480 },
  googleAnalytics: { configured: false, measurementId: null },
  geoIp: { available: true, attribution: 'Géolocalisation : DB-IP, CC BY 4.0' },
  retentionMonths: 25,
};

const renderPage = (path = '/admin/frequentation?periode=30') => render(<MemoryRouter initialEntries={[path]}><AnalyticsAdminPage /></MemoryRouter>);

// Élément de liste (KPI, étape de l'entonnoir) contenant ce libellé.
const item = (label) => screen.getAllByRole('listitem').find((li) => li.textContent.includes(label));

beforeEach(() => getAnalyticsReport.mockReset());

test('pays mis en avant : drapeau, nom français et part en %', async () => {
  getAnalyticsReport.mockResolvedValue({ data: report });
  renderPage();
  const table = await screen.findByRole('table', { name: 'Visiteurs par pays' });
  expect(within(table).getByRole('rowheader', { name: /France/ })).toHaveTextContent('🇫🇷');
  expect(within(table).getByRole('row', { name: /France/ })).toHaveTextContent('70 %');
  expect(within(table).getByText('Belgique')).toBeInTheDocument();
  expect(within(table).getByText('Pays inconnu')).toBeInTheDocument();
  expect(screen.getByText(/Géolocalisation : DB-IP, CC BY 4.0/)).toBeInTheDocument();
  expect(getAnalyticsReport).toHaveBeenCalledWith({ period: 30 });
});

test('sources, KPI avec évolution, entonnoir et encart Google Analytics', async () => {
  getAnalyticsReport.mockResolvedValue({ data: report });
  renderPage();
  const sources = await screen.findByRole('table', { name: 'Visites par source' });
  expect(within(sources).getByRole('row', { name: /Instagram/ })).toHaveTextContent('50 %');
  expect(item('visiteurs uniques')).toHaveTextContent('▲ 25 %');
  expect(screen.getByRole('link', { name: 'Aube dorée' })).toHaveAttribute('href', '/artworks/aube-doree');
  expect(item('Achats')).toHaveTextContent('2');
  expect(screen.getByText(/des visites ayant vu une œuvre/)).toHaveTextContent('4 %');
  expect(screen.getByRole('region', { name: 'Google Analytics' })).toHaveTextContent('Non configuré');
  expect(screen.getByRole('link', { name: 'Ouvrir Google Analytics' })).toHaveAttribute('href', 'https://analytics.google.com/');
  expect(screen.getByRole('img', { name: /Visiteurs et pages vues par jour/ })).toBeInTheDocument();
});

test('changer de période relance le calcul', async () => {
  getAnalyticsReport.mockResolvedValue({ data: report });
  renderPage();
  await screen.findByRole('table', { name: 'Visiteurs par pays' });
  fireEvent.click(screen.getByRole('button', { name: '12 mois' }));
  await waitFor(() => expect(getAnalyticsReport).toHaveBeenLastCalledWith({ period: 365 }));
  expect(screen.getByRole('button', { name: '12 mois' })).toHaveAttribute('aria-pressed', 'true');
});

test('état vide propre', async () => {
  getAnalyticsReport.mockResolvedValue({ data: {
    ...report, totals: { visitors: 0, pageviews: 0, visits: 0, bounces: 0 }, series: [], channels: [], countries: [], devices: [], pages: [], artworks: [],
    googleAnalytics: { configured: true, measurementId: 'G-ABC' },
  } });
  renderPage('/admin/frequentation?periode=7');
  expect(await screen.findByText('Pas encore de visite sur cette période')).toBeInTheDocument();
  expect(getAnalyticsReport).toHaveBeenCalledWith({ period: 7 });
  expect(screen.getByText('G-ABC')).toBeInTheDocument();
});

test('erreur de l’API affichée', async () => {
  getAnalyticsReport.mockRejectedValue({ response: { status: 403, data: { message: 'Rôle Admin requis.' } } });
  renderPage();
  expect(await screen.findByRole('alert')).toBeInTheDocument();
});

test('mise en forme : pays, drapeaux, parts, évolution, échelle', () => {
  expect(countryLabel('DE')).toBe('Allemagne');
  expect(countryLabel('LOCAL')).toBe('Réseau local');
  expect(countryFlag('FR')).toBe('🇫🇷');
  expect(countryFlag(null)).toBe('🌐');
  expect(formatShare(1, 3)).toBe('33 %');
  expect(formatShare(1, 40)).toBe('2,5 %');
  expect(formatShare(0, 0)).toBe('0 %');
  expect(evolution(120, 100)).toBe(20);
  expect(evolution(5, 0)).toBeNull();
  expect(niceMax(3)).toBe(4);
  expect(niceMax(1000)).toBe(1000);
  expect(niceMax(37)).toBe(40);
});

test('sans choix dans l’adresse, la page s’ouvre sur la journée d’aujourd’hui', async () => {
  getAnalyticsReport.mockResolvedValue({ data: report });
  renderPage('/admin/frequentation');
  await waitFor(() => expect(getAnalyticsReport).toHaveBeenCalledTimes(1));
  const [arg] = getAnalyticsReport.mock.calls[0];
  expect(arg.from).toBe(arg.to);   // une seule journée
  expect(arg.period).toBeUndefined();
  expect(screen.getByRole('button', { name: 'Jour' })).toHaveAttribute('aria-pressed', 'true');
});

test('compteur à part « robots / équipe exclus » : total et détail par raison, hors des chiffres', async () => {
  getAnalyticsReport.mockResolvedValue({
    data: {
      ...report,
      excluded: { pageviews: 37, visitors: 9, reasons: [{ reason: 'robot', pageviews: 30, visitors: 6 }, { reason: 'equipe', pageviews: 7, visitors: 3 }, { reason: 'admin', pageviews: 0, visitors: 0 }] },
    },
  });
  renderPage();
  const note = await screen.findByTestId('freq-excluded');
  expect(note).toHaveTextContent('Robots / équipe exclus : 37 pages vues');
  expect(note).toHaveTextContent('(30 robots, 7 équipe)');   // raisons à zéro non affichées
  expect(note).toHaveTextContent('non comptées dans les chiffres ci-dessus');
  expect(item('visiteurs uniques')).toHaveTextContent('100');   // les visiteurs restent ceux du rapport
});

test('ancienne Api sans compteur des exclus : rien d’affiché', async () => {
  getAnalyticsReport.mockResolvedValue({ data: report });
  renderPage();
  await screen.findByText('visiteurs uniques');
  expect(screen.queryByTestId('freq-excluded')).toBeNull();
});
