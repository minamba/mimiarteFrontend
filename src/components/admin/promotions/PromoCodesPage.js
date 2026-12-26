import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createPromoCode, deletePromoCode, getPromoCodeRedemptions, getPromoCodes, updatePromoCode,
} from '../../../lib/api/promotionApi';
import { getErrorMessage } from '../../../lib/api/errors';
import Icon from '../../Icons';
import ConfirmDialog from '../ConfirmDialog';
import { CustomerPicker, MultiPicker, targetNames, useCatalog } from './TargetPicker';
import {
  CODE_ERRORS, CODE_SCOPES, CODE_STATUS, REDEMPTION_STATUS, codeBody, codeErrorCode, codeProblem, codeToForm, discountLabel,
  emptyCode, euros, fmtDate, normalizeCode, periodLabel, autoCodeBannerText, SITE_LANGS,
} from './promoFormat';
import '../../promotions/promotions.css';

// Admin · Codes promo (même droit que Promotions), 24/12/2026. Un code (ex. BIENVENUE10) vaut pour tout le site, des
// collections, des tableaux ou des clients précis ; il ne sert qu'UNE fois par personne (compte, e-mail, adresse ou
// carte : contrôlé par le serveur à la commande). Cumul avec les promotions au choix, code par code.
// Un code déjà utilisé ne se supprime pas : on le désactive (409 PROMO_CODE_USED).

const Switch = ({ checked, onChange, label, hint }) => (
  <label className="switch">
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    <span className="switch__track" aria-hidden="true" />
    <span className="switch__text">{label}{hint && <small>{hint}</small>}</span>
  </label>
);

export const scopeLabel = (c, catalog) => {
  const n = c.targetKeys?.length ?? 0;
  if (c.scope === 'site') return 'Tout le site';
  if (c.scope === 'customers') return `${n} client${n > 1 ? 's' : ''} précis`;
  const kind = c.scope === 'collections' ? `Collection${n > 1 ? 's' : ''}` : `Tableau${n > 1 ? 'x' : ''}`;
  return `${kind} : ${targetNames(catalog, c.scope, c.targetKeys)}`;
};

export const CodeForm = ({ initial, catalog, busy, error, onSave, onCancel }) => {
  const [f, setF] = useState(initial);
  const [problem, setProblem] = useState(null);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const submit = (e) => {
    e.preventDefault();
    const p = codeProblem(f);
    setProblem(p);
    if (!p) onSave(f);
  };
  const shown = problem ?? error;
  const taken = error === CODE_ERRORS.PROMO_CODE_TAKEN;

  return (
    <form onSubmit={submit} noValidate aria-label={f.id ? 'Modifier le code' : 'Nouveau code'}>
      <div className="tform__grid">
        <fieldset className="tform__card">
          <legend>Le code</legend>
          <Switch checked={f.enabled} onChange={(v) => set({ enabled: v })} label="Code actif" hint="Désactivé, il est refusé au panier." />
          <label className="field">
            <span>Code <small>(3 à 30 caractères : lettres, chiffres, « - », « _ »)</small></span>
            <input required className="promo-admin__code" value={f.code} maxLength={30} autoCapitalize="characters" spellCheck={false}
              aria-invalid={taken || undefined} onChange={(e) => set({ code: normalizeCode(e.target.value) })} placeholder="BIENVENUE10" />
            {taken && <small className="field__error">{CODE_ERRORS.PROMO_CODE_TAKEN}</small>}
          </label>
          <label className="field">
            <span>Description interne <small>(jamais affichée au client · {f.description.length} / 200)</small></span>
            <input maxLength={200} value={f.description} onChange={(e) => set({ description: e.target.value })}
              placeholder="Ex. Newsletter de janvier" />
          </label>
          <div className="field">
            <span>Réduction</span>
            <div className="promo-admin__value">
              <div className="segmented" role="group" aria-label="Type de réduction">
                {[['percent', 'Pourcentage (%)'], ['amount', 'Montant (€)']].map(([k, l]) => (
                  <button key={k} type="button" className={`segmented__btn ${f.kind === k ? 'is-active' : ''}`} aria-pressed={f.kind === k}
                    onClick={() => set({ kind: k })}>{l}</button>
                ))}
              </div>
              <input aria-label="Valeur de la réduction" inputMode="decimal" value={f.value} style={{ maxWidth: '8rem' }}
                onChange={(e) => set({ value: e.target.value })} placeholder={f.kind === 'percent' ? '10' : '15,00'} />
            </div>
            <small>{f.kind === 'percent' ? 'Sur chaque tableau concerné (100 % = tableau offert).' : 'Montant réparti sur les tableaux concernés du panier.'} Le total payé ne descend jamais sous 0 €.</small>
          </div>
          <div className="promo-admin__row">
            <label className="field">
              <span>Début <small>(facultatif)</small></span>
              <input type="datetime-local" value={f.startsAt} onChange={(e) => set({ startsAt: e.target.value })} />
            </label>
            <label className="field">
              <span>Fin <small>(facultatif)</small></span>
              <input type="datetime-local" value={f.endsAt} onChange={(e) => set({ endsAt: e.target.value })} />
            </label>
          </div>
        </fieldset>

        <fieldset className="tform__card">
          <legend>Portée et règles</legend>
          <div className="segmented" role="group" aria-label="Portée" style={{ marginBottom: '1rem', flexWrap: 'wrap' }}>
            {CODE_SCOPES.map(([k, l]) => (
              <button key={k} type="button" className={`segmented__btn ${f.scope === k ? 'is-active' : ''}`} aria-pressed={f.scope === k}
                onClick={() => set({ scope: k, targetKeys: f.scope === k ? f.targetKeys : [] })}>{l}</button>
            ))}
          </div>
          {f.scope === 'collections' && (
            <MultiPicker label="Collections" items={catalog.collections} value={f.targetKeys} onChange={(keys) => set({ targetKeys: keys })} />
          )}
          {f.scope === 'artworks' && (
            <MultiPicker label="Tableaux" searchable placeholder="Titre ou collection" items={catalog.artworks} value={f.targetKeys}
              onChange={(keys) => set({ targetKeys: keys })} />
          )}
          {f.scope === 'customers' && <CustomerPicker value={f.targetKeys} onChange={(keys) => set({ targetKeys: keys })} />}
          <Switch checked={f.stackable} onChange={(v) => set({ stackable: v })} label="Cumulable avec les promotions"
            hint={f.stackable ? 'Le code s’ajoute au prix déjà réduit par une promotion.' : 'Sur un tableau en promotion, seule la plus forte des deux réductions s’applique.'} />
          <Switch checked={f.firstOrderOnly} onChange={(v) => set({ firstOrderOnly: v })} label="Réservé à une première commande"
            hint="Seuls les nouveaux clients peuvent l’utiliser : refusé si la personne (compte, e-mail ou adresse) a déjà payé une commande." />
          <Switch checked={f.unlimitedPerPerson} onChange={(v) => set({ unlimitedPerPerson: v })} label="Utilisable plusieurs fois par la même personne"
            hint={f.unlimitedPerPerson ? 'Une même personne peut s’en servir à chaque commande, sans limite.' : 'Décoché : chaque personne (compte, e-mail ou adresse) ne peut l’utiliser qu’une seule fois.'} />
          {f.scope !== 'customers' && (
            <Switch checked={f.showInBanner} onChange={(v) => set({ showInBanner: v })} label="Afficher dans le bandeau"
              hint={f.showInBanner
                ? `Bandeau sous la navigation, traduit dans toutes les langues : « ${autoCodeBannerText(f, catalog)} », avec un bouton « Copier ».`
                : 'Annonce le code sous la barre de navigation tant qu’il est actif (texte automatique et traduit).'} />
          )}
          {f.scope !== 'customers' && f.showInBanner && (
            <fieldset className="promo-admin__banner-langs">
              <legend>Langues du bandeau</legend>
              <div className="promo-admin__lang-chips">
                {SITE_LANGS.map(([l, name]) => (
                  <label key={l} className="promo-admin__lang-chip">
                    <input type="checkbox" checked={(f.bannerLangs ?? []).includes(l)}
                      onChange={(e) => set({ bannerLangs: e.target.checked
                        ? [...(f.bannerLangs ?? []), l]
                        : (f.bannerLangs ?? []).filter((x) => x !== l) })} />
                    {name}
                  </label>
                ))}
              </div>
              <p className="field__hint">
                Aucune case cochée = toutes les langues. Le code reste accepté au panier dans toutes les langues :
                seul le bandeau est limité.
              </p>
            </fieldset>
          )}
          <label className="field">
            <span>Plafond total d’utilisations <small>(vide = pas de plafond)</small></span>
            <input inputMode="numeric" value={f.maxUses} onChange={(e) => set({ maxUses: e.target.value.replace(/\D/g, '') })} placeholder="Illimité"
              style={{ maxWidth: '10rem' }} />
            <small>Nombre de commandes, tous clients confondus, après lequel le code s’arrête (ex. 50 = les 50 premiers).
              {f.unlimitedPerPerson ? 'Chaque personne peut l’utiliser autant de fois qu’elle veut.' : 'Chaque personne ne peut l’utiliser qu’une seule fois.'}</small>
          </label>
        </fieldset>
      </div>

      {shown && !taken && <div className="alert alert--error" role="alert">{shown}</div>}
      <div className="tform__actions">
        <button type="button" className="abtn abtn--ghost" onClick={onCancel} disabled={busy}>Annuler</button>
        <button type="submit" className="abtn abtn--primary" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </form>
  );
};

// Utilisations d'un code : commande, client, remise, statut, signalement (même carte réutilisée par un autre code).
export const Redemptions = ({ code, onClose }) => {
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    getPromoCodeRedemptions(code.id)
      .then(({ data }) => { if (alive) setItems(data?.items ?? []); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); });
    return () => { alive = false; };
  }, [code.id]);
  return (
    <article className="tform__card" aria-label={`Utilisations du code ${code.code}`}>
      <div className="soc__card-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <h2 className="cdetail__title">Utilisations de <span className="promo-admin__code">{code.code}</span></h2>
        <button type="button" className="abtn abtn--ghost abtn--sm" onClick={onClose}>Fermer</button>
      </div>
      {error && <div className="alert alert--error" role="alert">{error}</div>}
      {!items && !error && <p className="state">Chargement…</p>}
      {items && items.length === 0 && <p className="field__hint">Ce code n’a encore servi à aucune commande.</p>}
      {items && items.length > 0 && (
        <div className="ptable__wrap" style={{ marginBottom: '1rem' }}>
          <table className="ptable ptable--cards">
            <thead><tr><th scope="col">Commande</th><th scope="col">Client</th><th scope="col">Remise</th><th scope="col">Statut</th><th scope="col">Date</th><th scope="col">Signalée</th></tr></thead>
            <tbody>
              {items.map((r, i) => (
                <tr key={`${r.orderNumber}-${i}`}>
                  <td><Link to={`/admin/orders?q=${encodeURIComponent(r.orderNumber)}`}>{r.orderNumber}</Link></td>
                  <td style={{ whiteSpace: 'normal' }}>{r.customerName ? <>{r.customerName}<span className="ptable__note">{r.email}</span></> : r.email}</td>
                  <td>−{euros(r.discount)}</td>
                  <td><span className={`tag ${r.status === 'used' ? 'tag--online' : 'tag--draft'}`}>{REDEMPTION_STATUS[r.status] ?? r.status}</span></td>
                  <td>{fmtDate(r.at) ?? '—'}</td>
                  <td>{r.flagged
                    ? <span className="tag tag--danger" title="La même carte a déjà servi pour ce code (journal de la commande et alerte Telegram)">Carte déjà utilisée</span>
                    : <span className="muted">Non</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </article>
  );
};

const PromoCodesPage = () => {
  const catalog = useCatalog();
  const [codes, setCodes] = useState(null);
  const [error, setError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [usesOf, setUsesOf] = useState(null);
  const [removing, setRemoving] = useState(null);
  const topRef = useRef(null);

  const reload = useCallback(() => getPromoCodes()
    .then(({ data }) => { setCodes(data?.codes ?? []); setError(null); })
    .catch((e) => setError(getErrorMessage(e))), []);
  useEffect(() => { reload(); }, [reload]);

  const explain = (e) => CODE_ERRORS[codeErrorCode(e)] ?? getErrorMessage(e);
  const open = (c) => {
    setNotice(null); setError(null); setFormError(null); setUsesOf(null);
    setEditing(c ? codeToForm(c) : emptyCode());
    topRef.current?.scrollIntoView?.({ block: 'start' });
  };
  // Langue du bandeau : où le code est annoncé (il reste accepté au panier dans toutes les langues).
  const bannerLangsLabel = (c) => {
    if (!c.showInBanner) return <span className="muted">Pas dans le bandeau</span>;
    if (!c.bannerLangs?.length) return 'Toutes';
    return SITE_LANGS.filter(([l]) => c.bannerLangs.includes(l)).map(([, n]) => n[0].toUpperCase() + n.slice(1)).join(', ');
  };
  // Dupliquer : nouveau code avec tous les réglages de l'original ; seul le texte du code est à saisir (il doit être unique).
  const duplicate = (c) => {
    open(null);
    setEditing({ ...codeToForm(c), id: null, code: '', copyOf: c.code });
  };
  const save = async (f) => {
    setBusy(true); setFormError(null); setNotice(null);
    try {
      const body = codeBody(f);
      if (f.id) await updatePromoCode(f.id, body); else await createPromoCode(body);
      setNotice(f.id ? `Code ${body.code} enregistré.` : `Code ${body.code} créé.`);
      setEditing(null);
      await reload();
    } catch (e) { setFormError(explain(e)); } finally { setBusy(false); }
  };
  const setEnabled = async (c, enabled) => {
    setBusy(true); setError(null); setNotice(null);
    try {
      await updatePromoCode(c.id, { ...codeBody(codeToForm(c)), enabled });
      setNotice(enabled ? `Code ${c.code} activé.` : `Code ${c.code} désactivé.`);
      await reload();
    } catch (e) { setError(explain(e)); } finally { setBusy(false); }
  };
  const remove = async () => {
    const c = removing;
    setBusy(true); setError(null); setNotice(null);
    try {
      await deletePromoCode(c.id);
      setNotice(`Code ${c.code} supprimé.`);
      setRemoving(null);
      await reload();
    } catch (e) {
      if (codeErrorCode(e) === 'PROMO_CODE_USED') setRemoving({ ...c, uses: Math.max(1, c.uses ?? 0) });   // proposer la désactivation
      else { setError(explain(e)); setRemoving(null); }
    } finally { setBusy(false); }
  };
  const used = (c) => (c?.uses ?? 0) + (c?.reserved ?? 0) > 0;

  return (
    <section className="apage apage--wide promo-admin" ref={topRef}>
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Codes promo</h1>
          <p className="apage__sub">
            Codes saisis au panier (ex. BIENVENUE10), sur tout le site, des collections, des tableaux ou des clients précis.
            Par défaut, chaque personne ne peut utiliser un même code qu’une seule fois (sauf option « plusieurs fois »).
          </p>
        </div>
        {!editing && (
          <button type="button" className="abtn abtn--primary" onClick={() => open(null)} disabled={busy}>
            <Icon name="plus" size={18} /> Nouveau code
          </button>
        )}
      </header>

      {error && <div className="alert alert--error" role="alert">{error}</div>}
      {notice && <div className="alert alert--success" role="status">{notice}</div>}

      {editing ? (
        <>
          <h2 className="cdetail__title">{editing.id ? `Modifier le code ${editing.code}` : editing.copyOf ? `Nouveau code (copie de ${editing.copyOf})` : 'Nouveau code'}</h2>
          <CodeForm key={editing.id ?? `new-${editing.copyOf ?? ''}`} initial={editing} catalog={catalog} busy={busy} error={formError} onSave={save}
            onCancel={() => { setEditing(null); setFormError(null); }} />
        </>
      ) : (
        <>
          {usesOf && <Redemptions code={usesOf} onClose={() => setUsesOf(null)} />}
          {!codes && !error && <p className="state">Chargement des codes…</p>}
          {codes && codes.length === 0 && (
            <div className="empty">
              <p className="empty__title">Aucun code promo pour l’instant</p>
              <p>Créez un code de bienvenue, un code pour une collection ou un code réservé à quelques clients.</p>
            </div>
          )}
          {codes && codes.length > 0 && (
            <div className="ptable__wrap">
              <table className="ptable ptable--cards">
                <thead>
                  <tr>
                    <th scope="col">Code</th><th scope="col">Réduction</th><th scope="col">Portée</th><th scope="col">Cumulable</th>
                    <th scope="col">Langue</th><th scope="col">Utilisations</th><th scope="col">Dates</th><th scope="col">Statut</th>
                    <th scope="col" className="ptable__actions"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {codes.map((c) => {
                    const [label, tone] = CODE_STATUS[c.status] ?? [c.status, 'tag--draft'];
                    return (
                      <tr key={c.id}>
                        <td>
                          <span className="promo-admin__code">{c.code}</span>
                          {c.description && <span className="ptable__note">{c.description}</span>}
                          {c.firstOrderOnly && <span className="ptable__note">Première commande seulement</span>}
                          {c.unlimitedPerPerson && <span className="ptable__note">Plusieurs fois par personne</span>}
                          {c.showInBanner && <span className="ptable__note">Affiché dans le bandeau</span>}
                        </td>
                        <td>{discountLabel(c.kind, c.value)}</td>
                        <td style={{ whiteSpace: 'normal' }}>{scopeLabel(c, catalog)}</td>
                        <td>{c.stackable ? 'Oui' : 'Non'}</td>
                        <td style={{ whiteSpace: 'normal' }}>{bannerLangsLabel(c)}</td>
                        <td>
                          <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setUsesOf(c)}
                            aria-label={`Utilisations du code ${c.code}`}>
                            {c.uses ?? 0} / {c.maxUses ?? '∞'}
                          </button>
                          {c.reserved > 0 && <span className="ptable__note">{c.reserved} en cours de paiement</span>}
                        </td>
                        <td>{periodLabel(c.startsAt, c.endsAt)}</td>
                        <td><span className={`tag ${tone}`}>{label}</span></td>
                        <td className="ptable__actions ptable__actions--icons">
                          <span className="acct-actions promo-admin__row-actions">
                            <button type="button" className="iconbtn" disabled={busy} onClick={() => open(c)}
                              title="Modifier" aria-label={`Modifier le code ${c.code}`}><Icon name="pencil" size={18} /></button>
                            <button type="button" className="iconbtn" disabled={busy} onClick={() => duplicate(c)}
                              title="Dupliquer" aria-label={`Dupliquer le code ${c.code}`}><Icon name="copy" size={18} /></button>
                            <button type="button" className="iconbtn" disabled={busy} onClick={() => setEnabled(c, !c.enabled)}
                              title={c.enabled ? 'Désactiver' : 'Activer'} aria-label={`${c.enabled ? 'Désactiver' : 'Activer'} le code ${c.code}`}>
                              <Icon name={c.enabled ? 'ban' : 'check'} size={18} />
                            </button>
                            <button type="button" className="iconbtn iconbtn--danger" disabled={busy} onClick={() => setRemoving(c)}
                              title="Supprimer" aria-label={`Supprimer le code ${c.code}`}><Icon name="trash" size={18} /></button>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Jamais utilisé : suppression. Déjà utilisé (ou refus 409 du serveur) : désactivation proposée à la place. */}
      <ConfirmDialog open={Boolean(removing)} busy={busy}
        title={used(removing) ? `Le code ${removing?.code ?? ''} a déjà servi` : `Supprimer le code ${removing?.code ?? ''} ?`}
        tone={used(removing) ? 'primary' : 'danger'}
        confirmLabel={used(removing) ? (removing?.enabled ? 'Désactiver le code' : 'Fermer') : 'Supprimer'}
        busyLabel={used(removing) ? 'Enregistrement…' : 'Suppression…'}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          if (!used(removing)) { await remove(); return; }
          const c = removing;
          setRemoving(null);
          if (c.enabled) await setEnabled(c, false);
        }}>
        {used(removing)
          ? <p>{CODE_ERRORS.PROMO_CODE_USED}{removing && !removing.enabled ? ' Il est déjà désactivé.' : ''}</p>
          : <p>Ce code n’a jamais servi : il sera supprimé définitivement.</p>}
      </ConfirmDialog>
    </section>
  );
};

export default PromoCodesPage;
