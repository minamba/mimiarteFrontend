import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LegalPage from './LegalPage';
import { LEGAL_DOCUMENTS } from './legalDocuments';

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route path="/legal/:page" element={<LegalPage />} /></Routes>
  </MemoryRouter>,
);

beforeAll(() => { window.scrollTo = () => {}; });

test.each(LEGAL_DOCUMENTS.map((d) => [d.slug, d.title]))('la page %s s’affiche avec son titre et le menu des quatre pages', (slug, title) => {
  renderAt(`/legal/${slug}`);
  expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
  expect(within(screen.getByRole('navigation', { name: 'Informations légales' })).getAllByRole('link')).toHaveLength(4);
});

test('CGV : garantie légale de conformité reproduite et médiation présente', () => {
  renderAt('/legal/cgv');
  expect(screen.getByText(/délai de deux ans à compter de la délivrance du bien/)).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: /médiation/i })).toBeInTheDocument();
});

test('page inconnue : renvoi vers les mentions légales', () => {
  renderAt('/legal/nimporte-quoi');
  expect(screen.getByRole('heading', { level: 1, name: 'Mentions légales' })).toBeInTheDocument();
});
