import { useDispatch, useSelector } from 'react-redux';
import { signout } from '../../lib/actions/authActions';
import { accountUrls } from '../../lib/auth/oidc';
import { useT } from '../../lib/i18n/I18nProvider';

// « Sécurité » : mot de passe (changé sur le serveur d'identité) et déconnexion.
const SecurityPage = () => {
  const t = useT();
  const dispatch = useDispatch();
  const auth = useSelector((s) => s.auth);
  const email = useSelector((s) => s.account.profile?.email ?? s.auth.user?.email);

  return (
    <div>
      <h2 className="acct__h2">{t('Sécurité')}</h2>

      <div className="acct__card">
        <div>
          <p className="acct__card-title">{t('Mot de passe')}</p>
          <p className="acct__card-text">{t('Choisissez un mot de passe long, que vous n’utilisez sur aucun autre site.')}</p>
        </div>
        <a href={accountUrls.changePassword} className="abtn abtn--ghost">{t('Changer mon mot de passe')}</a>
      </div>

      <div className="acct__card">
        <div>
          <p className="acct__card-title">{t('Session')}</p>
          <p className="acct__card-text">{t('Connecté avec {email}.', { email })}</p>
        </div>
        <button type="button" className="abtn abtn--ghost" onClick={() => dispatch(signout())} disabled={auth.signingOut}>
          {auth.signingOut ? t('Déconnexion…') : t('Se déconnecter')}
        </button>
      </div>
    </div>
  );
};

export default SecurityPage;
