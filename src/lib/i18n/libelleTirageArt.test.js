import fs from 'fs';
import path from 'path';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from './I18nProvider';
import { RENAMED, TECHNIQUE_LABEL, PAPER_DESCRIPTION, renamed } from './renamed';
import { DEFAULT_TECHNIQUE } from '../content/printOptions';
import { CATALOG_LABELS } from './catalogLabels';
import ArtworkGrid from '../../components/showcase/ArtworkGrid';

// Demande de Min's (18/12/2026) : le sous-titre des cartes d'œuvre ne dit plus « papier Fine Art » en français.
const FR = 'Tirage d’art · papier beaux-arts, encadré ou sur toile';
const EN = 'Art print · fine art paper, framed or on canvas';
const LOCALES = path.join(__dirname, '..', '..', 'locales');
const dico = (l) => JSON.parse(fs.readFileSync(path.join(LOCALES, `${l}.json`), 'utf8'));

// Valeur telle qu'elle est aujourd'hui en base pour les œuvres d'Alluvions (API publique, français).
const EN_BASE = "Impression d'art · papier Fine Art encadré ou toile";
const carte = (technique) => [{ slug: 'confluence', title: 'Confluence', technique, ratio: 1, fromPrice: null }];
const rendre = (url, technique) => render(
  <MemoryRouter initialEntries={[url]}><I18nProvider><ArtworkGrid works={carte(technique)} /></I18nProvider></MemoryRouter>,
);

test('le libellé par défaut est le nouveau, en français et en anglais', () => {
  expect(DEFAULT_TECHNIQUE).toBe(FR);
  expect(TECHNIQUE_LABEL).toBe(FR);
  expect(dico('en')[FR]).toBe(EN);
  expect(dico('de')[FR]).toBe('Kunstdruck · Fine-Art-Papier, gerahmt oder auf Leinwand');
  expect(dico('es')[FR]).toBe('Lámina artística · papel de bellas artes, enmarcada o sobre lienzo');
  expect(dico('it')[FR]).toBe('Stampa d’arte · carta fine art, incorniciata o su tela');
  expect(dico('ar')[FR]).toBe('طباعة فنية · ورق فنون جميلة، مؤطرة أو على قماش');
  expect(dico('zh')[FR]).toBe('艺术微喷 · 艺术纸，装裱或画布');
});

test('chaque ancien libellé est renommé ; un libellé ordinaire est laissé tel quel', () => {
  Object.entries(RENAMED).forEach(([ancien, nouveau]) => {
    expect(renamed(ancien)).toBe(nouveau);
    expect([TECHNIQUE_LABEL, PAPER_DESCRIPTION]).toContain(nouveau);
  });
  expect(Object.keys(RENAMED)).toHaveLength(11);
  expect(renamed('Huile au couteau')).toBe('Huile au couteau');
  expect(renamed(null)).toBeNull();
  expect(CATALOG_LABELS).toContain(PAPER_DESCRIPTION);
});

test('carte d’œuvre en français : la valeur actuelle de la base s’affiche sous le nouveau libellé', () => {
  rendre('/collections/alluvions', EN_BASE);
  expect(screen.getByText(FR)).toBeInTheDocument();
  expect(screen.queryByText(/fine art/i)).not.toBeInTheDocument();
});

test('carte d’œuvre en anglais : ancienne valeur traduite par la base → nouveau libellé anglais', async () => {
  rendre('/en/collections/alluvions', 'Fine art print · framed fine art paper or canvas');
  expect(await screen.findByText(EN)).toBeInTheDocument();
});

test('carte d’œuvre : une technique saisie dans l’admin reste affichée telle quelle', () => {
  rendre('/collections/alluvions', 'Huile au couteau');
  expect(screen.getByText('Huile au couteau')).toBeInTheDocument();
});

test('aucun texte français du site ne dit plus « fine art » ni « impression d’art »', () => {
  const motif = /fine[ -]?art|impression d['’]art/i;
  const cles = JSON.parse(fs.readFileSync(path.join(LOCALES, '_keys.json'), 'utf8'));
  expect(cles.filter((k) => motif.test(k))).toEqual([]);
  const legal = fs.readFileSync(path.join(__dirname, '..', '..', 'components', 'legal', 'legalDocuments.js'), 'utf8');
  expect(legal.split(/\r?\n/).filter((l) => motif.test(l))).toEqual([]);
});
