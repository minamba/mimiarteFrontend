// Onglet « Échelle » de l'admin Tarifs : fonctions PURES (aucun appel réseau), testées par banc/front/banc.mjs.
// Les contrôles ici ne servent qu'à prévenir AVANT l'envoi ; le serveur reste seul juge (mêmes règles, refus 422).

export const FINITIONS = [
  { code: 'papier-encadre', label: 'Papier encadré' },
  { code: 'toile-nue', label: 'Toile sans cadre' },
  { code: 'toile-cadre', label: 'Toile cadre flottant' },
];

export const PROPORTIONS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '2:1'];

const surface = (r) => r.widthCm * r.heightCm;

/** Lignes groupées par proportion puis finition, rangées par surface croissante. */
export function grouper(rows) {
  const out = {};
  for (const r of rows) {
    out[r.ratio] ??= {};
    (out[r.ratio][r.finish] ??= []).push(r);
  }
  for (const ratio of Object.keys(out))
    for (const f of Object.keys(out[ratio])) out[ratio][f].sort((a, b) => surface(a) - surface(b));
  return out;
}

/** Avertissements pour un nouveau prix (mêmes règles que le serveur) ; tableau vide = rien à signaler. */
export function verifier(row, prix, rows) {
  const msgs = [];
  if (!Number.isInteger(prix) || prix <= 0 || prix % 10 !== 9) msgs.push(`${prix} € ne finit pas par 9.`);
  if (row.floor != null && prix < row.floor)
    msgs.push(`Sous la marge minimale (${Math.round(row.minRate * 100)} %) : plancher ${row.floor} €.`);
  const famille = rows.filter((r) => r.ratio === row.ratio && r.finish === row.finish && r.id !== row.id);
  const plusPetit = famille.filter((r) => surface(r) < surface(row)).sort((a, b) => surface(b) - surface(a))[0];
  const plusGrand = famille.filter((r) => surface(r) > surface(row)).sort((a, b) => surface(a) - surface(b))[0];
  if (plusPetit && prix <= plusPetit.price) msgs.push(`Pas plus cher que ${plusPetit.size} (${plusPetit.price} €).`);
  if (plusGrand && prix >= plusGrand.price) msgs.push(`Pas moins cher que ${plusGrand.size} (${plusGrand.price} €).`);
  const jumelle = rows.find((r) => r.ratio === row.ratio && r.size === row.size &&
    r.finish === (row.finish === 'toile-cadre' ? 'toile-nue' : row.finish === 'toile-nue' ? 'toile-cadre' : ''));
  if (jumelle && row.finish === 'toile-cadre' && prix <= jumelle.price) msgs.push(`Pas plus cher que la toile sans cadre (${jumelle.price} €).`);
  if (jumelle && row.finish === 'toile-nue' && prix >= jumelle.price) msgs.push(`Pas moins cher que la toile encadrée (${jumelle.price} €).`);
  return msgs;
}

/** « 61,0 % » ; tiret si inconnu. */
export const pourcent = (x) => (x == null ? '–' : `${(x * 100).toFixed(1).replace('.', ',')} %`);
