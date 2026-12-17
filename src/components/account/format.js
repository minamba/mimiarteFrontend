import { languageOf } from '../../lib/i18n/languages';

// Date longue : « 14 décembre 2026 » (lang facultatif : langue d'affichage, français par défaut).
export const longDate = (value, lang = 'fr') => (value
  ? new Intl.DateTimeFormat(languageOf(lang).locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(value))
  : '');
