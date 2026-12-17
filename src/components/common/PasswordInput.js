import { useState } from 'react';
import { useT } from '../../lib/i18n/I18nProvider';

// Champ mot de passe avec un œil pour l'afficher en clair (demande de l'utilisateur, 2026-12-17), comme sur les pages
// du serveur de connexion. Toutes les autres propriétés vont au <input> (value, onChange, autoComplete, id…).
const PasswordInput = ({ className = '', ...props }) => {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const label = visible ? t('Masquer le mot de passe') : t('Afficher le mot de passe');
  return (
    <span className={`pwinput ${className}`.trim()}>
      <input {...props} type={visible ? 'text' : 'password'} />
      <button type="button" className="pwinput__eye" onClick={() => setVisible((v) => !v)} aria-label={label} title={label}
        aria-pressed={visible} disabled={props.disabled}>
        {visible ? (
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 3l18 18" /><path d="M10.6 5.6A9.9 9.9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3.2 4M6.6 6.7C4 8.4 2.5 12 2.5 12S6 18.5 12 18.5a9.6 9.6 0 0 0 4.4-1.1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></svg>
        )}
      </button>
    </span>
  );
};

export default PasswordInput;
