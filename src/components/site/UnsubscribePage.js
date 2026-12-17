import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from '../../lib/i18n/router';
import { confirmUnsubscribe, readUnsubscribe, undoUnsubscribe } from '../../lib/api/emailAdminApi';
import { useT } from '../../lib/i18n/I18nProvider';

// « Me désinscrire de ces e-mails » — la page du lien des offres (repris de School IA, Desabonnement).
// OUVRIR LA PAGE NE DÉSINSCRIT PAS : c'est le bouton (les antivirus des messageries ouvrent les liens avant le client).
// « Je me suis trompé » réinscrit, seulement depuis la page qui vient de désinscrire (30 minutes) ; sinon, l'espace client.
// Phrase traduite contenant {email} : l'adresse est mise en gras à sa place.
const withEmail = (text, email) => {
  const [before, after = ''] = text.split('{email}');
  return <>{before}<strong>{email}</strong>{after}</>;
};

const UnsubscribePage = () => {
  const t = useT();
  const [params] = useSearchParams();
  const token = params.get('jeton') ?? '';
  const [state, setState] = useState(token ? 'loading' : 'invalid');   // loading | ready | done | invalid | error
  const [email, setEmail] = useState('');
  const [undoToken, setUndoToken] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) return undefined;
    let alive = true;
    readUnsubscribe(token)
      .then(({ data }) => { if (alive) { setEmail(data.email); setState(data.subscribed ? 'ready' : 'done'); } })
      .catch((e) => { if (alive) setState(e?.response?.status === 400 ? 'invalid' : 'error'); });
    return () => { alive = false; };
  }, [token]);

  const unsubscribe = async () => {
    setBusy(true); setMessage(null);
    try {
      const { data } = await confirmUnsubscribe(token);
      setUndoToken(data.undoToken ?? null);
      setState('done');
    } catch {
      setState('error');
    } finally {
      setBusy(false);
    }
  };

  const undo = async () => {
    setBusy(true); setMessage(null);
    try {
      await undoUnsubscribe(token, undoToken);
      setUndoToken(null);
      setState('ready');
      setMessage(t('C’est noté : vous recevez de nouveau nos offres et nouveautés.'));
    } catch (e) {
      setMessage(e?.response?.data?.message ?? t('La réinscription n’a pas pu être enregistrée.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="unsub">
      <div className="unsub__card">
        <p className="unsub__eyebrow">Mimiarte</p>
        {state === 'loading' && <p>{t('Un instant…')}</p>}
        {state === 'invalid' && (
          <>
            <h1 className="unsub__title">{t('Lien invalide')}</h1>
            <p>{t('Ce lien de désinscription n’est pas valide ou a été abîmé. Vous pouvez gérer vos e-mails depuis votre')} <Link to="/account/preferences">{t('espace client')}</Link>.</p>
          </>
        )}
        {state === 'error' && (
          <>
            <h1 className="unsub__title">{t('Une erreur est survenue')}</h1>
            <p>{t('Réessayez dans un instant, ou gérez vos e-mails depuis votre')} <Link to="/account/preferences">{t('espace client')}</Link>.</p>
          </>
        )}
        {state === 'ready' && (
          <>
            <h1 className="unsub__title">{t('Ne plus recevoir nos offres ?')}</h1>
            <p>{withEmail(t('L’adresse {email} ne recevra plus nos offres ni nos nouveautés par e-mail. Les e-mails liés à vos commandes et à votre compte continueront d’arriver.'), email)}</p>
            {message && <p className="unsub__note" role="status">{message}</p>}
            <button type="button" className="unsub__btn" onClick={unsubscribe} disabled={busy}>{busy ? t('Un instant…') : t('Me désinscrire')}</button>
          </>
        )}
        {state === 'done' && (
          <>
            <h1 className="unsub__title">{t('Vous êtes désinscrit')}</h1>
            <p>{withEmail(t('L’adresse {email} ne recevra plus nos offres ni nos nouveautés par e-mail.'), email)}</p>
            {message && <p className="unsub__note" role="status">{message}</p>}
            {undoToken
              ? <button type="button" className="unsub__btn unsub__btn--ghost" onClick={undo} disabled={busy}>{t('Je me suis trompé, me réinscrire')}</button>
              : <p>{t('Vous pourrez vous réinscrire à tout moment depuis votre')} <Link to="/account/preferences">{t('espace client')}</Link>.</p>}
          </>
        )}
      </div>
    </section>
  );
};

export default UnsubscribePage;
