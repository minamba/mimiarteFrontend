import { useEffect, useState } from 'react';
import PasswordInput from '../../common/PasswordInput';
import ConfirmDialog from '../ConfirmDialog';
import AdminModal from './AdminModal';
import { useAdminAccess } from '../AdminAccess';
import { accountName, accountUserId } from './AccountActions';
import { passwordProblems, permissionLabel } from './permissions';
import { getErrorMessage } from '../../../lib/api/errors';
import {
  banAccount, createAccount, deleteAccount, getRoles, refreshAccessCache, setAccountPassword, setAccountRole,
  syncCustomer, unbanAccount, unlockAccount, updateAccount,
} from '../../../lib/api/userAdminApi';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TOKEN_NOTE = 'L’ouverture ou la fermeture de l’administration prend effet au prochain renouvellement du jeton de la personne (à sa prochaine connexion, au plus tard dans l’heure). Les droits par section, eux, changent tout de suite.';

// Étapes « au mieux » après un geste : la fiche client et les caches de l'Api suivent, sans bloquer le geste.
const quietly = (promise) => promise?.catch?.(() => {});

// ---------------------------------------------------------------- Ajouter / modifier un compte

const AccountFormDialog = ({ account, onClose, onDone }) => {
  const access = useAdminAccess();
  const editing = Boolean(account);
  const [form, setForm] = useState({
    firstName: account?.firstName ?? '',
    lastName: account?.lastName ?? '',
    email: account?.email ?? '',
    password: '',
    confirm: '',
    roleId: '',
  });
  const [roles, setRoles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [touched, setTouched] = useState(false);

  // Le super-admin peut créer directement un membre de l'équipe.
  useEffect(() => {
    if (editing || !access.isSuperAdmin) return;
    getRoles().then(({ data }) => setRoles(data.roles.filter((r) => r.assignable))).catch(() => {});
  }, [editing, access.isSuperAdmin]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const problems = form.password ? passwordProblems(form.password) : [];
  const invalid = !EMAIL.test(form.email.trim())
    || (!editing && form.password && (problems.length > 0 || form.password !== form.confirm));
  const chosenRole = roles.find((r) => String(r.id) === form.roleId);

  const submit = async () => {
    setTouched(true);
    if (invalid) return;
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        const userId = accountUserId(account);
        await updateAccount(userId, { email: form.email.trim(), firstName: form.firstName, lastName: form.lastName });
        await quietly(syncCustomer(userId, true));
        onDone('Compte mis à jour.');
      } else {
        const { data } = await createAccount({
          email: form.email.trim(),
          firstName: form.firstName,
          lastName: form.lastName,
          password: form.password || undefined,
          roleId: form.roleId ? Number(form.roleId) : undefined,
        });
        await quietly(syncCustomer(data.id, true));
        await quietly(refreshAccessCache());
        const how = form.password
          ? 'avec le mot de passe choisi'
          : data.emailSent
            ? 'un e-mail l’invite à choisir son mot de passe'
            : 'mais l’e-mail n’a pas pu partir : définissez un mot de passe avec l’icône clé';
        onDone(`Compte ${form.email.trim()} créé, ${how}.${data.opensAdmin ? ' L’administration lui sera ouverte dès sa connexion.' : ''}`);
      }
    } catch (e) {
      setError(getErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <AdminModal
      open
      title={editing ? `Modifier ${accountName(account)}` : (access.isSuperAdmin ? 'Ajouter un compte' : 'Ajouter un client')}
      subtitle={editing ? null : 'L’adresse e-mail est considérée comme confirmée.'}
      submitLabel={editing ? 'Enregistrer' : 'Créer le compte'}
      busyLabel={editing ? 'Enregistrement…' : 'Création…'}
      busy={busy}
      error={error}
      onSubmit={submit}
      onCancel={onClose}
    >
      <div className="field-row">
        <label className="field">
          <span>Prénom</span>
          <input value={form.firstName} onChange={set('firstName')} maxLength={100} autoComplete="off" />
        </label>
        <label className="field">
          <span>Nom</span>
          <input value={form.lastName} onChange={set('lastName')} maxLength={100} autoComplete="off" />
        </label>
      </div>
      <label className="field">
        <span>E-mail</span>
        <input type="email" value={form.email} onChange={set('email')} maxLength={256} required autoComplete="off"
          aria-invalid={touched && !EMAIL.test(form.email.trim())} />
        {touched && !EMAIL.test(form.email.trim()) && <small className="field__error">Saisissez une adresse e-mail valide.</small>}
        {editing && account?.isSuperAdmin && <small>L’adresse du super-admin est fixée par la configuration du serveur.</small>}
      </label>

      {!editing && (
        <>
          <label className="field">
            <span>Mot de passe (facultatif)</span>
            <PasswordInput value={form.password} onChange={set('password')} autoComplete="new-password" />
            <small>Laissé vide, un e-mail invite la personne à choisir le sien. Sinon : 12 caractères minimum, avec un chiffre, une minuscule et un caractère spécial.</small>
            {form.password && problems.length > 0 && <small className="field__error">Il manque : {problems.join(', ')}.</small>}
          </label>
          {form.password && (
            <label className="field">
              <span>Confirmer le mot de passe</span>
              <PasswordInput value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
              {touched && form.password !== form.confirm && <small className="field__error">Les deux mots de passe ne sont pas identiques.</small>}
            </label>
          )}
          {access.isSuperAdmin && roles.length > 0 && (
            <label className="field">
              <span>Rôle</span>
              <select value={form.roleId} onChange={set('roleId')}>
                <option value="">Client (pas d’accès à l’administration)</option>
                {roles.filter((r) => r.systemKey !== 'client').map((r) => (
                  <option key={r.id} value={r.id}>{r.name}</option>
                ))}
              </select>
              {chosenRole && <small>Sections : {chosenRole.permissions.map(permissionLabel).join(', ') || 'aucune'}.</small>}
            </label>
          )}
        </>
      )}
    </AdminModal>
  );
};

// ---------------------------------------------------------------- Mot de passe

const PasswordDialog = ({ account, onClose, onDone }) => {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const problems = passwordProblems(password);
  const mismatch = confirm.length > 0 && password !== confirm;

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const { data } = await setAccountPassword(accountUserId(account), password, confirm);
      onDone(data?.message ?? 'Mot de passe modifié.');
    } catch (e) {
      setError(getErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <AdminModal
      open
      title="Modifier le mot de passe"
      subtitle={`${accountName(account)} · ${account.email}`}
      submitLabel="Changer le mot de passe"
      busy={busy}
      error={error}
      submitDisabled={problems.length > 0 || password !== confirm}
      onSubmit={submit}
      onCancel={onClose}
    >
      <label className="field">
        <span>Nouveau mot de passe</span>
        <PasswordInput value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        <small className={password && problems.length ? 'field__error' : undefined}>
          {password && problems.length ? `Il manque : ${problems.join(', ')}.` : '12 caractères minimum, avec un chiffre, une minuscule et un caractère spécial.'}
        </small>
      </label>
      <label className="field">
        <span>Confirmer</span>
        <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
        {mismatch && <small className="field__error">Les deux mots de passe ne sont pas identiques.</small>}
      </label>
      <p className="amodal__note">Toutes les sessions ouvertes de ce compte seront fermées. Communiquez le nouveau mot de passe par un moyen sûr.</p>
    </AdminModal>
  );
};

// ---------------------------------------------------------------- Rôle

const RoleDialog = ({ account, onClose, onDone }) => {
  const [roles, setRoles] = useState(null);
  const [roleId, setRoleId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    getRoles()
      .then(({ data }) => {
        const list = data.roles.filter((r) => r.assignable);
        setRoles(list);
        const client = list.find((r) => r.systemKey === 'client');
        setRoleId(String(account.role?.id ?? client?.id ?? ''));
      })
      .catch((e) => setError(getErrorMessage(e)));
  }, [account]);

  const current = String(account.role?.id ?? roles?.find((r) => r.systemKey === 'client')?.id ?? '');
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const { data } = await setAccountRole(accountUserId(account), Number(roleId));
      await quietly(refreshAccessCache());
      onDone(data?.message ?? 'Rôle modifié.');
    } catch (e) {
      setError(getErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <AdminModal
      open
      wide
      title="Changer le rôle"
      subtitle={`${accountName(account)} · rôle actuel : ${account.role?.name ?? 'Client'}`}
      submitLabel="Attribuer ce rôle"
      busy={busy}
      error={error}
      submitDisabled={!roles || roleId === current}
      onSubmit={submit}
      onCancel={onClose}
    >
      {!roles && !error && <p className="state">Chargement des rôles…</p>}
      {roles && (
        <fieldset className="role-pick">
          <legend className="sr-only">Rôle</legend>
          {roles.map((r) => (
            <label key={r.id} className={`role-pick__item ${String(r.id) === roleId ? 'is-selected' : ''}`}>
              <input type="radio" name="role" value={r.id} checked={String(r.id) === roleId} onChange={(e) => setRoleId(e.target.value)} />
              <span className="role-pick__text">
                <strong>{r.name}</strong>
                {r.opensAdmin && <span className="tag tag--gold">Accès admin</span>}
                <small>
                  {r.systemKey === 'client' ? 'Aucun accès à l’administration.'
                    : r.systemKey === 'administrateur' ? 'Toutes les sections.'
                      : r.permissions.length ? r.permissions.map(permissionLabel).join(', ') : 'Aucune section.'}
                </small>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      <p className="amodal__note">{TOKEN_NOTE}</p>
    </AdminModal>
  );
};

// ---------------------------------------------------------------- Bannir

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// Fin du jour choisi, à l'heure locale de l'admin (ex. « jusqu'au 31/12 » inclus).
export const endOfDayIso = (date) => new Date(`${date}T23:59:59`).toISOString();

const BanDialog = ({ account, onClose, onDone }) => {
  const [reason, setReason] = useState('');
  const [mode, setMode] = useState('definitif');
  const [until, setUntil] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const dateInvalid = mode === 'date' && (!until || until < today());

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await banAccount(accountUserId(account), reason.trim(), mode === 'date' ? endOfDayIso(until) : null);
      await quietly(refreshAccessCache());
      onDone(`${accountName(account)} est banni${mode === 'date' ? ` jusqu’au ${new Date(`${until}T12:00:00`).toLocaleDateString('fr-FR')} inclus` : ' définitivement'}.`);
    } catch (e) {
      setError(getErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <AdminModal
      open
      title="Bannir ce compte"
      subtitle={`${accountName(account)} · ${account.email}`}
      submitLabel="Bannir"
      busyLabel="Bannissement…"
      tone="danger"
      busy={busy}
      error={error}
      submitDisabled={reason.trim().length < 3 || dateInvalid}
      onSubmit={submit}
      onCancel={onClose}
    >
      <label className="field">
        <span>Motif</span>
        <textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500}
          placeholder="Ex. fraude au paiement, propos injurieux…" />
        <small>Visible uniquement par l’équipe, conservé dans l’historique.</small>
      </label>
      <fieldset className="field ban-duration">
        <span>Durée</span>
        <label className="check">
          <input type="radio" name="duree" checked={mode === 'definitif'} onChange={() => setMode('definitif')} /> Définitif
        </label>
        <label className="check">
          <input type="radio" name="duree" checked={mode === 'date'} onChange={() => setMode('date')} /> Jusqu’au
          <input type="date" aria-label="Date de fin du bannissement" value={until} min={today()}
            onChange={(e) => { setUntil(e.target.value); setMode('date'); }} />
        </label>
        {mode === 'date' && dateInvalid && <small className="field__error">Choisissez une date à venir.</small>}
      </fieldset>
      <ul className="amodal__effects">
        <li>connexion, inscription et renouvellement de session refusés, avec un message neutre ;</li>
        <li>sessions en cours fermées, le site le déconnecte aussitôt ;</li>
        <li>aucun e-mail ne lui est plus envoyé ; le bannissement vaut pour l’adresse, même si le compte est supprimé.</li>
      </ul>
    </AdminModal>
  );
};

// ---------------------------------------------------------------- Confirmations simples

const SimpleConfirm = ({ title, confirmLabel, busyLabel, tone, children, run, onClose, onDone, requireAck }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [ack, setAck] = useState(!requireAck);
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      onDone(await run());
    } catch (e) {
      setError(getErrorMessage(e));
      setBusy(false);
    }
  };
  return (
    <ConfirmDialog open title={title} confirmLabel={confirmLabel} busyLabel={busyLabel} tone={tone} busy={busy}
      confirmDisabled={!ack} onConfirm={confirm} onCancel={onClose}>
      {children}
      {requireAck && (
        <label className="check confirm__ack">
          <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} /> {requireAck}
        </label>
      )}
      {error && <p className="alert alert--error" role="alert">{error}</p>}
    </ConfirmDialog>
  );
};

// ---------------------------------------------------------------- Gestionnaire

// Ouvre la bonne fenêtre pour un geste ('create' | 'edit' | 'password' | 'role' | 'ban' | 'unban' | 'unlock' | 'delete').
// onChanged(type, account) : rechargement de la page appelante après un geste réussi.
export const useAccountManager = (onChanged) => {
  const [current, setCurrent] = useState(null);
  const [notice, setNotice] = useState(null);

  const open = (type, account = null) => { setNotice(null); setCurrent({ type, account }); };
  const close = () => setCurrent(null);
  const done = (message) => {
    const finished = current;
    setCurrent(null);
    setNotice(message);
    onChanged?.(finished?.type, finished?.account);
  };

  let dialog = null;
  if (current) {
    const { type, account } = current;
    const props = { account, onClose: close, onDone: done };
    const name = account ? accountName(account) : '';
    const userId = accountUserId(account);
    switch (type) {
      case 'create':
      case 'edit':
        dialog = <AccountFormDialog {...props} account={type === 'edit' ? account : null} />;
        break;
      case 'password':
        dialog = <PasswordDialog {...props} />;
        break;
      case 'role':
        dialog = <RoleDialog {...props} />;
        break;
      case 'ban':
        dialog = <BanDialog {...props} />;
        break;
      case 'unban': {
        const ban = account.banned ?? account.ban;
        dialog = (
          <SimpleConfirm {...props} title="Lever le bannissement ?" confirmLabel="Lever le bannissement" busyLabel="Levée…" tone="primary"
            run={async () => {
              await unbanAccount(userId);
              await quietly(refreshAccessCache());
              return `Bannissement de ${name} levé : la personne peut de nouveau se connecter.`;
            }}>
            <p>{name} pourra de nouveau se connecter et recevoir des e-mails.</p>
            {ban?.reason && <p>Motif du bannissement : « {ban.reason} ».</p>}
            <p>Le bannissement reste visible dans l’historique.</p>
          </SimpleConfirm>
        );
        break;
      }
      case 'unlock':
        dialog = (
          <SimpleConfirm {...props} title="Déverrouiller ce compte ?" confirmLabel="Déverrouiller" busyLabel="Déverrouillage…" tone="primary"
            run={async () => { await unlockAccount(userId); return `Compte de ${name} déverrouillé.`; }}>
            <p>Le compte a été bloqué après trop d’essais de mot de passe. {name} pourra réessayer tout de suite.</p>
          </SimpleConfirm>
        );
        break;
      case 'delete':
        dialog = (
          <SimpleConfirm {...props} title="Supprimer ce compte ?" confirmLabel="Supprimer définitivement" busyLabel="Suppression…" tone="danger"
            requireAck="Je comprends que la suppression est définitive."
            run={async () => {
              await deleteAccount(userId);
              await quietly(syncCustomer(userId));
              return `Compte ${account.email} supprimé.`;
            }}>
            <p>Le compte <strong>{account.email}</strong> ({name}) et sa fiche client seront supprimés. Ses commandes sont conservées (obligation comptable).</p>
            <p>Un bannissement en cours reste attaché à l’adresse.</p>
          </SimpleConfirm>
        );
        break;
      default:
        dialog = null;
    }
  }

  return { open, dialog, notice, clearNotice: () => setNotice(null) };
};
