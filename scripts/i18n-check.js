// Vérifie un dictionnaire : node scripts/i18n-check.js de
// Toutes les clés de src/locales/_keys.json présentes, aucune vide, mêmes {variables} que le français.
const fs = require('fs');
const path = require('path');

const lang = process.argv[2];
const dir = path.join(__dirname, '..', 'src', 'locales');
const keys = JSON.parse(fs.readFileSync(path.join(dir, '_keys.json'), 'utf8'));
let dict;
try { dict = JSON.parse(fs.readFileSync(path.join(dir, `${lang}.json`), 'utf8')); } catch (e) { console.error(`JSON invalide : ${e.message}`); process.exit(1); }
const vars = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');
const problems = [];
for (const k of keys) {
  if (!(k in dict)) problems.push(`MANQUANT : ${k}`);
  else if (typeof dict[k] !== 'string' || !dict[k].trim()) problems.push(`VIDE : ${k}`);
  else if (vars(k) !== vars(dict[k])) problems.push(`VARIABLES différentes : ${k}  →  ${dict[k]}`);
}
const extra = Object.keys(dict).filter((k) => !keys.includes(k));
console.log(`${lang} : ${keys.length - problems.filter((p) => p.startsWith('MANQUANT')).length}/${keys.length} traduits, ${problems.length} problème(s), ${extra.length} clé(s) en trop`);
problems.slice(0, 40).forEach((p) => console.log(p));
process.exit(problems.length ? 1 : 0);
