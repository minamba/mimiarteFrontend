// Fonctions pures de l'onglet Réseaux (testées seules). Le serveur refait TOUS les contrôles.

// Barre d'icônes : Facebook, Instagram, X, YouTube, TikTok, puis Planning (Min's, 22/12/2026 19:33).
export const NETWORKS = [
  { key: 'facebook', name: 'Facebook', short: 'FB', color: '#1877F2' },
  { key: 'instagram', name: 'Instagram', short: 'IG', color: '#C13584' },
  { key: 'x', name: 'X', short: 'X', color: '#111111' },
  { key: 'youtube', name: 'YouTube', short: 'YT', color: '#FF0000' },
  { key: 'tiktok', name: 'TikTok', short: 'TT', color: '#25F4EE' },
];
export const networkInfo = (key) => NETWORKS.find((n) => n.key === key) || { key, name: key, short: key, color: '#888' };

// Liste « Format » (capture 19:32) et formats acceptés par réseau (identiques à SocialNetworks.cs).
export const KINDS = [
  { value: 'Post', label: 'Post' },
  { value: 'Reel', label: 'Reel' },
  { value: 'Carousel', label: 'Carrousel' },
  { value: 'Story', label: 'Story' },
  { value: 'Video', label: 'Vidéo' },
  { value: 'Tweet', label: 'Tweet' },
  { value: 'Short', label: 'Short' },
];
export const KINDS_BY_NETWORK = {
  facebook: ['Post', 'Reel', 'Video', 'Story'],
  instagram: ['Post', 'Reel', 'Carousel', 'Story'],
  x: ['Tweet', 'Video'],
  youtube: ['Short', 'Video'],
  tiktok: ['Video'],
};
export const kindsFor = (network) => KINDS.filter((k) => (KINDS_BY_NETWORK[network] || []).includes(k.value));
export const kindLabel = (v) => (KINDS.find((k) => k.value === v) || { label: v }).label;

// États : codes du serveur -> libellés de Min's et couleur.
export const STATUSES = {
  Brouillon: { label: 'Idée', color: '#8E8E93' },
  AValider: { label: 'Prévu', color: '#E0A100' },
  ValideParMins: { label: 'Prêt', color: '#2E86C1' },
  Programme: { label: 'Programmé', color: '#7D3C98' },
  PublicationEnCours: { label: 'Publication en cours', color: '#7D3C98' },
  Publie: { label: 'Publié', color: '#1E8449' },
  Annule: { label: 'Annulé', color: '#5D6D7E' },
  Echec: { label: 'Échec', color: '#C0392B' },
};
// Boutons d'état de la fiche (capture 19:33) ; Programmé et Échec affichés seulement quand ils s'appliquent.
export const STATUS_BUTTONS = ['Brouillon', 'AValider', 'ValideParMins', 'Publie', 'Annule'];
export const statusLabel = (code) => (STATUSES[code] ? STATUSES[code].label : code);
export const statusColor = (code) => (STATUSES[code] ? STATUSES[code].color : '#888');

export const MAX_CAPTION = 2200;
export const MAX_HASHTAGS = 30;

export const countHashtags = (text) =>
  (text || '').split(/\s+/).filter((w) => w.length > 1 && w.startsWith('#')).length;

export const fullCaption = (caption, hashtags) => {
  const c = (caption || '').trimEnd();
  const h = (hashtags || '').trim();
  if (!h) return c;
  return c ? `${c}\n\n${h}` : h;
};

export const checkCaption = (caption, hashtags) => {
  const full = fullCaption(caption, hashtags);
  const tags = countHashtags(full);
  return { length: full.length, hashtags: tags, ok: full.length <= MAX_CAPTION && tags <= MAX_HASHTAGS };
};

// Une URL par ligne -> liste nettoyée.
export const parseMediaUrls = (text) => (text || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);

const nf = new Intl.NumberFormat('fr-FR');
export const formatCount = (n) => (n === null || n === undefined ? '—' : nf.format(n));
// Durée moyenne de visionnage (ms) -> « 7,4 s ».
export const formatWatch = (ms) => (ms === null || ms === undefined ? '—' : `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`);
export const formatRate = (r) => (r === null || r === undefined ? '—' : `${nf.format(r)} %`);

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

// « 2026-12-12T12:30 » (heure de Paris renvoyée par le serveur) -> « samedi 12 décembre 2026 à 12h30 ».
export const formatParisLong = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso || '');
  if (!m) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return `${JOURS[d.getUTCDay()]} ${+m[3]} ${MOIS[+m[2] - 1]} ${m[1]} à ${m[4]}h${m[5]}`;
};
export const formatParis = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]} ${m[4]}:${m[5]}` : '';
};
export const monthTitle = (y, m) => `${MOIS[m][0].toUpperCase()}${MOIS[m].slice(1)} ${y}`;

// Jours en « AAAA-MM-JJ » (calendrier de Paris, sans fuseau : calculs en UTC pur).
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const parseDay = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
export const addDays = (key, n) => { const d = parseDay(key); d.setUTCDate(d.getUTCDate() + n); return dayKey(d); };
// Lundi de la semaine du jour.
export const mondayOf = (key) => { const d = parseDay(key); return addDays(key, -((d.getUTCDay() + 6) % 7)); };

// Grille du mois : semaines complètes du lundi au dimanche (6 lignes au plus).
export const monthGrid = (y, m) => {
  const first = dayKey(new Date(Date.UTC(y, m, 1)));
  let cur = mondayOf(first);
  const weeks = [];
  do {
    const w = [];
    for (let i = 0; i < 7; i += 1) { w.push({ key: cur, inMonth: parseDay(cur).getUTCMonth() === m }); cur = addDays(cur, 1); }
    weeks.push(w);
  } while (parseDay(cur).getUTCMonth() === m);
  return weeks;
};
export const weekDays = (key) => { const mon = mondayOf(key); return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(mon, i)); };

// Filtres du planning (réseau, état, étiquette) puis regroupement par jour, triés par heure.
export const filterPosts = (posts, { network = 'all', status = 'all', label = 'all' } = {}) =>
  (posts || []).filter((p) => (network === 'all' || p.network === network)
    && (status === 'all' || p.status === status) && (label === 'all' || (p.label || '') === label));

export const postsByDay = (posts) => {
  const g = {};
  (posts || []).forEach((p) => { const k = (p.scheduledAtParis || '').slice(0, 10); (g[k] = g[k] || []).push(p); });
  Object.values(g).forEach((l) => l.sort((a, b) => (a.scheduledAtParis < b.scheduledAtParis ? -1 : 1)));
  return g;
};

// Glisser-déposer : même heure, autre jour.
export const movedTo = (scheduledAtParis, newDayKey) => `${newDayKey}T${(scheduledAtParis || 'T12:00').slice(11, 16) || '12:00'}`;

// Formulaire <-> corps envoyé au serveur.
export const emptyForm = (dayKeyValue, network = 'instagram') => ({
  title: '', date: dayKeyValue, time: '12:00', network, kind: (KINDS_BY_NETWORK[network] || ['Post'])[0],
  status: 'Brouillon', owner: '', reference: '', permalink: '', igMediaId: '', mediaUrls: '', caption: '',
  hashtags: '', notes: '', artworkId: '', label: '',
});
export const formFromPost = (p) => ({
  title: p.title || '', date: (p.scheduledAtParis || '').slice(0, 10), time: (p.scheduledAtParis || '').slice(11, 16),
  network: p.network, kind: p.kind, status: p.status, owner: p.owner || '', reference: p.reference || '',
  permalink: p.permalink || '', igMediaId: p.igMediaId || '', mediaUrls: (p.mediaUrls || []).join('\n'),
  caption: p.caption || '', hashtags: p.hashtags || '', notes: p.notes || '',
  artworkId: p.artworkId ? String(p.artworkId) : '', label: p.label || '',
});
export const bodyFromForm = (f) => ({
  title: f.title, scheduledAtParis: `${f.date}T${f.time || '12:00'}:00`, network: f.network, kind: f.kind,
  owner: f.owner || null, reference: f.reference || null, mediaUrls: parseMediaUrls(f.mediaUrls),
  caption: f.caption, hashtags: f.hashtags, notes: f.notes || null,
  artworkId: f.artworkId ? Number(f.artworkId) : null, label: f.label || null,
  status: f.status === 'AValider' ? 'AValider' : 'Brouillon',
});

// Champs de l'empreinte validée par Min's (ContentHash du back) : l'heure et le titre n'en font pas partie.
const HASHED = ['network', 'kind', 'artworkId', 'mediaUrls', 'caption', 'hashtags'];
// Vrai si la fiche porte des modifications NON enregistrées du contenu : « Prêt » validerait alors autre chose
// que ce qui est affiché (le serveur valide la version enregistrée, celle de post.contentHash).
export const unsavedContent = (f, post) => {
  if (!post) return false;
  const a = bodyFromForm(f); const b = bodyFromForm(formFromPost(post));
  return HASHED.some((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
};

// Tableau des publications du réseau, triable.
export const sortMedia = (rows, key, dir = 'desc') => {
  const v = (r) => (key === 'timestamp' ? (r.timestamp || '') : (r[key] === null || r[key] === undefined ? -1 : r[key]));
  return [...(rows || [])].sort((a, b) => {
    const x = v(a); const y = v(b);
    if (x === y) return 0;
    return (x < y ? -1 : 1) * (dir === 'asc' ? 1 : -1);
  });
};
export const mediaKind = (m) => {
  if (m.productType === 'STORY') return 'Story';
  if (m.productType === 'REELS') return 'Reel';
  if (m.mediaType === 'CAROUSEL_ALBUM') return 'Carrousel';
  return 'Post';
};

// « En direct · il y a N s ».
export const ageSeconds = (fetchedAtUtc, nowMs = Date.now()) =>
  (fetchedAtUtc ? Math.max(0, Math.round((nowMs - Date.parse(fetchedAtUtc)) / 1000)) : null);

// Courbe des abonnés : points SVG (largeur w, hauteur h).
export const chartPoints = (points, w = 600, h = 160) => {
  if (!points || points.length === 0) return '';
  const vals = points.map((p) => p.followers);
  const min = Math.min(...vals); const max = Math.max(...vals);
  const span = max - min || 1;
  return points.map((p, i) => {
    const x = points.length === 1 ? w / 2 : (i * w) / (points.length - 1);
    const y = h - ((p.followers - min) / span) * (h - 10) - 5;
    return `${Math.round(x)},${Math.round(y)}`;
  }).join(' ');
};

// Modèle CSV proposé au téléchargement (colonnes de Min's).
export const CSV_HEADER = "date;heure;réseau;type;titre;légende;hashtags;URL du média;référence de l'œuvre;étiquette;état";

export const apiError = (e) =>
  (e && e.response && e.response.data && e.response.data.message) || (e && e.message) || 'Erreur inconnue.';
