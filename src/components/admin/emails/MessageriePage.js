import { useEffect, useState } from 'react';
import { getMailboxAccount, getMailboxContacts } from '../../../lib/api/mailboxApi';
import { getErrorMessage } from '../../../lib/api/errors';
import Messagerie from './Messagerie';

const KEY = 'mimiarte.messagerie.boite';

/** La boîte ouverte d'office : celle choisie la dernière fois, sinon le Support (connecté par défaut) s'il est permis. */
export const initialMailbox = (canSupport, remembered) => {
  if (remembered === 'moi') return 'moi';
  if (remembered === 'support' && canSupport) return 'support';
  return canSupport ? 'support' : 'moi';
};

/**
 * « MA BOÎTE » ET « SUPPORT » (School IA) : la boîte de la personne connectée, ou la boîte commune du Support, connectée
 * d'office pour qui a le droit « Boîte Support ». `key` : changer de boîte repart d'un écran propre.
 */
const MessageriePage = () => {
  const [account, setAccount] = useState(null);
  const [contacts, setContacts] = useState([]);
  const [mailbox, setMailbox] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    getMailboxAccount()
      .then(({ data }) => {
        if (!alive) return;
        setAccount(data);
        let remembered = null;
        try { remembered = localStorage.getItem(KEY); } catch { /* navigation privée */ }
        setMailbox(initialMailbox(Boolean(data?.canSupport), remembered));
      })
      .catch((e) => alive && setError(getErrorMessage(e)));
    getMailboxContacts().then(({ data }) => alive && setContacts(Array.isArray(data) ? data : [])).catch(() => {});
    return () => { alive = false; };
  }, []);

  const choose = (m) => {
    setMailbox(m);
    try { localStorage.setItem(KEY, m); } catch { /* navigation privée */ }
  };

  if (error) return <div className="alert alert--error" role="alert">{error}</div>;
  if (!account || !mailbox) return <p className="state">Ouverture de la messagerie…</p>;

  const boxes = [{ key: 'moi', label: 'Ma boîte' }, ...(account.canSupport ? [{ key: 'support', label: 'Support' }] : [])];
  return (
    <>
      <div className="segmented mbox__boxes" role="tablist" aria-label="Boîte">
        {boxes.map((b) => (
          <button key={b.key} type="button" role="tab" aria-selected={mailbox === b.key}
            className={`segmented__btn ${mailbox === b.key ? 'is-active' : ''}`} onClick={() => choose(b.key)}>
            {b.label}
          </button>
        ))}
      </div>
      <Messagerie key={mailbox} mailbox={mailbox} supportAddress={account.support?.address} domain={account.domain} contacts={contacts}
        isSuperAdmin={Boolean(account.isSuperAdmin)} />
    </>
  );
};

export default MessageriePage;
