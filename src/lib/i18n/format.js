import { useMemo } from 'react';
import { useLang } from './I18nProvider';
import { languageOf } from './languages';

// Prix (toujours en euros) et dates au format de la langue courante : 1 234,50 € / €1,234.50 / 1.234,50 €…
export const formatMoneyIn = (lang, value, { decimals } = {}) => (value == null || Number.isNaN(Number(value)) ? ''
  : new Intl.NumberFormat(languageOf(lang).locale, {
    style: 'currency', currency: 'EUR',
    minimumFractionDigits: decimals ?? (Number(value) % 1 ? 2 : 0), maximumFractionDigits: decimals ?? (Number(value) % 1 ? 2 : 0),
  }).format(Number(value)));

export const formatDateIn = (lang, date, options = { day: 'numeric', month: 'long', year: 'numeric' }) => {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(languageOf(lang).locale, options);
};

// Dans un composant : const { money, date, number } = useFormat();
export const useFormat = () => {
  const lang = useLang();
  return useMemo(() => ({
    locale: languageOf(lang).locale,
    money: (v, opts) => formatMoneyIn(lang, v, opts),
    date: (d, opts) => formatDateIn(lang, d, opts),
    number: (v, opts) => new Intl.NumberFormat(languageOf(lang).locale, opts).format(v),
  }), [lang]);
};
