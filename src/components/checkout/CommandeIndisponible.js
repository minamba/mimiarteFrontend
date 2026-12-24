// Bandeau « Commande momentanément indisponible » : affiché sur la fiche œuvre (offre orderAvailable === false) et au panier
// (devis refusé 503 PRIX_INDISPONIBLES), à côté des boutons Commander / Payer, qui sont alors DÉSACTIVÉS par la page.
import React from 'react';
import { useT } from '../../lib/i18n/I18nProvider';
import { tk } from '../../lib/i18n/keys';
import { MESSAGE_COMMANDE_INDISPONIBLE } from '../../lib/checkout/commandeDisponible';

tk('Commande momentanément indisponible, réessayez dans quelques minutes.');   // MESSAGE_COMMANDE_INDISPONIBLE, traduit à l'affichage

export default function CommandeIndisponible({ visible, className = '' }) {
  const t = useT();
  if (!visible) return null;
  return (
    <p className={`alert alert--error ${className}`.trim()} role="status" aria-live="polite" data-testid="commande-indisponible">
      {t(MESSAGE_COMMANDE_INDISPONIBLE)}
    </p>
  );
}
