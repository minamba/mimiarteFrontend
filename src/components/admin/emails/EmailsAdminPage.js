import { NavLink } from 'react-router-dom';
import { useAdminAccess } from '../AdminAccess';
import EmailComposer from './EmailComposer';
import MessageriePage from './MessageriePage';
import SignaturesPanel from './SignaturesPanel';

// Admin · E-mails : les sous-onglets de l'onglet « Mails » de School IA — « Messagerie » (lire et répondre depuis
// sa boîte ou celle du Support), « Message de diffusion » (écrire aux clients depuis no-reply@, sans signature) et
// « Signatures » (super-admin seul). Le « Message d'information » de School IA est couvert ici par le Mode du site.
// L'historique a sa propre entrée de menu, à côté.
const tabClass = ({ isActive }) => `segmented__btn ${isActive ? 'is-active' : ''}`;

const EmailsAdminPage = ({ tab = 'ecrire' }) => {
  const access = useAdminAccess();
  return (
    <section className="apage apage--wide">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">E-mails</h1>
          <p className="apage__sub">Lire et répondre aux messages, écrire à tous les clients, et régler les signatures.</p>
        </div>
      </header>
      <nav className="segmented mails__tabs" aria-label="E-mails">
        {access.can('messagerie') && <NavLink to="/admin/emails/messagerie" className={tabClass}>Messagerie</NavLink>}
        {access.can('emails') && <NavLink end to="/admin/emails" className={tabClass}>Message de diffusion</NavLink>}
        {access.isSuperAdmin && <NavLink to="/admin/emails/signatures" className={tabClass}>Signatures</NavLink>}
      </nav>
      {tab === 'signatures' && <SignaturesPanel />}
      {tab === 'messagerie' && <MessageriePage />}
      {tab === 'ecrire' && <EmailComposer />}
    </section>
  );
};

export default EmailsAdminPage;
