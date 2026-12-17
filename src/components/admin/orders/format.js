import { ADMIN_STATUS_LABELS } from '../../../lib/content/orderTracking';

export { formatMoney } from '../../../lib/content/orderTracking';

// Couleur du badge de statut (classes .ostatus--… de App.css, bloc « Commandes »).
export const StatusTag = ({ status, label }) => (
  <span className={`ostatus ostatus--${status}`}>{ADMIN_STATUS_LABELS[status] ?? label ?? status}</span>
);

const dateTimeFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
export const formatDateTime = (iso) => (iso ? dateTimeFmt.format(new Date(iso)) : '—');
export const formatDate = (iso) => (iso ? dateFmt.format(new Date(iso)) : '—');

// Filtres rapides de la liste (le serveur connaît « a_traiter » et « en_cours »).
export const ORDER_FILTERS = [
  { key: '', label: 'Toutes' },
  { key: 'a_traiter', label: 'À traiter' },
  { key: 'en_cours', label: 'En cours' },
  { key: 'livree', label: 'Livrées' },
  { key: 'incident', label: 'Incidents' },
];
