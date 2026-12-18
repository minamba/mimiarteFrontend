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
// Valeurs saisies par Min's en base, relevées sur l'API publique (Accept-Language, 18/12/2026) : le libellé par défaut
// de chaque dictionnaire doit leur être IDENTIQUE, caractère pour caractère (contrôle d'Omar du 18/12).
const BASE = {
  fr: "Tirage d'art · papier beaux-arts, encadré ou sur toile",
  en: 'Art print · art paper, framed or on canvas',
  de: 'Kunstdruck · Künstlerpapier, gerahmt oder auf Leinwand',
  es: 'Impresión artística · papel de bellas artes, enmarcado o sobre lienzo',
  it: "Stampa d'arte · carta per belle arti, incorniciata o su tela",
  ar: 'طبعة فنية · ورق الفنون الجميلة، مؤطّرة أو على قماش كانفاس',
  zh: '艺术微喷 · 艺术纸，装框或画布',
};
const EN = BASE.en;
const LANGUES = ['en', 'de', 'es', 'it', 'ar', 'zh'];
const LOCALES = path.join(__dirname, '..', '..', 'locales');
const dico = (l) => JSON.parse(fs.readFileSync(path.join(LOCALES, `${l}.json`), 'utf8'));
// « fine art » sous toutes ses formes (Fine Art, fine-art, Fine-Art-Papier, fineart), insensible à la casse.
const FINE_ART = /fine[\s -]?art/i;

// Valeur telle qu'elle est aujourd'hui en base pour les œuvres d'Alluvions (API publique, français).
const EN_BASE = "Impression d'art · papier Fine Art encadré ou toile";
const carte = (technique) => [{ slug: 'confluence', title: 'Confluence', technique, ratio: 1, fromPrice: null }];
const rendre = (url, technique) => render(
  <MemoryRouter initialEntries={[url]}><I18nProvider><ArtworkGrid works={carte(technique)} /></I18nProvider></MemoryRouter>,
);

test('le libellé par défaut est le nouveau et chaque dictionnaire dit exactement la valeur en base', () => {
  expect(DEFAULT_TECHNIQUE).toBe(FR);
  expect(TECHNIQUE_LABEL).toBe(FR);
  // Français : la clé garde l'apostrophe typographique ; la valeur en base (apostrophe droite) est reconnue par t().
  expect(FR.replace('’', "'")).toBe(BASE.fr);
  expect(renamed(BASE.fr)).toBe(FR);
  LANGUES.forEach((l) => expect([l, dico(l)[FR]]).toEqual([l, BASE[l]]));
});

test('les mots de la base pour le titre « Tirages d’art » et le papier 230 g', () => {
  expect(dico('en')['Tirages d’art']).toBe('Art prints');
  expect(dico('de')['Tirages d’art']).toBe('Kunstdrucke');
  expect(dico('es')['Tirages d’art']).toBe('Impresiones artísticas');
  expect(dico('it')['Tirages d’art']).toBe('Stampe d’arte');
  expect(dico('en')[PAPER_DESCRIPTION]).toMatch(/^Matte 230 g art paper,/);
  expect(dico('de')[PAPER_DESCRIPTION]).toMatch(/^Mattes Künstlerpapier 230 g,/);
  expect(dico('es')[PAPER_DESCRIPTION]).toMatch(/^Papel de bellas artes mate de 230 g,/);
  expect(dico('it')[PAPER_DESCRIPTION]).toMatch(/^Carta per belle arti opaca da 230 g,/);
});

test('aucun dictionnaire (6 langues) ni aucunes CGV ne disent « fine art » (anciennes valeurs de renamed.js exceptées)', () => {
  const trouves = [];
  LANGUES.forEach((l) => {
    Object.entries(dico(l)).forEach(([cle, valeur]) => {
      if (Object.prototype.hasOwnProperty.call(RENAMED, cle)) return; // ancienne valeur, renommée à l'affichage
      if (FINE_ART.test(cle) || FINE_ART.test(valeur)) trouves.push(`${l}.json : ${cle} → ${valeur}`);
    });
  });
  const legal = path.join(__dirname, '..', '..', 'components', 'legal');
  fs.readdirSync(legal).filter((f) => /^legalDocuments(\.\w\w)?\.js$/.test(f)).forEach((f) => {
    fs.readFileSync(path.join(legal, f), 'utf8').split(/\r?\n/)
      .forEach((ligne, i) => { if (FINE_ART.test(ligne)) trouves.push(`${f}:${i + 1}`); });
  });
  expect(trouves).toEqual([]);
});

test('le motif « fine art » attrape toutes les formes', () => {
  ['fine art paper', 'Fine Art', 'Fine-Art-Papier', 'FINE-ART', 'fineart', 'carta fine art opaca']
    .forEach((s) => expect(FINE_ART.test(s)).toBe(true));
  ['art paper', 'Künstlerpapier', 'carta per belle arti', 'refine a rtist'].forEach((s) => expect(FINE_ART.test(s)).toBe(false));
});

test('chaque ancien libellé est renommé ; un libellé ordinaire est laissé tel quel', () => {
  Object.entries(RENAMED).forEach(([ancien, nouveau]) => {
    expect(renamed(ancien)).toBe(nouveau);
    expect([TECHNIQUE_LABEL, PAPER_DESCRIPTION]).toContain(nouveau);
  });
  expect(Object.keys(RENAMED)).toHaveLength(12);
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

test('carte d’œuvre : la valeur en base s’affiche telle quelle en anglais, et reconnue en français', async () => {
  rendre('/en/collections/alluvions', BASE.en);
  expect(await screen.findByText(BASE.en)).toBeInTheDocument();
});

test('carte d’œuvre en français : la valeur en base (apostrophe droite) donne le libellé du site', () => {
  rendre('/collections/alluvions', BASE.fr);
  expect(screen.getByText(FR)).toBeInTheDocument();
});
