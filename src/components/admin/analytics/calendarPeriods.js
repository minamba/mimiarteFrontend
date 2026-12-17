// Périodes du calendrier pour la Fréquentation (demande de l'utilisateur, 2026-12-17) : Jour, Semaine (lundi → dimanche),
// Mois, Année, avec navigation précédent / suivant. Dates « AAAA-MM-JJ » à l'heure de Paris.

export const CALENDAR_VIEWS = [
  { key: 'jour', label: 'Jour' },
  { key: 'semaine', label: 'Semaine' },
  { key: 'mois', label: 'Mois' },
  { key: 'annee', label: 'Année' },
];
export const isCalendarView = (v) => CALENDAR_VIEWS.some((x) => x.key === v);

const pad = (n) => String(n).padStart(2, '0');
export const toIso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const fromIso = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

/** Aujourd'hui à Paris (AAAA-MM-JJ). */
export const todayIso = (now = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return parts;   // en-CA : déjà au format AAAA-MM-JJ
};

/** Bornes { from, to } de la période contenant la date. */
export const rangeOf = (view, iso) => {
  const d = fromIso(iso);
  switch (view) {
    case 'jour':
      return { from: iso, to: iso };
    case 'semaine': {
      const dow = (d.getUTCDay() + 6) % 7;   // lundi = 0
      const start = new Date(d); start.setUTCDate(d.getUTCDate() - dow);
      const end = new Date(start); end.setUTCDate(start.getUTCDate() + 6);
      return { from: toIso(start), to: toIso(end) };
    }
    case 'mois': {
      const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
      const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
      return { from: toIso(start), to: toIso(end) };
    }
    default: {
      return { from: `${d.getUTCFullYear()}-01-01`, to: `${d.getUTCFullYear()}-12-31` };
    }
  }
};

/** La même date décalée d'une période (step = -1 : précédente, +1 : suivante). */
export const shift = (view, iso, step) => {
  const d = fromIso(iso);
  if (view === 'jour') d.setUTCDate(d.getUTCDate() + step);
  else if (view === 'semaine') d.setUTCDate(d.getUTCDate() + 7 * step);
  else if (view === 'mois') { d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + step); }
  else d.setUTCFullYear(d.getUTCFullYear() + step);
  return toIso(d);
};

const fmt = (opts) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'UTC', ...opts });
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** « Mercredi 17 décembre 2026 », « Du 14 au 20 déc. 2026 », « Décembre 2026 », « 2026 ». */
export const labelOf = (view, iso) => {
  const { from, to } = rangeOf(view, iso);
  const a = fromIso(from);
  const b = fromIso(to);
  if (view === 'jour') return cap(fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(a));
  if (view === 'semaine') {
    const sameMonth = a.getUTCMonth() === b.getUTCMonth();
    return `Du ${fmt(sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' }).format(a)} au ${fmt({ day: 'numeric', month: 'short', year: 'numeric' }).format(b)}`;
  }
  if (view === 'mois') return cap(fmt({ month: 'long', year: 'numeric' }).format(a));
  return String(a.getUTCFullYear());
};
