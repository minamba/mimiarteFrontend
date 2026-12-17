import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { resetAccountStatus, savePreferences } from '../../lib/actions/accountActions';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { longDate } from './format';

// « Préférences e-mail » : consentement aux offres, modifiable à tout moment (chaque changement est journalisé).
const PreferencesPage = () => {
  const { t, lang } = useI18n();
  const dispatch = useDispatch();
  const { profile, prefsSaving, prefsError, prefsSaved } = useSelector((s) => s.account);

  useEffect(() => () => dispatch(resetAccountStatus()), [dispatch]);

  const on = profile.offersEmail;
  const since = profile.offersEmailUpdatedAt ? longDate(profile.offersEmailUpdatedAt, lang) : null;

  return (
    <div>
      <h2 className="acct__h2">{t('Préférences e-mail')}</h2>

      <label className={`switch acct__switch ${prefsSaving ? 'is-disabled' : ''}`}>
        <input
          type="checkbox"
          checked={on}
          disabled={prefsSaving}
          onChange={(e) => dispatch(savePreferences(e.target.checked))}
        />
        <span className="switch__track" aria-hidden="true" />
        <span className="switch__text">
          <strong>{t('Nouvelles collections et offres')}</strong>
          <small>{t('Quelques e-mails par mois au plus : nouvelles œuvres, expositions et offres réservées aux clients.')}</small>
        </span>
      </label>

      <p className="acct__status" role="status" aria-live="polite">
        {prefsSaving && t('Enregistrement…')}
        {!prefsSaving && (on
          ? (since ? t('Vous recevez nos nouveautés et offres depuis le {date}.', { date: since }) : t('Vous recevez nos nouveautés et offres.'))
          : (since ? t('Vous ne recevez pas nos nouveautés et offres (depuis le {date}).', { date: since }) : t('Vous ne recevez pas nos nouveautés et offres.')))}
        {!prefsSaving && prefsSaved && ` ${t('Choix enregistré.')}`}
      </p>
      {prefsError && <p className="alert alert--error" role="alert">{prefsError}</p>}
      {on && !profile.emailConfirmed && (
        <p className="alert alert--info">{t('Les envois commenceront dès que votre adresse e-mail sera confirmée.')}</p>
      )}

      <div className="acct__aside">
        <p>{t('Les e-mails liés à vos commandes (confirmation, expédition, facture) vous sont toujours envoyés, quel que soit ce choix.')}</p>
        <p>{t('Chaque e-mail d’offre contient aussi un lien pour se désinscrire en un clic.')}</p>
      </div>
    </div>
  );
};

export default PreferencesPage;
