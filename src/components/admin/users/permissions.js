// Droits de l'admin, identiques au serveur (ArtWebApp/Shared/AdminAccess.cs → AdminPermissions).
// Le catalogue détaillé (libellés, descriptions) est aussi renvoyé par GET /identity-api/admin/roles.

export const PERMISSIONS = [
  { key: 'collections', label: 'Collections', group: 'Catalogue' },
  { key: 'oeuvres', label: 'Œuvres', group: 'Catalogue' },
  { key: 'themes', label: 'Thèmes', group: 'Catalogue' },
  { key: 'commandes', label: 'Commandes', group: 'Ventes' },
  { key: 'clients', label: 'Clients', group: 'Ventes' },
  { key: 'avis', label: 'Avis', group: 'Ventes' },
  { key: 'tarifs', label: 'Tarifs', group: 'Ventes' },
  { key: 'promotions', label: 'Promotions', group: 'Ventes' },
  { key: 'accueil', label: 'Page d’accueil', group: 'Site' },
  { key: 'expositions', label: 'Expositions', group: 'Site' },
  { key: 'mode', label: 'Mode', group: 'Site' },
  { key: 'frequentation', label: 'Fréquentation', group: 'Site' },
  { key: 'emails', label: 'E-mails', group: 'Communication' },
  { key: 'historique_emails', label: 'Historique des e-mails', group: 'Communication' },
  { key: 'messagerie', label: 'Messagerie', group: 'Communication' },
  { key: 'messagerie.support', label: 'Boîte Support', group: 'Communication', parent: 'messagerie' },
  { key: 'reseaux', label: 'Réseaux', group: 'Communication' },
  { key: 'reseaux-validation', label: 'Valider les publications', group: 'Communication', parent: 'reseaux' },
  { key: 'utilisateurs', label: 'Comptes clients', group: 'Équipe' },
  { key: 'utilisateurs.motdepasse', label: 'Modifier un mot de passe', group: 'Équipe', parent: 'utilisateurs' },
  { key: 'utilisateurs.bannir', label: 'Bannir', group: 'Équipe', parent: 'utilisateurs' },
  { key: 'utilisateurs.supprimer', label: 'Supprimer un compte', group: 'Équipe', parent: 'utilisateurs' },
  // Super-admin d'office ; les autres comptes seulement s'il le coche (jamais par défaut, 20/12/2026).
  { key: 'fichiers-signes', label: 'Fichiers signés', group: 'Catalogue' },
];

const byKey = Object.fromEntries(PERMISSIONS.map((p) => [p.key, p]));
export const permissionLabel = (key) => byKey[key]?.label ?? key;

// Même nettoyage que le serveur : clés inconnues retirées, geste sensible sans sa section retiré,
// « utilisateurs » ajoute « clients » ; ordre du catalogue.
export const normalizePermissions = (keys) => {
  const set = new Set((keys ?? []).filter((k) => byKey[k]));
  [...set].forEach((k) => { if (byKey[k].parent && !set.has(byKey[k].parent)) set.delete(k); });
  if (set.has('utilisateurs')) set.add('clients');
  return PERMISSIONS.filter((p) => set.has(p.key)).map((p) => p.key);
};

// Section de l'admin → droit nécessaire (null : réservé au super-admin). Sert au menu et à la garde des pages.
// Plusieurs adresses possibles par section (les modules Commandes / Mode / Fréquentation peuvent choisir la leur).
const PATHS = [
  ['/admin/collections', 'collections'],
  ['/admin/artworks', 'oeuvres'],
  ['/admin/themes', 'themes'],
  ['/admin/orders', 'commandes'],
  ['/admin/commandes', 'commandes'],
  ['/admin/customers', 'clients'],
  ['/admin/avis', 'avis'],
  ['/admin/pricing', 'tarifs'],
  ['/admin/livraison', 'tarifs'],
  ['/admin/promotions', 'promotions'],
  ['/admin/codes-promo', 'promotions'],   // Codes promo : même droit que Promotions
  ['/admin/home', 'accueil'],
  ['/admin/expositions', 'expositions'],
  ['/admin/sons', 'expositions'],   // Son d'ambiance : sons des expositions
  ['/admin/mode', 'mode'],
  ['/admin/site', 'mode'],
  ['/admin/analytics', 'frequentation'],
  ['/admin/frequentation', 'frequentation'],
  ['/admin/emails/historique', 'historique_emails'],
  ['/admin/emails/signatures', null],   // Signatures : super-admin seul (comme School IA)
  ['/admin/emails/messagerie', 'messagerie'],
  ['/admin/reseaux', 'reseaux'],
  ['/admin/emails', 'emails'],
  ['/admin/roles', null],
];

// undefined : page sans droit particulier (ex. /admin) ; null : super-admin ; sinon la clé du droit.
export const permissionForPath = (pathname) => {
  const found = PATHS.find(([p]) => pathname === p || pathname.startsWith(`${p}/`));
  return found ? found[1] : undefined;
};

// Libellés du journal d'audit (ArtWebApp/Shared/AdminAccess.cs → AuditActions).
export const AUDIT_LABELS = {
  compte_cree: 'Compte créé',
  compte_modifie: 'Compte modifié',
  mot_de_passe_change: 'Mot de passe changé',
  role_change: 'Rôle changé',
  banni: 'Banni',
  ban_leve: 'Bannissement levé',
  compte_deverrouille: 'Compte déverrouillé',
  compte_supprime: 'Compte supprimé',
  role_cree: 'Rôle créé',
  role_modifie: 'Rôle modifié',
  role_supprime: 'Rôle supprimé',
  fiche_client_modifiee: 'Fiche client modifiée',
};

// Règle des mots de passe du serveur d'identité (12 caractères, un chiffre, une minuscule, un caractère spécial).
export const passwordProblems = (value) => {
  const v = value ?? '';
  const problems = [];
  if (v.length < 12) problems.push('12 caractères minimum');
  if (!/\d/.test(v)) problems.push('un chiffre');
  if (!/[a-z]/.test(v)) problems.push('une minuscule');
  if (!/[^a-zA-Z0-9]/.test(v)) problems.push('un caractère spécial');
  return problems;
};
