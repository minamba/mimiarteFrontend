import { COUNTRIES } from '../../account/countries';

const countryNames = Object.fromEntries(COUNTRIES);
export const countryName = (code) => (code ? countryNames[code] ?? code : null);

export const fullName = (c) => [c.firstName, c.lastName].filter(Boolean).join(' ') || null;

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const formatDate = (iso) => (iso ? dateFmt.format(new Date(iso)) : '—');
export const formatDateTime = (iso) => (iso ? dateTimeFmt.format(new Date(iso)) : '—');

// « il y a 3 jours », pour la dernière visite.
export const timeAgo = (iso, now = Date.now()) => {
  if (!iso) return 'jamais';
  const minutes = Math.round((now - new Date(iso).getTime()) / 60000);
  if (minutes < 60) return 'à l’instant';
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  const days = Math.round(hours / 24);
  if (days < 31) return `il y a ${days} jour${days > 1 ? 's' : ''}`;
  const months = Math.round(days / 30);
  if (months < 12) return `il y a ${months} mois`;
  const years = Math.round(days / 365);
  return `il y a ${years} an${years > 1 ? 's' : ''}`;
};

export const SOURCE_LABELS = {
  inscription: 'à l’inscription',
  espace_client: 'depuis son espace client',
  desinscription: 'lien de désinscription d’un e-mail',
  admin: 'par l’équipe, à sa demande',
  achat: 'à la suite d’un achat',
};
