// Honnêteté : aucun registre de numérotation n'existe, donc aucune promesse de tirage numéroté
// ni d'édition limitée dans les textes publics (code hors admin et dictionnaires des 6 langues).
const fs = require('fs');
const path = require('path');

const MOTIF = /num[ée]rot|numbered|nummerier|numerad|numerat|مرقّ?م|限量|(?<!SIRET )编号|limited[ -]edition|[ée]dition limit[ée]e|tirage limit|limitierte|edici[oó]n limitada|edizione limitata/i;

const SRC = path.join(__dirname, '..');
const PUBLIC = path.join(SRC, '..', 'public');
const DICTIONNAIRES = ['en', 'de', 'es', 'it', 'ar', 'zh'];
const EXTENSIONS = /\.(js|jsx|ts|tsx|json|html|css|txt)$/i;

function fichiers(dossier) {
  if (!fs.existsSync(dossier)) return [];
  return fs.readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = path.join(dossier, e.name);
    if (e.isDirectory()) return e.name === 'admin' || e.name === 'node_modules' ? [] : fichiers(chemin);
    if (!EXTENSIONS.test(e.name) || /\.test\.[jt]sx?$/i.test(e.name) || e.name === 'setupTests.js') return [];
    return [chemin];
  });
}

function occurrences(liste) {
  const trouvees = [];
  for (const f of liste) {
    fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((ligne, i) => {
      if (MOTIF.test(ligne)) trouvees.push(`${path.relative(path.join(SRC, '..'), f)}:${i + 1}: ${ligne.trim()}`);
    });
  }
  return trouvees;
}

test('le motif ignore les numéros légitimes et repère la promesse', () => {
  ['SIRET 编号', 'Saisissez votre numéro de carte', 'Votre numéro de suivi', 'Impressions Fine Art', '艺术微喷']
    .forEach((s) => expect(MOTIF.test(s)).toBe(false));
  ['Impressions Fine Art numérotées', 'Numbered Fine Art prints', 'Nummerierte Fine-Art-Drucke', 'Impresiones Fine Art numeradas',
    'Stampe Fine Art numerate', 'مطبوعات فنية Fine Art مرقّمة', '限量编号艺术微喷', 'Limited edition', 'Édition limitée']
    .forEach((s) => expect(MOTIF.test(s)).toBe(true));
});

test('les 6 dictionnaires ne promettent ni numérotation ni édition limitée', () => {
  const liste = DICTIONNAIRES.map((l) => path.join(__dirname, `${l}.json`));
  liste.forEach((f) => expect(fs.existsSync(f)).toBe(true));
  expect(occurrences(liste)).toEqual([]);
});

test('aucun texte public (src hors admin et tests, public/) ne promet de numérotation', () => {
  const liste = [...fichiers(SRC), ...fichiers(PUBLIC)];
  expect(liste.length).toBeGreaterThan(50);
  expect(occurrences(liste)).toEqual([]);
});

test('l’ancienne clé « Impressions Fine Art numérotées » n’existe plus', () => {
  ['_keys.json', ...DICTIONNAIRES.map((l) => `${l}.json`)].forEach((f) => {
    const contenu = JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
    const cles = Array.isArray(contenu) ? contenu : Object.keys(contenu);
    expect(cles).not.toContain('Impressions Fine Art numérotées');
    expect(cles).toContain('Impressions Fine Art');
  });
});
