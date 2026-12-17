// Règles d'écran de l'admin · E-mails (repris de School IA), sans React : testées seules.
// La vraie protection est côté serveur (EmailAudienceRules, refus d'une information avec lien de désinscription).

const UNSUBSCRIBE = /\{\{\s*lien_?desinscription\s*\}\}/i;

/** Vrai si un des textes contient {{lien_desinscription}} : la marque d'une offre. */
export const hasUnsubscribeVariable = (...texts) => texts.some((t) => typeof t === 'string' && UNSUBSCRIBE.test(t));

/**
 * Une information (case « Offre » décochée) ne peut pas porter de lien de désinscription : c'est le signe d'une offre,
 * qui doit partir aux seuls inscrits. Retourne le message de blocage, ou null.
 */
export const informationProblem = ({ promotion, subject, title, body, isFullHtml, fullHtml }) =>
  // En HTML complet, c'est le HTML qui part (le texte gardé à côté n'est pas jugé).
  !promotion && (isFullHtml ? hasUnsubscribeVariable(subject, fullHtml) : hasUnsubscribeVariable(subject, title, body))
    ? 'Ce message contient {{lien_desinscription}} : c’est une offre. Cochez « Offre / nouveauté », ou retirez cette variable.'
    : null;

// ---------- Mode « HTML complet » (School IA) : mêmes règles et mêmes messages que le serveur (EmailFullHtmlRules) ----------

/** Environ 200 Ko : au-delà, Gmail coupe le message. */
export const FULL_HTML_MAX = 200000;

export const FULL_HTML_TOO_LONG =
  'Le HTML du courriel dépasse 200 000 caractères (environ 200 Ko) : allégez-le — les images se citent par leur adresse https, pas en base64.';
export const FULL_HTML_EMPTY = 'Collez le HTML du courriel (du <!DOCTYPE html> au </html>), ou décochez « HTML complet ».';
export const FULL_HTML_COMMERCIAL_WITHOUT_UNSUBSCRIBE =
  'Ce courriel commercial en HTML complet ne contient pas {{lien_desinscription}} : ajoutez-le (par exemple <a href="{{lien_desinscription}}">Se désinscrire</a>). Il devient le lien de désinscription propre à chaque client — sans lui, aucune offre ne part.';

/** Le placeholder du champ, identique à School IA. */
export const FULL_HTML_PLACEHOLDER = '<!DOCTYPE html>\n<html lang="fr">\n…\n</html>';

/** {{lien_desinscription}} hors des commentaires HTML (retirés à l'envoi : un lien caché là ne compterait pas). */
export const htmlHasUnsubscribe = (html) =>
  typeof html === 'string' && UNSUBSCRIBE.test(html.replace(/<!--[\s\S]*?-->/g, ''));

/**
 * Pourquoi ce courriel ne peut pas partir en HTML complet, ou null. <commercial> : une offre (diffusion « Offre /
 * nouveauté », automatique commercial) — elle doit porter {{lien_desinscription}} DANS sa maquette.
 */
export const fullHtmlProblem = ({ isFullHtml, fullHtml, commercial }) => {
  if (!isFullHtml) return null;
  if (!(fullHtml ?? '').trim()) return FULL_HTML_EMPTY;
  if (fullHtml.length > FULL_HTML_MAX) return FULL_HTML_TOO_LONG;
  if (commercial && !htmlHasUnsubscribe(fullHtml)) return FULL_HTML_COMMERCIAL_WITHOUT_UNSUBSCRIBE;
  return null;
};

/** LE NOMBRE SUR LE BOUTON (School IA) : on sait à combien ça part avant de cliquer. */
export const sendLabel = ({ promotion, groups = [], count }) => {
  const n = typeof count === 'number' ? count : '…';
  if (promotion) {
    if (count === 1) return 'Envoyer l’offre à 1 client inscrit aux offres';
    return `Envoyer l’offre aux ${n} clients inscrits aux offres`;
  }
  if (groups.length > 0) return `Envoyer aux clients des groupes choisis (${n})`;
  return `Envoyer à tous les clients (${n})`;
};

/** Le client choisi peut-il recevoir ce message ? (offre : seulement s'il est inscrit aux offres) */
export const singleRecipientProblem = ({ promotion, customer, email }) => {
  if (!customer && !(email ?? '').trim()) return 'Choisissez un client ou saisissez une adresse.';
  if (!promotion) return null;
  if (!customer) return 'Une offre ne part qu’à un client inscrit aux offres : choisissez un client dans la liste.';
  if (!customer.offersEmail) return 'Ce client n’a pas accepté de recevoir les offres par e-mail : l’offre ne peut pas lui être envoyée.';
  return null;
};

/** Poids total des pièces, en Ko arrondis. */
export const piecesKb = (pieces = []) => Math.round(pieces.reduce((n, p) => n + (p.size ?? 0), 0) / 1024);

export const KIND_LABELS = {
  information: 'Information',
  promotion: 'Offre',
  client: 'Message à un client',
  test: 'Test',
  compte: 'Compte (connexion)',
  commande: 'Commande',
  automatique: 'Automatique (service)',
};

export const STATUS_LABELS = { envoye: 'Envoyé', echec: 'Échec' };

export const kindLabel = (k) => KIND_LABELS[k] ?? k;

export const REASON_LABELS = {
  meme_objet: 'a déjà reçu ce même objet',
  mail_24h: 'a reçu un e-mail de l’admin dans les 24 h',
};

const dateTime = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const formatDateTime = (iso) => (iso ? dateTime.format(new Date(iso)) : '—');

/** Insère un texte à la place de la sélection d'une zone de texte ; renvoie { value, caret }. */
export const insertAt = (value, start, end, text) => ({
  value: value.slice(0, start) + text + value.slice(end),
  caret: start + text.length,
});
