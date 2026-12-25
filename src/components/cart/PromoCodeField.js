import { useEffect, useId, useState } from 'react';
import { useT } from '../../lib/i18n/I18nProvider';
import { useFormat } from '../../lib/i18n/format';
import { tk } from '../../lib/i18n/keys';
import { normalizePromoCode } from '../../lib/reducers/cartReducer';
import '../promotions/promotions.css';

// Code promo du panier et de la commande (24/12/2026). Le serveur décide de tout : il renvoie dans le devis
// promoCode { code, valid, discount, stackable, errorCode, error } ; à la commande, un refus est un 400 { code: 'PROMO_…' }.

// Motif du refus (errorCode du serveur) → message traduit.
export const PROMO_ERRORS = {
  PROMO_UNKNOWN: tk('Ce code promo n’existe pas ou n’est plus actif.'),
  PROMO_NOT_STARTED: tk('Ce code promo n’est pas encore valable.'),
  PROMO_EXPIRED: tk('Ce code promo a expiré.'),
  PROMO_EXHAUSTED: tk('Ce code promo a atteint son nombre maximal d’utilisations.'),
  PROMO_LOGIN_REQUIRED: tk('Connectez-vous à votre compte pour utiliser ce code promo.'),
  PROMO_NOT_FOR_YOU: tk('Ce code promo n’est pas valable pour votre compte.'),
  PROMO_ALREADY_USED: tk('Vous avez déjà utilisé ce code promo : il ne sert qu’une fois par personne.'),
  PROMO_FIRST_ORDER: tk('Ce code promo est réservé à une première commande.'),
  PROMO_NOT_APPLICABLE: tk('Ce code promo ne s’applique à aucune œuvre de votre panier.'),
  PROMO_BETTER_OFFER: tk('La promotion en cours est déjà plus avantageuse : ce code ne s’y ajoute pas.'),
  PROMO_TOO_MANY: tk('Trop d’essais de codes promo. Réessayez dans quelques minutes.'),
};
export const PROMO_FALLBACK = tk('Ce code promo n’est pas valable.');
export const isPromoErrorCode = (code) => typeof code === 'string' && code.startsWith('PROMO_');
// 429 (anti force brute) traité comme un motif à part entière.
export const promoErrorCodeOf = (error) => {
  if (error?.response?.status === 429) return 'PROMO_TOO_MANY';
  const code = error?.response?.data?.code;
  return isPromoErrorCode(code) ? code : null;
};
export const promoErrorText = (errorCode, t = (x) => x) => t(PROMO_ERRORS[errorCode] ?? PROMO_FALLBACK);

// code : code gardé avec le panier (null = aucun) ; result : promoCode du devis ; errorCode : refus à la commande (prioritaire).
const PromoCodeField = ({ code, result, errorCode = null, checking = false, onApply, onRemove, className = '' }) => {
  const t = useT();
  const { money } = useFormat();
  const id = useId();
  const [typed, setTyped] = useState('');
  useEffect(() => { if (!code) setTyped(''); }, [code]);

  const known = result && result.code === code ? result : null;
  const refusal = errorCode ?? (known && !known.valid ? (known.errorCode ?? 'PROMO_INVALID') : null);
  const apply = () => {
    const c = normalizePromoCode(typed);
    if (c) onApply(c);
  };

  if (code) {
    return (
      <div className={`promocode ${className}`}>
        <div className="promocode__applied">
          <span>
            {t('Code promo')} <strong>{code}</strong>
            {!refusal && known?.valid && known.discount > 0 && <> · −{money(known.discount)}</>}
          </span>
          <button type="button" className="promocode__remove" onClick={onRemove} aria-label={t('Retirer le code promo')}>{t('Retirer')}</button>
        </div>
        {checking && !known && !errorCode && <p className="promocode__ok" aria-live="polite">{t('Vérification du code…')}</p>}
        {refusal && <p className="promocode__error" role="alert">{promoErrorText(refusal, t)}</p>}
        {!refusal && known?.valid && <p className="promocode__ok" role="status">{t('Code appliqué.')}</p>}
      </div>
    );
  }

  return (
    <div className={`promocode ${className}`}>
      <label htmlFor={`${id}-code`} className="promocode__label">{t('Code promo')}</label>
      <div className="promocode__row">
        <input id={`${id}-code`} value={typed} autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={30}
          onChange={(e) => setTyped(e.target.value.toUpperCase())}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }} />
        <button type="button" className="promocode__apply" onClick={apply} disabled={!normalizePromoCode(typed)}>{t('Appliquer')}</button>
      </div>
    </div>
  );
};

export default PromoCodeField;
