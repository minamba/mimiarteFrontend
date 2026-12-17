// Extrait tous les textes à traduire du site public : t('…'), t("…"), tk('…') dans src (hors admin et tests).
// Usage : node scripts/i18n-extract.js  →  écrit src/locales/_keys.json (liste triée) et signale les clés manquantes par langue.
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'src');
const keys = new Set();
const RE = /\b(?:t|tk|translate)\(\s*(['"])((?:\\.|(?!\1).)*)\1/g;

const walk = (dir) => {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) { if (!/admin|locales|__/.test(f)) walk(p); continue; }
    if (!/\.js$/.test(f) || /\.test\.js$/.test(f)) continue;
    const s = fs.readFileSync(p, 'utf8');
    let m;
    while ((m = RE.exec(s))) keys.add(m[2].replace(/\\(['"\\])/g, '$1'));
  }
};
walk(SRC);

const sorted = [...keys].sort((a, b) => a.localeCompare(b, 'fr'));
fs.writeFileSync(path.join(SRC, 'locales', '_keys.json'), `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`${sorted.length} textes à traduire`);
for (const lang of ['en', 'de', 'es', 'it', 'ar', 'zh']) {
  const file = path.join(SRC, 'locales', `${lang}.json`);
  const dict = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const missing = sorted.filter((k) => !(k in dict));
  console.log(`${lang} : ${missing.length} manquant(s)`);
}
