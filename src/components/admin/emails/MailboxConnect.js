import { useState } from 'react';
import PasswordInput from '../../common/PasswordInput';
import { connectMailbox, connectSupportMailbox } from '../../../lib/api/mailboxApi';
import { getErrorMessage } from '../../../lib/api/errors';

/** L'adresse est-elle au domaine du site ? (le serveur le vérifie aussi : il refuse toute autre adresse). */
export const isSiteAddress = (address, domain = 'mimiarte.com') =>
  new RegExp(`^[^\\s@,;<>"]+@${domain.replace(/\./g, '\\.')}$`, 'i').test((address ?? '').trim());

/**
 * CONNECTER SA BOÎTE MAIL (School IA, ConnexionBoite) : une adresse @mimiarte.com et son mot de passe, ESSAYÉS sur le
 * serveur de messagerie avant d'être gardés (un mot de passe faux n'est jamais enregistré), puis gardés chiffrés.
 * `code` : « a_configurer » (première fois), « illisible » (à ressaisir), « cle_absente » (clé manquante sur le serveur).
 * `support` : la boîte commune (adresse fixe), connectée par le super-admin seul.
 */
const MailboxConnect = ({ code, address = '', message = null, domain = 'mimiarte.com', support = false, onConnected }) => {
  const [fields, setFields] = useState({ address: address ?? '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (code === 'cle_absente') {
    return (
      <div className="mbox-connect">
        <h3>La messagerie n’est pas encore prête</h3>
        <p>Le serveur ne peut pas encore garder de mot de passe de boîte en sécurité. Prévenez la personne qui administre le serveur.</p>
      </div>
    );
  }

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!support && !isSiteAddress(fields.address, domain)) {
      setError(`Seule une adresse @${domain} peut être connectée.`);
      return;
    }
    setBusy(true);
    try {
      if (support) await connectSupportMailbox(fields.password);
      else await connectMailbox(fields.address.trim(), fields.password);
      setFields((f) => ({ ...f, password: '' }));
      onConnected?.();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="mbox-connect" onSubmit={submit}>
      <span className="mbox-connect__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" />
        </svg>
      </span>
      <h3>
        {support
          ? (code === 'illisible' ? 'Ressaisissez le mot de passe de la boîte Support' : 'Connecter la boîte Support')
          : (code === 'illisible' ? 'Ressaisissez le mot de passe de votre boîte' : 'Connectez votre boîte mail')}
      </h3>
      <p>
        {support
          ? <>Toute l’équipe autorisée pourra lire la boîte commune et y répondre depuis {address}, avec la signature du Support. </>
          : <>Vos messages seront lus dans votre boîte et vos réponses partiront de votre adresse, avec votre signature. </>}
        Le mot de passe est vérifié tout de suite auprès du serveur de messagerie de {domain}, puis gardé chiffré : il n’est jamais réaffiché.
      </p>
      {error && <div className="alert alert--error" role="alert">{error}</div>}
      <label className="field">
        <span className="field__label">Adresse de la boîte</span>
        <input type="email" autoComplete="username" required value={fields.address} placeholder={`prenom@${domain}`} readOnly={support}
          onChange={(e) => setFields({ ...fields, address: e.target.value })} />
      </label>
      <div className="field">
        <label className="field__label" htmlFor="mbox-password">Mot de passe de la boîte</label>
        <PasswordInput id="mbox-password" autoComplete="current-password" required value={fields.password}
          onChange={(e) => setFields({ ...fields, password: e.target.value })} />
        <span className="field__hint">{support ? `Celui de la boîte ${address}.` : `Celui de votre boîte @${domain}, pas celui de votre compte Mimiarte.`}</span>
      </div>
      <button type="submit" className="abtn abtn--primary" disabled={busy}>{busy ? 'Vérification…' : support ? 'Connecter la boîte Support' : 'Connecter ma boîte'}</button>
    </form>
  );
};

export default MailboxConnect;
