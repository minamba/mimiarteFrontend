// Outils communs à Admin · Promotions et Admin · Codes promo : dates, montants, corps envoyés au serveur, statuts.
// Le serveur refait tous les contrôles ; ceux d'ici évitent seulement un aller-retour pour une erreur évidente.

// Langues du site (Mimiarte.Domain.Translations.SiteLanguages) : le français est obligatoire, les autres facultatives
// (vide = le français s'affiche dans cette langue).
export const OTHER_LANGS = [['en', 'anglais'], ['de', 'allemand'], ['es', 'espagnol'], ['it', 'italien'], ['ar', 'arabe'], ['zh', 'chinois']];
export const SITE_LANGS = [['fr', 'français'], ...OTHER_LANGS];
export const BANNER_MAX = 140;

// Dates : saisies en heure locale (datetime-local), envoyées en UTC.
export const toInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const toUtc = (local) => (local ? new Date(local).toISOString() : null);
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : null);
export const euros = (v) => (v == null ? '—' : `${Number(v).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);
export const parseNumber = (v) => Number(String(v ?? '').replace(',', '.').trim()) || 0;
export const discountLabel = (kind, value) => (kind === 'percent' ? `−${String(value).replace('.', ',')} %` : `−${euros(value)}`);

// Texte du bandeau, construit automatiquement (même règle que le serveur, qui le traduit dans chaque langue du site).
// catalog = useCatalog() : collections [{ key, label }], tableaux [{ key, label, hint (= collection) }].
export const autoBannerText = (o, catalog) => {
  const d = discountLabel(o.kind, o.value);
  const keys = (o.targetKeys ?? []).map(String);
  const name = (list, k) => list.find((x) => x.key === k);
  if (o.target === 'site') return `${d} sur tout le site`;
  if (o.target === 'collections') {
    const names = keys.map((k) => name(catalog.collections, k)?.label).filter(Boolean);
    if (names.length === 1) return `${d} sur toute la collection ${names[0]}`;
    if (names.length > 1) return `${d} sur les collections ${names.join(', ')}`;
  }
  if (o.target === 'artworks') {
    const works = keys.map((k) => name(catalog.artworks, k)).filter(Boolean);
    if (works.length === 1) {
      return works[0].hint ? `${d} sur le tableau « ${works[0].label} » de la collection ${works[0].hint}` : `${d} sur le tableau « ${works[0].label} »`;
    }
    if (works.length > 1 && works.length <= 3) return `${d} sur les tableaux ${works.map((w) => `« ${w.label} »`).join(', ')}`;
  }
  return `${d} sur une sélection de tableaux`;
};

// « du 24/12 au 31/12 » ; dates absentes : « dès maintenant », « sans fin ».
export const periodLabel = (start, end) => {
  const s = fmtDate(start);
  const e = fmtDate(end);
  if (!s && !e) return 'Sans limite de dates';
  return `${s ? `Du ${s}` : 'Dès maintenant'} ${e ? `au ${e}` : '· sans fin'}`;
};

// Textes par langue : seuls les textes remplis sont envoyés (les autres langues reprennent le français).
export const cleanTexts = (texts) => Object.fromEntries(Object.entries(texts ?? {})
  .map(([l, v]) => [l, String(v ?? '').trim()]).filter(([, v]) => v));

// ------------------------------------------------------------------ promotions (offres)

export const OFFER_TARGETS = [['collections', 'Collections'], ['artworks', 'Tableaux']];
// Anciennes cibles (le serveur les accepte toujours) : affichées telles quelles, à remplacer pour enregistrer.
export const LEGACY_TARGETS = { site: 'Tout le site', supports: 'Un support', sizes: 'Des formats' };

export const emptyOffer = () => ({
  id: null, name: '', mention: '', mentions: {}, kind: 'percent', value: '', target: 'collections', targetKeys: [],
  startsAt: '', endsAt: '', enabled: true, showCountdown: false, showInBanner: true, bannerTexts: { fr: '' },
});

export const offerToForm = (o) => ({
  id: o.id, name: o.name ?? '', mention: o.mention ?? '', mentions: { ...(o.mentions ?? {}) }, kind: o.kind ?? 'percent',
  value: o.value == null ? '' : String(o.value), target: o.target ?? 'collections', targetKeys: (o.targetKeys ?? []).map(String),
  startsAt: toInput(o.startsAtUtc), endsAt: toInput(o.endsAtUtc), enabled: Boolean(o.enabled), showCountdown: Boolean(o.showCountdown),
  showInBanner: o.showInBanner ?? true, bannerTexts: { fr: '', ...(o.bannerTexts ?? {}) },
});

// Corps de PromoOfferBody (contrat du 24/12/2026 : + bannerTexts, showInBanner ; cible collections | artworks).
export const offerBody = (f) => {
  const mentions = Object.fromEntries(OTHER_LANGS.map(([l]) => [l, String(f.mentions?.[l] ?? '').trim()]));
  return {
    name: String(f.name ?? '').trim(), mention: String(f.mention ?? '').trim(), mentions, kind: f.kind, value: parseNumber(f.value),
    target: f.target, targetKeys: (f.targetKeys ?? []).map(String), startsAtUtc: toUtc(f.startsAt), endsAtUtc: toUtc(f.endsAt),
    enabled: Boolean(f.enabled), showCountdown: Boolean(f.showCountdown && f.endsAt),
    showInBanner: Boolean(f.showInBanner), bannerTexts: cleanTexts(f.bannerTexts),
  };
};

// Problème évident avant l'envoi (null : rien à signaler).
export const offerProblem = (f) => {
  if (!String(f.name ?? '').trim()) return 'Indiquez le nom de la promotion.';
  const v = parseNumber(f.value);
  if (v <= 0) return 'Indiquez une réduction supérieure à zéro.';
  if (f.kind === 'percent' && v > 90) return 'La réduction ne peut pas dépasser 90 %.';
  if (!OFFER_TARGETS.some(([k]) => k === f.target)) return 'Choisissez des collections ou des tableaux.';
  if (!f.targetKeys?.length) return f.target === 'collections' ? 'Choisissez au moins une collection.' : 'Choisissez au moins un tableau.';
  if (f.startsAt && f.endsAt && new Date(f.endsAt) <= new Date(f.startsAt)) return 'La fin doit être après le début.';
  if (!String(f.mention ?? '').trim()) return 'Indiquez la mention affichée près du prix.';
  const tooLong = Object.entries(f.bannerTexts ?? {}).find(([, t]) => String(t ?? '').trim().length > BANNER_MAX);
  if (tooLong) return `Texte du bandeau (${tooLong[0]}) : ${BANNER_MAX} caractères au plus.`;
  return null;
};

// Statut affiché : active (en vigueur), programmée, terminée, désactivée.
export const OFFER_STATUS = {
  active: ['Active', 'tag--online'], scheduled: ['Programmée', 'tag--gold'], ended: ['Terminée', 'tag--draft'], off: ['Désactivée', 'tag--draft'],
};
export const offerStatus = (o, activeNow, now = Date.now()) => {
  const end = o.endsAtUtc ? Date.parse(o.endsAtUtc) : null;
  const start = o.startsAtUtc ? Date.parse(o.startsAtUtc) : null;
  if (end != null && end <= now) return 'ended';
  if (!o.enabled) return 'off';
  if (activeNow) return 'active';
  if (start != null && start > now) return 'scheduled';
  return activeNow === undefined ? 'active' : 'off';
};

// ------------------------------------------------------------------ codes promo

export const CODE_SCOPES = [['site', 'Tout le site'], ['collections', 'Collections'], ['artworks', 'Tableaux'], ['customers', 'Clients']];
export const CODE_STATUS = {
  active: ['Actif', 'tag--online'], scheduled: ['Programmé', 'tag--gold'], expired: ['Expiré', 'tag--draft'],
  disabled: ['Désactivé', 'tag--draft'], exhausted: ['Épuisé', 'tag--danger'],
};
export const REDEMPTION_STATUS = { reserved: 'Réservé (paiement en cours)', used: 'Utilisé', released: 'Libéré (non payé)' };

// Code saisi : majuscules, lettres sans accents, chiffres, « - » et « _ » seulement.
export const normalizeCode = (v) => String(v ?? '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Z0-9_-]/g, '').slice(0, 30);

export const emptyCode = () => ({
  id: null, code: '', description: '', kind: 'percent', value: '', scope: 'site', targetKeys: [], stackable: false,
  firstOrderOnly: false, maxUses: '', startsAt: '', endsAt: '', enabled: true, showInBanner: false, bannerLangs: [], unlimitedPerPerson: false,
});

export const codeToForm = (c) => ({
  id: c.id, code: c.code ?? '', description: c.description ?? '', kind: c.kind ?? 'percent', value: c.value == null ? '' : String(c.value),
  scope: c.scope ?? 'site', targetKeys: (c.targetKeys ?? []).map(String), stackable: Boolean(c.stackable), firstOrderOnly: Boolean(c.firstOrderOnly),
  maxUses: c.maxUses == null ? '' : String(c.maxUses), startsAt: toInput(c.startsAt), endsAt: toInput(c.endsAt), enabled: Boolean(c.enabled),
  showInBanner: Boolean(c.showInBanner), bannerLangs: [...(c.bannerLangs ?? [])], unlimitedPerPerson: Boolean(c.unlimitedPerPerson),
});

// Corps envoyé à POST / PUT api/admin/promo-codes (mêmes noms que la liste du contrat).
export const codeBody = (f) => {
  const max = String(f.maxUses ?? '').trim();
  return {
    code: normalizeCode(f.code), description: String(f.description ?? '').trim(), kind: f.kind, value: parseNumber(f.value), scope: f.scope,
    targetKeys: f.scope === 'site' ? [] : (f.targetKeys ?? []).map(String), stackable: Boolean(f.stackable),
    firstOrderOnly: Boolean(f.firstOrderOnly), maxUses: max ? Math.max(1, Math.floor(Number(max)) || 1) : null,
    startsAt: toUtc(f.startsAt), endsAt: toUtc(f.endsAt), enabled: Boolean(f.enabled),
    showInBanner: f.scope !== 'customers' && Boolean(f.showInBanner),   // jamais un code réservé à des clients
    bannerLangs: SITE_LANGS.map(([l]) => l).filter((l) => (f.bannerLangs ?? []).includes(l)),   // vide = toutes
    unlimitedPerPerson: Boolean(f.unlimitedPerPerson),
  };
};

// Texte du bandeau d'un code (même règle que le serveur, qui le traduit) : « −10 % sur votre première commande avec le code X ».
export const autoCodeBannerText = (c, catalog) => {
  const code = normalizeCode(c.code) || 'CODE';
  if (c.firstOrderOnly && c.scope === 'site') return `${discountLabel(c.kind, c.value)} sur votre première commande avec le code ${code}`;
  const target = autoBannerText({ kind: c.kind, value: c.value, target: c.scope, targetKeys: c.targetKeys }, catalog);
  return c.firstOrderOnly ? `${target} (première commande) avec le code ${code}` : `${target} avec le code ${code}`;
};

export const codeProblem = (f) => {
  const code = normalizeCode(f.code);
  if (code.length < 3) return 'Le code doit faire au moins 3 caractères (lettres, chiffres, « - » ou « _ »).';
  if (String(f.description ?? '').length > 200) return 'Description : 200 caractères au plus.';
  const v = parseNumber(f.value);
  if (v <= 0) return 'Indiquez une réduction supérieure à zéro.';
  if (f.kind === 'percent' && v > 100) return 'La réduction ne peut pas dépasser 100 %.';
  if (f.scope !== 'site' && !f.targetKeys?.length) {
    return { collections: 'Choisissez au moins une collection.', artworks: 'Choisissez au moins un tableau.', customers: 'Choisissez au moins un client.' }[f.scope];
  }
  const max = String(f.maxUses ?? '').trim();
  if (max && !(Number(max) >= 1 && Number.isInteger(Number(max)))) return 'Nombre maximal d’utilisations : un nombre entier, 1 au moins (vide = illimité).';
  if (f.startsAt && f.endsAt && new Date(f.endsAt) <= new Date(f.startsAt)) return 'La fin doit être après le début.';
  return null;
};

// Erreurs 409 du contrat, en clair.
export const codeErrorCode = (e) => e?.response?.data?.code ?? null;
export const CODE_ERRORS = {
  PROMO_CODE_TAKEN: 'Ce code existe déjà : choisissez-en un autre.',
  PROMO_CODE_USED: 'Ce code a déjà servi à une commande : il ne peut pas être supprimé. Désactivez-le à la place.',
};
