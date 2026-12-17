// LE FILTRE ET LES CATÉGORIES DU PANNEAU « TEMPLATES » (repris de School IA, themesModeles.js), sans React : testés seuls.
// - Filtre à la frappe, insensible aux majuscules ET aux accents, sur le nom et la description.
// - Regroupement par catégorie : ordre alphabétique, « Autres » (catégorie vide) en dernier ; dans un groupe, l'ordre
//   reçu du serveur est conservé ; « avis » et « Avis » font un seul groupe (la première écriture rencontrée).

export const OTHERS = 'Autres';

/** Les catégories proposées d'office (celles des courriels créés par défaut). */
export const DEFAULT_THEMES = ['Avis', 'Bienvenue', 'Commandes', 'Fidélité', 'Panier et paiement'];

/** « Fidélité » → « fidelite » : minuscules, sans accents ni espaces superflus. */
export const normalize = (text) => String(text ?? '')
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .toLowerCase()
  .replace(/\s+/g, ' ')
  .trim();

/** Garde les modèles dont un des champs contient la saisie (vide = tout). */
export const filterTemplates = (templates, query, fields = ['name', 'description']) => {
  const wanted = normalize(query);
  if (!wanted) return templates;
  return templates.filter((t) => fields.some((f) => normalize(t?.[f]).includes(wanted)));
};

const themeOf = (t) => (t?.theme ?? '').trim() || OTHERS;
const compare = (a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' });

/** [{ theme, templates }] : catégories triées, « Autres » en dernier, aucun groupe vide. */
export const groupByTheme = (templates) => {
  const groups = new Map();
  const spelling = new Map();
  templates.forEach((t) => {
    let theme = themeOf(t);
    if (normalize(theme) === normalize(OTHERS)) theme = OTHERS;
    const key = normalize(theme);
    if (!spelling.has(key)) spelling.set(key, theme);
    theme = spelling.get(key);
    if (!groups.has(theme)) groups.set(theme, []);
    groups.get(theme).push(t);
  });
  return [...groups.keys()]
    .sort((a, b) => {
      if (a === OTHERS) return b === OTHERS ? 0 : 1;
      if (b === OTHERS) return -1;
      return compare(a, b);
    })
    .map((theme) => ({ theme, templates: groups.get(theme) }));
};

/** Les catégories existantes (sans doublon, triées) plus celles de départ : les propositions du champ « Catégorie ». */
export const knownThemes = (templates, initial = DEFAULT_THEMES) => {
  const seen = new Map();
  [...initial, ...(templates ?? []).map((t) => (t?.theme ?? '').trim())]
    .filter(Boolean)
    .forEach((t) => { if (!seen.has(normalize(t))) seen.set(normalize(t), t); });
  return [...seen.values()].sort(compare);
};

/**
 * Dans la Messagerie, LA SALUTATION EST AJOUTÉE PAR LE SERVEUR (« Bonjour Camille, ») : un modèle qui commence par
 * « Bonjour {{prenom}}, » la doublerait. Ce premier paragraphe de salutation est retiré quand on applique le modèle.
 */
export const withoutGreeting = (body) => {
  const text = String(body ?? '').replace(/\r\n/g, '\n');
  const match = text.match(/^\s*(bonjour|bonsoir|cher|chère|madame|monsieur)\b[^\n]{0,60}[,!]?\s*\n+/i);
  if (!match || match[0].replace(/\s+$/, '').length > 70) return text;
  return text.slice(match[0].length).replace(/^\n+/, '');
};
