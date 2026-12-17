import Icon from '../../Icons';
import { useAdminAccess } from '../AdminAccess';

// Gestes possibles sur un compte, d'après les droits de la personne connectée et les protections
// (miroir de AccountRules côté serveur, qui reste seul juge) :
// - le super-admin n'est modifiable que par lui-même, et jamais banni, supprimé ni rétrogradé ;
// - personne ne se bannit, ne se supprime ni ne change son propre rôle ;
// - un membre de l'équipe n'est géré que par le super-admin.
const REQUIRED = {
  edit: 'utilisateurs',
  unlock: 'utilisateurs',
  password: 'utilisateurs.motdepasse',
  ban: 'utilisateurs.bannir',
  delete: 'utilisateurs.supprimer',
  role: null,   // super-admin uniquement
};

export const accountUserId = (account) => account?.userId ?? account?.id;
export const accountName = (account) =>
  [account?.firstName, account?.lastName].filter(Boolean).join(' ') || account?.email || 'ce compte';
export const isBanned = (account) => Boolean(account?.banned ?? account?.ban);
export const isLocked = (account) => Boolean(account?.lockedUntil && new Date(account.lockedUntil) > new Date());

export const allowedActions = (access, account) => {
  if (!account) return [];
  const self = Boolean(account.isSelf);
  return Object.keys(REQUIRED).filter((action) => {
    if (!access.can(REQUIRED[action])) return false;
    if (action === 'unlock' && !isLocked(account)) return false;
    if (account.isSuperAdmin) return self && (action === 'edit' || action === 'password' || action === 'unlock');
    if (self && (action === 'ban' || action === 'delete' || action === 'role')) return false;
    if (account.isTeam && !self && !access.isSuperAdmin) return false;
    return true;
  });
};

const BUTTONS = [
  { action: 'edit', icon: 'pencil', label: 'Modifier' },
  { action: 'password', icon: 'key', label: 'Modifier le mot de passe' },
  { action: 'role', icon: 'userShield', label: 'Changer le rôle' },
  { action: 'unlock', icon: 'unlock', label: 'Déverrouiller' },
  { action: 'ban', icon: 'ban', label: 'Bannir', bannedLabel: 'Lever le bannissement' },
  { action: 'delete', icon: 'trash', label: 'Supprimer', danger: true },
];

// Icônes d'action d'une ligne (ou d'une fiche) : infobulle + aria-label avec le nom du compte.
const AccountActions = ({ account, onAction }) => {
  const access = useAdminAccess();
  const allowed = allowedActions(access, account);
  if (!allowed.length) return null;
  const name = accountName(account);
  const banned = isBanned(account);

  return (
    <span className="acct-actions">
      {BUTTONS.filter((b) => allowed.includes(b.action)).map((b) => {
        const label = b.action === 'ban' && banned ? b.bannedLabel : b.label;
        const type = b.action === 'ban' && banned ? 'unban' : b.action;
        return (
          <button
            key={b.action}
            type="button"
            className={`iconbtn ${b.danger ? 'iconbtn--danger' : ''} ${type === 'unban' ? 'is-on' : ''}`}
            title={label}
            aria-label={`${label} : ${name}`}
            onClick={() => onAction(type, account)}
          >
            <Icon name={b.icon} size={18} />
          </button>
        );
      })}
    </span>
  );
};

export default AccountActions;
