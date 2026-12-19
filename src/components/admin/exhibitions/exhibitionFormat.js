// Libellés et règles d'affichage des expositions (admin). Pures, testées dans exhibitions.test.js.

export const STATUS_LABELS = { Draft: 'Brouillon', Published: 'Publiée', Withdrawn: 'Retirée' };
export const statusLabel = (status) => STATUS_LABELS[status] ?? status ?? '—';
export const statusTag = (status) => (status === 'Published' ? 'tag--online' : status === 'Withdrawn' ? 'tag--danger' : 'tag--draft');

export const SCENE_LABELS = { Procedural: 'Procédurale', Glb: 'GLB' };
export const sceneLabel = (kind) => SCENE_LABELS[kind] ?? kind ?? '—';

// Titre dans la langue voulue (français par défaut), sinon le code.
export const exhibitionTitle = (exhibition, lang = 'fr') =>
  exhibition?.title?.[lang] || exhibition?.title?.fr || exhibition?.code || '—';

export const collectionLabel = (c) => (c ? c.name || c.slug || `Collection ${c.collectionId}` : '—');

// Exposition effective d'une collection (réponse de GET api/admin/exhibitions).
export const effectiveExhibition = (row, exhibitions = []) => {
  if (row.exhibition === 'chosen') {
    const chosen = exhibitions.find((e) => e.id === row.exhibitionId) ?? exhibitions.find((e) => e.code === row.code);
    return `Choisie : ${exhibitionTitle(chosen) === '—' ? row.code : `${exhibitionTitle(chosen)} (${chosen.code})`}`;
  }
  if (row.exhibition === 'dedicated') return `Dédiée : ${row.code}`;
  if (row.exhibition === 'default') {
    const def = exhibitions.find((e) => e.isDefault) ?? exhibitions.find((e) => e.code === row.code);
    return `Par défaut : ${exhibitionTitle(def) === '—' ? row.code : exhibitionTitle(def)}`;
  }
  return 'Aucune';
};

// Libellé d'une exposition dans la liste de choix d'une collection : son titre seul (demande de Min's).
export const exhibitionOption = (e) => exhibitionTitle(e);

// « Explorer » d'une collection : l'exposition publique si le public la voit ; sinon l'APERÇU de l'exposition choisie
// (à défaut, celle par défaut, sinon la première), avec les œuvres de la collection si elle en a assez.
// null : aucune exposition n'existe.
export const exploreTarget = (row, exhibitions = []) => {
  if (row.exhibition !== 'none' && row.slug) {
    return { href: `/expositions/${row.slug}`, title: 'Entrer dans l’exposition telle que la voit le public (nouvel onglet)' };
  }
  const id = row.chosenExhibitionId ?? exhibitions.find((e) => e.isDefault)?.id ?? exhibitions[0]?.id;
  if (id == null) return null;
  return {
    href: `/apercu-exposition/${id}?collection=${row.collectionId}`,
    title: 'Pas encore visible du public : ouvre l’aperçu de l’exposition (nouvel onglet)',
  };
};

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const formatDate = (iso) => (iso ? dateFmt.format(new Date(iso)) : '—');

// Réglages : seuls les paramètres à liste fermée et l'œuvre signature sont proposés ;
// « unavailable » (ex. frame, sans liste dans le JSON) n'est jamais affiché, le serveur le refuserait.
export const editableParameters = (parameters = []) =>
  parameters.filter((p) => (p.kind === 'list' && (p.allowed ?? []).length > 0) || p.kind === 'artwork');

// Valeur d'une liste → texte du <select> (3500 et "3500" se distinguent par le type d'origine retrouvé à l'envoi).
export const optionKey = (value) => (value === null || value === undefined ? '' : String(value));

export const defaultText = (p) => {
  if (p.kind === 'artwork') return 'Par défaut (première œuvre de la collection)';
  return p.default === null || p.default === undefined ? 'Par défaut' : `Par défaut (${p.default})`;
};

// Formulaire (texte par clé) → objet envoyé au serveur : valeurs d'origine de la liste (nombre ou texte),
// clés vides omises (= valeur par défaut du JSON). Aucune valeur hors liste ne peut partir.
// artworks = null : liste des œuvres en cours de chargement ou en échec → l'œuvre signature ENREGISTRÉE (saved) est
// renvoyée telle quelle (le PUT remplace tous les réglages : sans cela, elle serait effacée sans prévenir).
export const toSettings = (form, parameters, artworks = [], saved = null) => {
  const out = {};
  editableParameters(parameters).forEach((p) => {
    if (p.kind === 'artwork' && artworks === null) {
      const kept = saved?.[p.key];
      if (kept !== undefined && kept !== null && kept !== '') out[p.key] = kept;
      return;
    }
    const key = form[p.key];
    if (key === '' || key === undefined || key === null) return;
    if (p.kind === 'artwork') {
      const art = artworks.find((a) => String(a.id) === String(key));
      if (art) out[p.key] = art.id;
      return;
    }
    const found = (p.allowed ?? []).find((v) => optionKey(v) === String(key));
    if (found !== undefined) out[p.key] = found;
  });
  return out;
};

export const ARTWORKS_UNAVAILABLE = 'Liste des œuvres indisponible : l’œuvre signature enregistrée est conservée.';

// Réglages enregistrés → formulaire (texte par clé ; vide = par défaut).
export const toForm = (settings, parameters) => {
  const form = {};
  editableParameters(parameters).forEach((p) => { form[p.key] = optionKey(settings?.[p.key]); });
  return form;
};

// Contrôle de l'import côté navigateur (le serveur revérifie tout).
export const checkImportFile = (file, maxBytes) => {
  if (!file) return 'Choisissez un fichier .json.';
  if (!/\.json$/i.test(file.name ?? '')) return 'Le fichier doit être un .json.';
  if (file.size > maxBytes) return `Fichier trop lourd (${Math.ceil(file.size / 1024)} Ko) : 1 Mo au plus.`;
  return null;
};
