// Libellés de l'admin des avis (statuts identiques au serveur : Mimiarte.Domain.Reviews.ReviewStatuses).
export const STATUS_FILTERS = [
  { key: 'en_attente', label: 'À modérer' },
  { key: 'signale', label: 'Signalés' },
  { key: 'publie', label: 'Publiés' },
  { key: 'refuse', label: 'Refusés' },
  { key: '', label: 'Tous' },
];

export const STATUS_TAGS = {
  en_attente: { label: 'À modérer', className: 'tag--draft' },
  publie: { label: 'Publié', className: 'tag--online' },
  refuse: { label: 'Refusé', className: 'tag--danger' },
};

// Rappel affiché dans l'admin (art. L111-7-2 du Code de la consommation).
export const NEGATIVE_REMINDER = 'Un avis ne peut jamais être refusé parce qu’il est négatif : seuls les motifs de la liste (propos injurieux, données personnelles, hors sujet, contenu non lié à l’achat, publicité, contenu illicite…) le permettent, et l’auteur en est informé.';

export const adminDateTime = (value) => (value
  ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
  : '—');
