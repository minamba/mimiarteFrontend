import { useT } from '../../lib/i18n/I18nProvider';
import { useEffect, useId, useRef } from 'react';

// Fenêtre de confirmation accessible (dialog natif) — pas de window.confirm.
// tone : 'danger' (suppression, par défaut) ou 'primary' ; confirmDisabled bloque seulement la confirmation.
const ConfirmDialog = ({ open, title, children, confirmLabel, busy = false, busyLabel, tone = 'danger', confirmDisabled = false, onConfirm, onCancel }) => {
  // Aussi utilisée sur le site public (carnet d'adresses) : libellés par défaut traduits.
  const t = useT();
  confirmLabel = confirmLabel ?? t('Confirmer');
  busyLabel = busyLabel ?? t('Suppression…');
  const ref = useRef(null);
  // Identifiant propre à chaque fenêtre : plusieurs confirmations peuvent coexister sur une page (fiche client).
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="confirm"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
    >
      <h2 id={titleId} className="confirm__title">{title}</h2>
      <div className="confirm__body">{children}</div>
      <div className="confirm__actions">
        <button type="button" className="abtn abtn--ghost" onClick={onCancel} disabled={busy}>
          {t('Annuler')}
        </button>
        <button type="button" className={`abtn abtn--${tone}`} onClick={onConfirm} disabled={busy || confirmDisabled}>
          {busy ? busyLabel : confirmLabel}
        </button>
      </div>
    </dialog>
  );
};

export default ConfirmDialog;
