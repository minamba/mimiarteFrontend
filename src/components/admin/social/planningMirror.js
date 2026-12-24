// Planning AUTOMATIQUE (image de docs/instagram/planning.json envoyée par l'équipe à chaque changement) :
// une mini card par réseau (IG, FB), chacune avec son état propre et la mention de sa story. Lecture seule.
// Min's, Telegram 24/12/2026 17:02 : « je veux des mini card pour chaque reseaux comme la on a pour ig, je veux un avec FB ».
import { STATUSES, networkInfo } from './socialFormat';

// Couleurs des fiches du planning, plus « Non prévu » (pas sur ce réseau). « Publication en cours » a sa propre couleur :
// chaque état doit se distinguer au premier coup d'œil (la légende du calendrier est tirée de cette table).
export const MIRROR_STATES = {
  AValider: STATUSES.AValider,
  Programme: STATUSES.Programme,
  PublicationEnCours: { ...STATUSES.PublicationEnCours, color: '#2E86C1' },
  Publie: STATUSES.Publie,
  Annule: STATUSES.Annule,
  Echec: STATUSES.Echec,
  NonPrevu: { label: 'Non prévu', color: '#C8C8CC' },
};
export const mirrorStateLabel = (code) => (MIRROR_STATES[code] ? MIRROR_STATES[code].label : code);
export const mirrorStateColor = (code) => (MIRROR_STATES[code] ? MIRROR_STATES[code].color : '#888');

const STORY = {
  Programme: 'story prévue',
  PublicationEnCours: 'story en cours',
  Publie: 'story publiée',
  Annule: 'story annulée',
  Echec: 'story en échec',
  SansStory: 'sans story',
};
// Mention discrète sous la card ; rien pour un réseau non prévu.
export const storyMention = (story) => (story && STORY[story.state]) || '';
export const storyFailed = (story) => !!story && story.state === 'Echec';

const KIND = { Reel: 'Reel', Carousel: 'Carrousel', Post: 'Post', Story: 'Story' };
export const mirrorKindLabel = (k) => KIND[k] || k;

// Ordre fixe des cards dans une publication : Instagram puis Facebook.
const ORDER = ['instagram', 'facebook'];

// Une card par réseau et par publication, prête à filtrer et à afficher.
export const mirrorCards = (items) => (items || []).flatMap((it) => [...(it.channels || [])]
  .sort((a, b) => ORDER.indexOf(a.network) - ORDER.indexOf(b.network))
  .map((c) => ({
    key: `${it.id}-${c.network}`, itemId: it.id, day: (it.scheduledAtParis || '').slice(0, 10),
    time: (it.scheduledAtParis || '').slice(11, 16), at: it.scheduledAtParis || '', kind: it.kind,
    title: it.title || it.reference || 'Sans titre', reference: it.reference || null,
    network: c.network, short: networkInfo(c.network).short, state: c.state, detail: c.detail || null,
    mediaId: c.mediaId || null, link: safeLink(c.link), story: c.story || null,
  })));

// Filtres de la barre (réseau, état) : mêmes listes que les fiches ; « Non prévu » masqué par un filtre d'état.
const STATUS_TO_MIRROR = { AValider: 'AValider', Programme: 'Programme', PublicationEnCours: 'PublicationEnCours', Publie: 'Publie', Annule: 'Annule', Echec: 'Echec' };
export const filterCards = (cards, { network = 'all', status = 'all' } = {}) => (cards || []).filter((c) =>
  (network === 'all' || c.network === network) && (status === 'all' || c.state === STATUS_TO_MIRROR[status]));

// Regroupement par jour puis par publication (les cards IG et FB d'une même publication restent côte à côte).
export const cardsByDay = (cards) => {
  const g = {};
  [...(cards || [])].sort((a, b) => (a.at === b.at ? ORDER.indexOf(a.network) - ORDER.indexOf(b.network) : (a.at < b.at ? -1 : 1)))
    .forEach((c) => {
      const day = (g[c.day] = g[c.day] || []);
      let pub = day.find((p) => p.itemId === c.itemId);
      if (!pub) { pub = { itemId: c.itemId, time: c.time, title: c.title, kind: c.kind, cards: [] }; day.push(pub); }
      pub.cards.push(c);
    });
  return g;
};

// Seuls les liens https Instagram ou Facebook deviennent cliquables (le serveur refuse déjà les autres).
const HOSTS = ['www.instagram.com', 'instagram.com', 'www.facebook.com', 'facebook.com'];
export const safeLink = (link) => {
  try {
    const u = new URL(link);
    return u.protocol === 'https:' && !u.port && !u.username && HOSTS.includes(u.hostname) ? u.href : null;
  } catch (e) { return null; }
};

// Infobulle d'une card : état, détail exact (message d'erreur), id, story.
export const cardTitle = (c) => [
  `${networkInfo(c.network).name} · ${mirrorStateLabel(c.state)}`,
  c.detail, c.mediaId ? `id ${c.mediaId}` : null, storyMention(c.story) || null,
  c.story && c.story.detail ? `story : ${c.story.detail}` : null,
].filter(Boolean).join('\n');

// « synchronisé le 24/12 à 18h42 » (heure de Paris), à partir de l'heure UTC de réception.
export const syncedLabel = (receivedAtUtc) => {
  if (!receivedAtUtc) return 'jamais synchronisé';
  const d = new Date(receivedAtUtc);
  if (Number.isNaN(d.getTime())) return '';
  const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(d).reduce((o, x) => ({ ...o, [x.type]: x.value }), {});
  return `synchronisé le ${p.day}/${p.month} à ${p.hour}h${p.minute}`;
};
