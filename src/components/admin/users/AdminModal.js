import { useT } from '../../../lib/i18n/I18nProvider';
import { useEffect, useId, useRef } from 'react';
import Icon from '../../Icons';

// Fenêtre modale à formulaire (dialog natif, même style que ConfirmDialog) : Entrée valide, Échap annule.
// Pour une simple confirmation, utiliser ConfirmDialog.
const AdminModal = ({
  open, title, subtitle, children, error, submitLabel, busy = false, busyLabel,
  tone = 'primary', submitDisabled = false, wide = false, onSubmit, onCancel,
}) => {
  // Aussi utilisée sur le site public (carnet d'adresses) : libellés par défaut traduits.
  const t = useT();
  submitLabel = submitLabel ?? t('Enregistrer');
  busyLabel = busyLabel ?? t('Enregistrement…');
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute('open', '');
    }
    if (!open && dialog.open) {
      if (dialog.close) dialog.close();
      else dialog.removeAttribute('open');
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`confirm amodal ${wide ? 'amodal--wide' : ''}`}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && !submitDisabled) onSubmit();
        }}
        noValidate
      >
        <header className="amodal__head">
          <div>
            <h2 id={titleId} className="confirm__title">{title}</h2>
            {subtitle && <p className="amodal__sub">{subtitle}</p>}
          </div>
          <button type="button" className="amodal__close" onClick={onCancel} disabled={busy} aria-label={t('Fermer')}>
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="amodal__body">{children}</div>
        {error && <div className="alert alert--error amodal__error" role="alert">{error}</div>}
        <div className="confirm__actions">
          <button type="button" className="abtn abtn--ghost" onClick={onCancel} disabled={busy}>{t('Annuler')}</button>
          <button type="submit" className={`abtn abtn--${tone}`} disabled={busy || submitDisabled}>
            {busy ? busyLabel : submitLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
};

export default AdminModal;
