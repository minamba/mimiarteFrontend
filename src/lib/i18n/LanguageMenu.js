import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '../../components/Icons';
import { useI18n } from './I18nProvider';
import { LANGUAGES, languageOf, localizePath, splitLangPath } from './languages';
import { saveLangChoice } from './LanguageDetector';

// Choix de la langue : même page dans l'autre langue, choix gardé pour les prochaines visites.
export const useSwitchLanguage = () => {
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();
  return (code) => {
    saveLangChoice(code);
    navigate(localizePath(splitLangPath(pathname).rest, code) + search + hash);
  };
};

// Menu déroulant de la barre de navigation (ordinateur).
export const LanguageMenu = ({ className = '' }) => {
  const { lang, t } = useI18n();
  const switchTo = useSwitchLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = languageOf(lang);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  return (
    <div className={`langmenu ${className}`} ref={ref}>
      <button type="button" className="lang-btn" aria-haspopup="listbox" aria-expanded={open}
        aria-label={t('Langue : {name}', { name: current.label })} onClick={() => setOpen((o) => !o)}>
        {current.short} <Icon name="chevronDown" size={14} />
      </button>
      {open && (
        <ul className="langmenu__list" role="listbox" aria-label={t('Choisir la langue')}>
          {LANGUAGES.map((l) => (
            <li key={l.code} role="option" aria-selected={l.code === lang}>
              <button type="button" lang={l.code} dir={l.dir} className={l.code === lang ? 'is-current' : ''}
                onClick={() => { setOpen(false); if (l.code !== lang) switchTo(l.code); }}>
                <span className="langmenu__short">{l.short}</span> {l.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// Liste en ligne (menu mobile).
export const LanguageChips = () => {
  const { lang, t } = useI18n();
  const switchTo = useSwitchLanguage();
  return (
    <div className="langchips" role="group" aria-label={t('Choisir la langue')}>
      {LANGUAGES.map((l) => (
        <button key={l.code} type="button" lang={l.code} className={l.code === lang ? 'is-current' : ''} aria-pressed={l.code === lang}
          onClick={() => l.code !== lang && switchTo(l.code)}>{l.short}</button>
      ))}
    </div>
  );
};
