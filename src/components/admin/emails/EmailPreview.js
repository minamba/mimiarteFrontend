import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';

// L'APERÇU D'UN E-MAIL, DANS UN CADRE ISOLÉ (School IA, ApercuCourriel) : sandbox vide — pas de script, pas d'accès à
// la page admin. Le message garde sa vraie largeur ; « Téléphone » le montre à 390 px. Échap, la croix ou le voile ferment.
const EmailPreview = ({ html, title = 'Aperçu de l’e-mail', onClose }) => {
  const titleId = useId();
  const [width, setWidth] = useState('ordinateur');

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return createPortal(
    <div className="mailpreview" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="mailpreview__box" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="mailpreview__head">
          <h2 id={titleId}>{title}</h2>
          <div className="segmented" role="group" aria-label="Largeur de l’aperçu">
            {[['ordinateur', 'Ordinateur'], ['telephone', 'Téléphone']].map(([k, label]) => (
              <button key={k} type="button" className={`segmented__btn ${width === k ? 'is-active' : ''}`}
                aria-pressed={width === k} onClick={() => setWidth(k)}>{label}</button>
            ))}
          </div>
          <button type="button" className="mailpreview__close" aria-label="Fermer l’aperçu" onClick={onClose}>×</button>
        </header>
        <div className="mailpreview__body">
          {/* sandbox VIDE : aucun droit. Ne jamais y ajouter allow-scripts ni allow-same-origin. */}
          <iframe title={title} className={`mailpreview__frame mailpreview__frame--${width}`} sandbox="" srcDoc={html} />
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default EmailPreview;
