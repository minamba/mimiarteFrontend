import { useRef, useState } from 'react';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { tk } from '../../lib/i18n/keys';

// Étoiles des avis : affichage (StarRating) et saisie accessible (StarInput).

const STAR_PATH = 'm12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9Z';

// Libellés traduits à l'affichage par t(valeur).
export const STAR_LABELS = { 1: tk('Décevant'), 2: tk('Moyen'), 3: tk('Bien'), 4: tk('Très bien'), 5: tk('Excellent') };

// « 4,5 » à la française par défaut ; dans un composant, passer la locale de useFormat() (« 4.5 » en anglais…).
export const formatRating = (value, locale = 'fr-FR') => (Math.round((value ?? 0) * 10) / 10).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Version française (administration) ; sur le site public, useStarsText() traduit.
export const starsText = (n) => (n <= 1 ? `${n} étoile` : `${n} étoiles`);

// « 1 étoile » / « 4 étoiles » dans la langue du visiteur.
export const useStarsText = () => {
  const t = useT();
  return (n) => (n <= 1 ? t('{n} étoile', { n }) : t('{n} étoiles', { n }));
};

// Note mise en forme dans la langue du visiteur.
export const useFormatRating = () => {
  const { locale } = useFormat();
  return (value) => formatRating(value, locale);
};

const Star = ({ fill = 1, size }) => (
  <span className="rv-star" style={{ width: size, height: size }} aria-hidden="true">
    <svg viewBox="0 0 24 24" width={size} height={size} className="rv-star__empty"><path d={STAR_PATH} /></svg>
    {fill > 0 && (
      <span className="rv-star__fill" style={{ width: `${Math.round(fill * 100)}%` }}>
        <svg viewBox="0 0 24 24" width={size} height={size}><path d={STAR_PATH} /></svg>
      </span>
    )}
  </span>
);

// Note affichée (demi-étoiles comprises) ; lue « Note : 4,5 sur 5 » par les lecteurs d'écran.
export const StarRating = ({ value, size = 16, className = '' }) => {
  const t = useT();
  const rating = useFormatRating();
  return (
    <span className={`rv-stars ${className}`} role="img" aria-label={t('Note : {rating} sur 5', { rating: rating(value) })}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} fill={Math.max(0, Math.min(1, (value ?? 0) - (n - 1)))} />)}
    </span>
  );
};

// Saisie de la note : groupe de boutons radio (flèches, Début / Fin, Espace), libellé de chaque note.
export const StarInput = ({ value, onChange, labelledBy, describedBy, invalid = false, disabled = false }) => {
  const t = useT();
  const stars = useStarsText();
  const [hover, setHover] = useState(0);
  const refs = useRef([]);
  const shown = hover || value || 0;
  const focusable = value || 1;

  const choose = (n) => {
    if (disabled) return;
    onChange(n);
    refs.current[n - 1]?.focus();
  };

  const onKeyDown = (e) => {
    const current = value || 0;
    let next = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = Math.min(5, current + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = Math.max(1, current - 1);
    else if (e.key === 'Home') next = 1;
    else if (e.key === 'End') next = 5;
    if (next != null) {
      e.preventDefault();
      choose(next);
    }
  };

  return (
    <div className="rv-input">
      <div className="rv-input__stars" role="radiogroup" aria-labelledby={labelledBy} aria-describedby={describedBy}
        aria-invalid={invalid || undefined} aria-required="true" onKeyDown={onKeyDown} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} ref={(el) => { refs.current[n - 1] = el; }} type="button" role="radio"
            className={`rv-input__star ${n <= shown ? 'is-on' : ''}`} aria-checked={value === n}
            aria-label={`${stars(n)} — ${t(STAR_LABELS[n])}`} tabIndex={n === focusable ? 0 : -1} disabled={disabled}
            onClick={() => choose(n)} onMouseEnter={() => setHover(n)}>
            <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d={STAR_PATH} /></svg>
          </button>
        ))}
      </div>
      <span className="rv-input__label" aria-hidden="true">{shown ? t(STAR_LABELS[shown]) : t('Choisissez une note')}</span>
    </div>
  );
};
