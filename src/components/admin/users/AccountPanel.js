import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AccountActions from './AccountActions';
import AuditLog from './AuditLog';
import { useAccountManager } from './AccountDialogs';
import { formatDate, formatDateTime } from '../customers/format';
import { getErrorMessage } from '../../../lib/api/errors';
import { getAccount } from '../../../lib/api/userAdminApi';

const BAN_STATUS = { actif: 'En cours', leve: 'Levé', echu: 'Terminé' };

export const banUntilText = (ban) => (ban?.expiresAt ? `jusqu’au ${formatDateTime(ban.expiresAt)}` : 'définitif');

// Fiche client · accès et sécurité : rôle, bannissement (et historique), verrouillage, gestes et journal d'audit.
// Données du serveur d'identité (GET /identity-api/admin/users/{userId}).
const AccountPanel = ({ userId, backTo, onChanged }) => {
  const navigate = useNavigate();
  const [account, setAccount] = useState(null);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    setError(null);
    return getAccount(userId).then(({ data }) => setAccount(data)).catch((e) => setError(getErrorMessage(e)));
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  const manager = useAccountManager((type) => {
    if (type === 'delete') navigate(backTo ?? '/admin/customers', { replace: true });
    else { load(); onChanged?.(); }
  });

  if (error) return <article className="tform__card cdetail__card cdetail__card--wide"><h2 className="cdetail__title">Accès et sécurité</h2><p className="alert alert--error" role="alert">{error}</p></article>;
  if (!account) return <article className="tform__card cdetail__card cdetail__card--wide"><p className="state">Chargement du compte…</p></article>;

  const ban = account.ban;
  return (
    <>
      <article className="tform__card cdetail__card cdetail__card--wide acct-panel">
        <div className="acct-panel__head">
          <h2 className="cdetail__title">Accès et sécurité</h2>
          <AccountActions account={account} onAction={manager.open} />
        </div>
        {manager.notice && <div className="alert alert--success" role="status">{manager.notice}</div>}
        <dl className="cdetail__list">
          <dt>Rôle</dt>
          <dd>
            <span className={`tag ${account.role.opensAdmin ? 'tag--gold' : 'tag--draft'}`}>{account.role.name}</span>
            {account.role.opensAdmin && <span className="muted"> · accès à l’administration</span>}
          </dd>
          <dt>Statut</dt>
          <dd>
            {ban ? (
              <><span className="tag tag--danger">Banni</span> {banUntilText(ban)} · motif : « {ban.reason} » · par {ban.bannedByEmail ?? '—'} le {formatDate(ban.bannedAt)}</>
            ) : account.lockedUntil ? (
              <><span className="tag tag--draft">Verrouillé</span> jusqu’à {formatDateTime(account.lockedUntil)} (trop d’essais de mot de passe)</>
            ) : <span className="tag tag--online">Actif</span>}
          </dd>
          <dt>Dernière connexion</dt>
          <dd>{account.lastLoginAt ? formatDateTime(account.lastLoginAt) : <span className="muted">jamais</span>}</dd>
          <dt>Mot de passe</dt>
          <dd>{account.hasPassword ? 'défini' : <span className="muted">pas encore choisi (lien envoyé par e-mail)</span>}</dd>
        </dl>
        {account.isSuperAdmin && <p className="field__hint">Compte super-admin : protégé, il ne peut être ni banni, ni supprimé, ni rétrogradé.</p>}

        {account.bans.length > 0 && (
          <>
            <h3 className="cdetail__sub">Historique des bannissements</h3>
            <ul className="cdetail__journal">
              {account.bans.map((b) => (
                <li key={b.id}>
                  <strong>{BAN_STATUS[b.status] ?? b.status}</strong> · « {b.reason} » · {banUntilText(b)}
                  <span className="muted"> · le {formatDateTime(b.bannedAt)} par {b.bannedByEmail ?? '—'}
                    {b.liftedAt && ` · levé le ${formatDateTime(b.liftedAt)} par ${b.liftedByEmail ?? '—'}`}</span>
                </li>
              ))}
            </ul>
          </>
        )}

        <h3 className="cdetail__sub">Journal des actions de l’équipe</h3>
        <AuditLog items={account.audit} />
      </article>
      {manager.dialog}
    </>
  );
};

export default AccountPanel;
