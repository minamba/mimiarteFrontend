// Règles d'écran des COURRIELS AUTOMATIQUES (repris de School IA, planificationMail.js), sans React : testées seules.
// La vraie garde est côté serveur (EmailAutomationRules) ; ici, on dit tout de suite ce qui bloquerait.

import { fullHtmlProblem, hasUnsubscribeVariable } from './emailRules';

export const DELAY_UNITS = [
  { value: 'minutes', label: 'minutes' },
  { value: 'heures', label: 'heures' },
  { value: 'jours', label: 'jours' },
];

export const FREQUENCIES = [
  { value: 'jour', label: 'Tous les jours' },
  { value: 'semaine', label: 'Chaque semaine' },
  { value: 'mois', label: 'Chaque mois' },
];

const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/** Lundi = 1 … dimanche = 7, comme le serveur. */
export const WEEK_DAYS = DAYS.map((label, i) => ({ value: i + 1, label }));

export const MONTH_DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

export const PURPOSES = [
  {
    value: 'service',
    label: 'Service',
    help: 'Lié à une commande ou au compte (suivi, avis sur une commande livrée, paiement commencé) : part à tous les clients concernés, sans aucune offre ni lien de désinscription.',
  },
  {
    value: 'commercial',
    label: 'Commercial',
    help: 'Offre, relance, fidélité, nouvelle collection : part SEULEMENT aux clients inscrits aux offres, avec le lien de désinscription en un clic (obligation légale). Au plus une offre par client et par 24 h.',
  },
];

const unitLabel = (n, unit) => {
  const one = Number(n) <= 1;
  if (unit === 'minutes') return one ? `${n} minute` : `${n} minutes`;
  if (unit === 'heures') return one ? `${n} heure` : `${n} heures`;
  return one ? `${n} jour` : `${n} jours`;
};

/** « 7 jours après la livraison, à 10:00 (heure de Paris) » — la même phrase que le serveur. */
export const describeAutomation = (s, triggers = []) => {
  if (!s) return '';
  const trigger = triggers.find((t) => t.code === s.trigger);
  if (!trigger) return 'Programmation à définir';
  if (trigger.code === 'programme') {
    if (!s.sendHour || !s.frequency) return 'Programmation à définir';
    if (s.frequency === 'jour') return `Tous les jours à ${s.sendHour}`;
    if (s.frequency === 'semaine') return s.weekDay ? `Chaque ${DAYS[s.weekDay - 1]} à ${s.sendHour}` : 'Programmation à définir';
    return s.monthDay ? `Le ${Number(s.monthDay) === 1 ? '1er' : s.monthDay} de chaque mois à ${s.sendHour}` : 'Programmation à définir';
  }
  const hour = s.sendHour ? `, à ${s.sendHour} (heure de Paris)` : '';
  const delay = Number(s.delayValue) || 0;
  if (delay === 0 && !s.sendHour) return `Juste ${trigger.eventPhrase}`;
  if (delay === 0) return `Au premier créneau ${trigger.eventPhrase}${hour}`;
  return `${unitLabel(delay, s.delayUnit)} ${trigger.eventPhrase}${hour}`;
};

/** Ce qui empêcherait d'enregistrer la programmation, ou null. */
// isFullHtml : <body> est alors le HTML complet (et <title> vide) ; un commercial allumé doit y porter {{lien_desinscription}}.
export const automationProblem = ({ settings, subject, title, body, system, isFullHtml = false }) => {
  if (!settings) return null;
  if (settings.active && (!(subject ?? '').trim() || !(body ?? '').trim())) {
    return 'Écrivez l’objet et le message avant d’activer ce courriel.';
  }
  const purpose = settings.forcedPurpose ?? settings.purpose;
  if ((system || purpose !== 'commercial') && hasUnsubscribeVariable(subject, title, body)) {
    return 'Ce courriel contient {{lien_desinscription}} : c’est une offre. Choisissez la nature « Commercial », ou retirez cette variable.';
  }
  if (settings.active && isFullHtml) {
    const htmlProblem = fullHtmlProblem({ isFullHtml, fullHtml: body, commercial: purpose === 'commercial' });
    if (htmlProblem) return htmlProblem;
  }
  if (system) return null;
  if (!settings.trigger) return 'Choisissez quand ce courriel part.';
  if (settings.trigger === 'programme') {
    if (!settings.frequency) return 'Choisissez une fréquence.';
    if (!settings.sendHour) return 'Choisissez l’heure de l’envoi.';
    if (settings.frequency === 'semaine' && !settings.weekDay) return 'Choisissez le jour de l’envoi.';
    if (settings.frequency === 'mois' && !settings.monthDay) return 'Choisissez le jour de l’envoi.';
    return null;
  }
  const n = Number(settings.delayValue);
  if (!Number.isInteger(n) || n < 0) return 'Le délai doit être un nombre entier positif.';
  const days = settings.delayUnit === 'minutes' ? n / 1440 : settings.delayUnit === 'heures' ? n / 24 : n;
  if (days > 400) return 'Le délai ne peut pas dépasser 400 jours.';
  if (settings.sendHour && !/^\d{2}:\d{2}$/.test(settings.sendHour)) return 'L’heure doit s’écrire HH:mm.';
  return null;
};

/** Ce que la liste affiche sous le nom (School IA, Badge) : état et programmation, ou dernier envoi d'une diffusion. */
export const templateBadge = (t, formatDateTime) => {
  if (t.nature === 'automatique') {
    if (t.system) return { text: t.active ? 'Texte modifié · activé' : 'Texte d’origine', on: Boolean(t.active) };
    if (!t.active) return { text: 'Désactivé', on: false };
    return {
      text: t.nextRun ? `Programmé · ${formatDateTime(t.nextRun)}` : 'Automatique · activé',
      on: true,
    };
  }
  return { text: t.lastSentAt ? `Envoyé le ${formatDateTime(t.lastSentAt)}` : 'Pas encore envoyé', on: false };
};

/** La programmation telle que le serveur l'attend. */
export const automationPayload = (s) => ({
  active: Boolean(s.active),
  purpose: s.forcedPurpose ?? s.purpose,
  trigger: s.trigger,
  delayValue: Number(s.delayValue) || 0,
  delayUnit: s.delayUnit,
  sendHour: s.sendHour || null,
  frequency: s.trigger === 'programme' ? s.frequency : null,
  weekDay: s.trigger === 'programme' && s.frequency === 'semaine' ? Number(s.weekDay) : null,
  monthDay: s.trigger === 'programme' && s.frequency === 'mois' ? Number(s.monthDay) : null,
  segments: s.trigger === 'programme' ? (s.segments ?? []) : [],
});
