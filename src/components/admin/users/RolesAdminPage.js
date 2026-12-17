import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ConfirmDialog from '../ConfirmDialog';
import Icon from '../../Icons';
import AdminModal from './AdminModal';
import AuditLog from './AuditLog';
import { useAdminAccess } from '../AdminAccess';
import { normalizePermissions, permissionLabel } from './permissions';
import { getErrorMessage } from '../../../lib/api/errors';
import { createRole, deleteRole, getAudit, getRoles, refreshAccessCache, updateRole } from '../../../lib/api/userAdminApi';

const SYSTEM_TEXT = {
  superadmin: 'Tous les droits, plus les rôles et l’attribution des rôles. Un seul compte, fixé par la configuration du serveur.',
  administrateur: 'L’équipe d’administration. Ses sections se règlent avec le crayon.',
  client: 'Aucun accès à l’administration : achats et espace client.',
};

// ---------------------------------------------------------------- Formulaire d'un rôle personnalisé

export const RoleFormDialog = ({ role, catalog, onClose, onSaved }) => {
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [permissions, setPermissions] = useState(role?.permissions ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  // Administrateur (rôle système) : seules ses sections se règlent ; nom et description sont fixes.
  const systemAdmin = role?.systemKey === 'administrateur';

  const toggle = (key) => {
    const next = permissions.includes(key) ? permissions.filter((k) => k !== key) : [...permissions, key];
    // Décocher une section retire ses gestes sensibles ; « Comptes clients » coche aussi « Clients ».
    setPermissions(normalizePermissions(next));
  };

  const groups = [...new Set(catalog.map((p) => p.group))];
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const data = { name: name.trim(), description: description.trim() || null, permissions };
      if (role) await updateRole(role.id, systemAdmin ? { ...data, name: role.name } : data); else await createRole(data);
      await refreshAccessCache().catch(() => {});
      onSaved(role ? `Rôle « ${data.name} » enregistré.` : `Rôle « ${data.name} » créé.`);
    } catch (e) {
      setError(getErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <AdminModal open wide title={role ? `Modifier « ${role.name} »` : 'Nouveau rôle'}
      subtitle={systemAdmin ? 'Cochez les sections auxquelles les administrateurs ont accès.' : 'Cochez les sections que ce rôle peut ouvrir.'}
      submitLabel={role ? 'Enregistrer' : 'Créer le rôle'} busy={busy} error={error}
      submitDisabled={name.trim().length < 2 || (systemAdmin && permissions.length === 0)} onSubmit={submit} onCancel={onClose}>
      {systemAdmin ? (
        <p className="amodal__note">Rôle système : son nom ne change pas. Il garde au moins une section, et vous seul (super-admin) pouvez régler ses accès.</p>
      ) : (
        <>
          <label className="field">
            <span>Nom du rôle</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Ex. Préparateur commandes" />
          </label>
          <label className="field">
            <span>Description (facultatif)</span>
            <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={300} />
          </label>
        </>
      )}
      <div className="perm-grid">
        {groups.map((g) => (
          <fieldset key={g} className="perm-grid__group">
            <legend>{g}</legend>
            {catalog.filter((p) => p.group === g).map((p) => {
              const disabled = Boolean(p.parent) && !permissions.includes(p.parent);
              return (
                <label key={p.key} className={`check perm-grid__item ${p.parent ? 'perm-grid__item--sub' : ''}`} title={p.description}>
                  <input type="checkbox" checked={permissions.includes(p.key)} disabled={disabled} onChange={() => toggle(p.key)} />
                  <span>{p.label}{p.description && <small>{p.description}</small>}</span>
                </label>
              );
            })}
          </fieldset>
        ))}
      </div>
      <p className="amodal__note">
        {systemAdmin
          ? (permissions.length ? `${permissions.length} section${permissions.length > 1 ? 's' : ''} cochée${permissions.length > 1 ? 's' : ''}.` : 'Cochez au moins une section.')
          : (permissions.length ? 'Ce rôle ouvre l’administration.' : 'Sans section cochée, ce rôle n’ouvre pas l’administration.')}
        {' '}Les comptes concernés voient le changement de sections tout de suite ; l’ouverture ou la fermeture de l’administration suit au prochain renouvellement de leur jeton (au plus tard dans l’heure).
      </p>
    </AdminModal>
  );
};

// ---------------------------------------------------------------- Page

// Rôles (super-admin) : cartes des rôles système et personnalisés, création, modification, suppression ;
// onglet Journal : toutes les actions faites sur les comptes et les rôles.
const RolesAdminPage = () => {
  const access = useAdminAccess();
  const [params, setParams] = useSearchParams();
  const tab = params.get('onglet') === 'journal' ? 'journal' : 'roles';
  const [data, setData] = useState(null);
  const [audit, setAudit] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [editing, setEditing] = useState(null);    // { role } (role null : nouveau)
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError(null);
    return getRoles().then(({ data: d }) => setData(d)).catch((e) => setError(getErrorMessage(e)));
  }, []);

  useEffect(() => { if (access.isSuperAdmin) load(); }, [access.isSuperAdmin, load]);
  useEffect(() => {
    if (tab !== 'journal' || !access.isSuperAdmin) return;
    getAudit({ pageSize: 100 }).then(({ data: d }) => setAudit(d)).catch((e) => setError(getErrorMessage(e)));
  }, [tab, access.isSuperAdmin, notice]);

  if (access.loaded && !access.isSuperAdmin) {
    return <section className="apage"><div className="alert alert--error" role="alert">Les rôles sont réservés au super-admin.</div></section>;
  }

  const confirmDelete = async () => {
    setBusy(true);
    try {
      const { data: r } = await deleteRole(removing.id);
      await refreshAccessCache().catch(() => {});
      setNotice(`Rôle « ${removing.name} » supprimé${r.accounts ? ` : ${r.accounts} compte${r.accounts > 1 ? 's' : ''} repassé${r.accounts > 1 ? 's' : ''} en client` : ''}.`);
      setRemoving(null);
      load();
    } catch (e) {
      setError(getErrorMessage(e));
      setRemoving(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="apage apage--wide">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Rôles</h1>
          <p className="apage__sub">Qui peut ouvrir quelles sections de l’administration. Un rôle s’attribue depuis la liste des clients (icône bouclier).</p>
        </div>
        {tab === 'roles' && (
          <button type="button" className="abtn abtn--primary" onClick={() => setEditing({ role: null })} disabled={!data}>
            <Icon name="plus" size={18} /> Nouveau rôle
          </button>
        )}
      </header>

      <div className="segmented" role="tablist" aria-label="Rôles et journal">
        <button type="button" role="tab" aria-selected={tab === 'roles'} className={`segmented__btn ${tab === 'roles' ? 'is-active' : ''}`}
          onClick={() => setParams({}, { replace: true })}>Rôles</button>
        <button type="button" role="tab" aria-selected={tab === 'journal'} className={`segmented__btn ${tab === 'journal' ? 'is-active' : ''}`}
          onClick={() => setParams({ onglet: 'journal' }, { replace: true })}>Journal</button>
      </div>

      {notice && <div className="alert alert--success roles__notice" role="status">{notice}</div>}
      {error && <div className="alert alert--error roles__notice" role="alert">{error}</div>}

      {tab === 'roles' && !data && !error && <p className="state">Chargement des rôles…</p>}
      {tab === 'roles' && data && (
        <ul className="role-cards">
          {data.roles.map((r) => (
            <li key={r.id} className={`role-card ${r.isSystem ? 'role-card--system' : ''}`}>
              <div className="role-card__head">
                <h2 className="role-card__name">{r.name}</h2>
                <span className="role-card__badges">
                  {r.isSystem && <span className="tag tag--draft">Système</span>}
                  {r.opensAdmin && <span className="tag tag--gold">Accès admin</span>}
                </span>
              </div>
              <p className="role-card__count">{r.accounts} compte{r.accounts > 1 ? 's' : ''}</p>
              <p className="role-card__desc">{r.isSystem ? SYSTEM_TEXT[r.systemKey] : r.description || 'Rôle personnalisé.'}</p>
              {(!r.isSystem || r.editable) && (
                <ul className="role-card__perms" aria-label={`Sections du rôle ${r.name}`}>
                  {r.allSections ? <li>Toutes les sections</li>
                    : r.permissions.length ? r.permissions.map((k) => <li key={k}>{permissionLabel(k)}</li>) : <li className="muted">Aucune section</li>}
                </ul>
              )}
              {(!r.isSystem || r.editable) && (
                <div className="role-card__actions">
                  <button type="button" className="iconbtn" title="Modifier" aria-label={`Modifier le rôle ${r.name}`} onClick={() => setEditing({ role: r })}>
                    <Icon name="pencil" size={18} />
                  </button>
                  {!r.isSystem && (
                    <button type="button" className="iconbtn iconbtn--danger" title="Supprimer" aria-label={`Supprimer le rôle ${r.name}`} onClick={() => setRemoving(r)}>
                      <Icon name="trash" size={18} />
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {tab === 'journal' && (audit ? <AuditLog items={audit.items} showTarget /> : !error && <p className="state">Chargement du journal…</p>)}

      {editing && data && (
        <RoleFormDialog role={editing.role} catalog={data.permissions} onClose={() => setEditing(null)}
          onSaved={(msg) => { setEditing(null); setNotice(msg); load(); }} />
      )}
      {removing && (
        <ConfirmDialog open title={`Supprimer le rôle « ${removing.name} » ?`} confirmLabel="Supprimer le rôle" busy={busy}
          onConfirm={confirmDelete} onCancel={() => setRemoving(null)}>
          <p>
            {removing.accounts
              ? `${removing.accounts} compte${removing.accounts > 1 ? 's' : ''} repasser${removing.accounts > 1 ? 'ont' : 'a'} en simple client et perdr${removing.accounts > 1 ? 'ont' : 'a'} l’accès à l’administration.`
              : 'Aucun compte n’a ce rôle.'}
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
};

export default RolesAdminPage;
