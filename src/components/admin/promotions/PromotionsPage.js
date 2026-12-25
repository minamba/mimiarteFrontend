import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createPromoOffer, deletePromoOffer, getAdminPromotions, previewPromoOffer, updatePromoOffer,
} from '../../../lib/api/promotionApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { resetPromotionsCache } from '../../../lib/hooks/usePromotions';
import Icon from '../../Icons';
import ConfirmDialog from '../ConfirmDialog';
import PromoHistory from './PromoHistory';
import { MultiPicker, targetNames, useCatalog } from './TargetPicker';
import {
  LEGACY_TARGETS, autoBannerText, OFFER_STATUS, OFFER_TARGETS, OTHER_LANGS, discountLabel, emptyOffer, euros,
  offerBody, offerProblem, offerStatus, offerToForm, periodLabel,
} from './promoFormat';
import '../../promotions/promotions.css';

// Admin · Promotions (droit « promotions », super-admin d'office), refait le 24/12/2026 : une promotion vise une ou
// plusieurs collections (tous leurs tableaux) ou un ou plusieurs tableaux, et s'affiche dans le bandeau sous la
// navigation (plusieurs promotions actives : elles défilent). Plus de visuel à la place du héros.
// Prix barré légal (le plus bas des 30 jours, Omnibus), mention et historique des prix : inchangés, calculés par le serveur.

export { offerBody } from './promoFormat';

const Switch = ({ checked, onChange, label, hint, disabled = false }) => (
  <label className={`switch ${disabled ? 'is-disabled' : ''}`}>
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    <span className="switch__track" aria-hidden="true" />
    <span className="switch__text">{label}{hint && <small>{hint}</small>}</span>
  </label>
);

// Aperçu du bandeau tel qu'il s'affichera sur le site (texte français).
const BannerPreview = ({ text, countdown }) => (
  <div className="promobar promo-admin__barpreview" aria-label="Aperçu du bandeau">
    <div className="promobar__inner">
      <div className="promobar__track">
        <div className="promobar__item is-active">
          <span className="promobar__link">
            <span className="promobar__mark" aria-hidden="true" />
            <span className="promobar__text">{text || 'Texte du bandeau'}</span>
            {countdown && <span className="promobar__countdown">Fin de l’offre dans … j … h</span>}
            <span className="promobar__cta">Voir l’offre <Icon name="arrowRight" size={13} /></span>
          </span>
        </div>
      </div>
    </div>
  </div>
);

export const OfferForm = ({ initial, catalog, busy, onSave, onCancel }) => {
  const [f, setF] = useState(initial);
  const [problem, setProblem] = useState(null);
  const [preview, setPreview] = useState(null);
  const [previewing, setPreviewing] = useState(false);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const legacy = !OFFER_TARGETS.some(([k]) => k === f.target);

  const submit = (e) => {
    e.preventDefault();
    const p = offerProblem(f);
    setProblem(p);
    if (!p) onSave(f);
  };
  const runPreview = async () => {
    setProblem(null); setPreviewing(true);
    try { setPreview((await previewPromoOffer(offerBody(f))).data); } catch (e) { setProblem(getErrorMessage(e)); } finally { setPreviewing(false); }
  };

  return (
    <form onSubmit={submit} noValidate aria-label={f.id ? 'Modifier la promotion' : 'Nouvelle promotion'}>
      <div className="tform__grid">
        <fieldset className="tform__card">
          <legend>La promotion</legend>
          <Switch checked={f.enabled} onChange={(v) => set({ enabled: v })} label="Promotion allumée"
            hint="Éteinte, elle ne s’applique nulle part, même pendant ses dates." />
          <label className="field">
            <span>Nom (interne)</span>
            <input required maxLength={120} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ex. Hiver Horizons" />
          </label>
          <div className="field">
            <span>Réduction</span>
            <div className="promo-admin__value">
              <div className="segmented" role="group" aria-label="Type de réduction">
                {[['percent', '%'], ['amount', '€']].map(([k, l]) => (
                  <button key={k} type="button" className={`segmented__btn ${f.kind === k ? 'is-active' : ''}`} aria-pressed={f.kind === k}
                    onClick={() => set({ kind: k })}>{k === 'percent' ? 'Pourcentage' : 'Montant'} ({l})</button>
                ))}
              </div>
              <input aria-label="Valeur de la réduction" inputMode="decimal" required value={f.value} style={{ maxWidth: '8rem' }}
                onChange={(e) => set({ value: e.target.value })} placeholder={f.kind === 'percent' ? '20' : '15,00'} />
            </div>
            <small>{f.kind === 'percent' ? 'Pourcentage du prix de chaque tableau concerné (90 % au plus).' : 'Montant retiré du prix de chaque exemplaire concerné.'}</small>
          </div>
          <div className="promo-admin__row">
            <label className="field">
              <span>Début <small>(facultatif)</small></span>
              <input type="datetime-local" value={f.startsAt} onChange={(e) => set({ startsAt: e.target.value })} />
            </label>
            <label className="field">
              <span>Fin <small>(facultatif)</small></span>
              <input type="datetime-local" value={f.endsAt}
                onChange={(e) => set({ endsAt: e.target.value, showCountdown: e.target.value ? f.showCountdown : false })} />
            </label>
          </div>
          <Switch checked={f.showCountdown && Boolean(f.endsAt)} disabled={!f.endsAt} onChange={(v) => set({ showCountdown: v })}
            label="Compte à rebours" hint={f.endsAt ? 'Dans le bandeau et sur la fiche, jusqu’à la vraie date de fin.' : 'Indiquez d’abord une date de fin.'} />
        </fieldset>

        <fieldset className="tform__card">
          <legend>Tableaux concernés</legend>
          <div className="segmented" role="group" aria-label="Cible" style={{ marginBottom: '1rem' }}>
            {OFFER_TARGETS.map(([k, l]) => (
              <button key={k} type="button" className={`segmented__btn ${f.target === k ? 'is-active' : ''}`} aria-pressed={f.target === k}
                onClick={() => set({ target: k, targetKeys: f.target === k ? f.targetKeys : [] })}>{l}</button>
            ))}
          </div>
          {legacy && (
            <p className="alert alert--warn">
              Ancienne cible « {LEGACY_TARGETS[f.target] ?? f.target} » : choisissez des collections ou des tableaux pour enregistrer.
            </p>
          )}
          {f.target === 'collections' && (
            <MultiPicker label="Collections" items={catalog.collections} value={f.targetKeys} onChange={(keys) => set({ targetKeys: keys })} />
          )}
          {f.target === 'artworks' && (
            <MultiPicker label="Tableaux" searchable placeholder="Titre ou collection" items={catalog.artworks} value={f.targetKeys}
              onChange={(keys) => set({ targetKeys: keys })} />
          )}
          <p className="field__hint">Une collection : tous ses tableaux, y compris ceux ajoutés plus tard. Un seul tarif réduit par article (le plus avantageux).</p>
        </fieldset>

        <fieldset className="tform__card">
          <legend>Mention près du prix</legend>
          <label className="field">
            <span>Français <small>(obligatoire, ex. « Offre d’hiver »)</small></span>
            <input required maxLength={60} value={f.mention} onChange={(e) => set({ mention: e.target.value })} />
          </label>
          <div className="promo-admin__langs">
            {OTHER_LANGS.map(([l, name]) => (
              <label key={l} className="field">
                <span>En {name} <small>(vide = traduit automatiquement)</small></span>
                <input maxLength={60} lang={l} dir={l === 'ar' ? 'rtl' : undefined} value={f.mentions?.[l] ?? ''}
                  onChange={(e) => set({ mentions: { ...f.mentions, [l]: e.target.value } })} />
              </label>
            ))}
          </div>
          <p className="field__hint">
            À l’enregistrement, les langues laissées vides sont traduites automatiquement depuis le français
            (et retraduites si vous changez le texte français). Une traduction tapée à la main est gardée.
          </p>
        </fieldset>

        <fieldset className="tform__card">
          <legend>Bandeau</legend>
          <Switch checked={f.showInBanner} onChange={(v) => set({ showInBanner: v })} label="Afficher dans le bandeau"
            hint="Sous la barre de navigation, pendant les dates de la promotion. Plusieurs promotions : elles défilent." />
          {f.showInBanner && (
            <>
              <BannerPreview text={autoBannerText(f, catalog)} countdown={f.showCountdown && Boolean(f.endsAt)} />
              <p className="field__hint">Texte automatique (réduction + tableau ou collection), traduit dans toutes les langues du site.
                Lien : une seule collection → sa page ; un seul tableau → sa fiche ; sinon pas de lien.</p>
            </>
          )}
        </fieldset>
      </div>

      {preview && (
        <div className="tform__card promo-admin__preview" aria-label="Prévisualisation">
          <p><strong>{preview.touched}</strong> tableau(x) concerné(s){preview.touched > (preview.sample?.length ?? 0) && ` (${preview.sample.length} montrés)`}.</p>
          <div className="ptable__wrap">
            <table className="ptable">
              <thead><tr><th>Tableau</th><th>À partir de</th><th>Avec la promotion</th><th>Prix barré (30 j)</th></tr></thead>
              <tbody>
                {(preview.sample ?? []).map((r) => (
                  <tr key={r.id}>
                    <td>{r.title}{r.collectionName && <small className="muted"> · {r.collectionName}</small>}</td>
                    <td>{euros(r.from)}</td><td>{euros(r.fromDiscounted)}</td>
                    <td>{r.reference == null ? 'aucun (historique < 30 j)' : euros(r.reference)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {problem && <div className="alert alert--error" role="alert">{problem}</div>}
      <div className="tform__actions">
        <button type="button" className="abtn abtn--ghost" onClick={onCancel} disabled={busy}>Annuler</button>
        <button type="button" className="abtn abtn--ghost" onClick={runPreview} disabled={busy || previewing || !f.targetKeys.length}>
          {previewing ? 'Calcul…' : 'Prévisualiser les prix'}
        </button>
        <button type="submit" className="abtn abtn--primary" disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
      </div>
    </form>
  );
};

const PromotionsPage = () => {
  const catalog = useCatalog();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);     // formulaire ouvert (nouvelle ou existante)
  const [removing, setRemoving] = useState(null);   // promotion à supprimer (confirmation)
  const topRef = useRef(null);

  const reload = useCallback(() => getAdminPromotions()
    .then(({ data: d }) => { setData({ offers: d?.offers ?? [], events: d?.events ?? [] }); setError(null); })
    .catch((e) => setError(getErrorMessage(e))), []);
  useEffect(() => { reload(); }, [reload]);

  const run = async (fn, ok) => {
    setBusy(true); setError(null); setNotice(null);
    try { await fn(); setNotice(ok); resetPromotionsCache(); await reload(); return true; } catch (e) { setError(getErrorMessage(e)); return false; } finally { setBusy(false); }
  };
  const open = (o) => { setNotice(null); setError(null); setEditing(o ? offerToForm(o) : emptyOffer()); topRef.current?.scrollIntoView?.({ block: 'start' }); };
  const save = async (f) => {
    const body = offerBody(f);
    const done = await run(() => (f.id ? updatePromoOffer(f.id, body) : createPromoOffer(body)), f.id ? 'Promotion enregistrée.' : 'Promotion créée.');
    if (done) setEditing(null);
  };
  const toggle = (o) => run(() => updatePromoOffer(o.id, { ...offerBody(offerToForm(o)), enabled: !o.enabled }),
    o.enabled ? `« ${o.name} » éteinte.` : `« ${o.name} » allumée.`);

  const targetLabel = (o) => {
    if (!OFFER_TARGETS.some(([k]) => k === o.target)) return LEGACY_TARGETS[o.target] ?? o.target;
    const n = o.targetKeys?.length ?? 0;
    const kind = o.target === 'collections' ? `Collection${n > 1 ? 's' : ''}` : `Tableau${n > 1 ? 'x' : ''}`;
    return `${kind} : ${targetNames(catalog, o.target, o.targetKeys)}`;
  };

  return (
    <section className="apage apage--wide promo-admin" ref={topRef}>
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Promotions</h1>
          <p className="apage__sub">
            Réductions sur des collections ou des tableaux, annoncées dans le bandeau sous la navigation du site.
            Une seule promotion s’applique par article (la plus avantageuse).
          </p>
        </div>
        {!editing && (
          <button type="button" className="abtn abtn--primary" onClick={() => open(null)} disabled={busy}>
            <Icon name="plus" size={18} /> Nouvelle promotion
          </button>
        )}
      </header>

      {error && <div className="alert alert--error" role="alert">{error}</div>}
      {notice && <div className="alert alert--success" role="status">{notice}</div>}

      {editing ? (
        <>
          <h2 className="cdetail__title">{editing.id ? `Modifier « ${editing.name} »` : 'Nouvelle promotion'}</h2>
          <OfferForm key={editing.id ?? 'new'} initial={editing} catalog={catalog} busy={busy} onSave={save} onCancel={() => setEditing(null)} />
        </>
      ) : (
        <>
          {!data && !error && <p className="state">Chargement des promotions…</p>}
          {data && data.offers.length === 0 && (
            <div className="empty">
              <p className="empty__title">Aucune promotion pour l’instant</p>
              <p>Créez une promotion sur une collection ou quelques tableaux : elle s’affichera dans le bandeau du site.</p>
            </div>
          )}
          {data && data.offers.length > 0 && (
            <div className="ptable__wrap">
              <table className="ptable ptable--cards">
                <thead>
                  <tr>
                    <th scope="col">Promotion</th><th scope="col">Réduction</th><th scope="col">Cible</th><th scope="col">Dates</th>
                    <th scope="col">Statut</th><th scope="col">Allumée</th><th scope="col" className="ptable__actions"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.offers.map(({ offer: o, activeNow }) => {
                    const [label, tone] = OFFER_STATUS[offerStatus(o, activeNow)];
                    return (
                      <tr key={o.id}>
                        <td>
                          <strong>{o.name}</strong>
                          {o.mention && <> <span className="promo-badge">{o.mention}</span></>}
                          {o.showInBanner && <span className="ptable__note">Bandeau : {autoBannerText(o, catalog)}</span>}
                        </td>
                        <td>{discountLabel(o.kind, o.value)}</td>
                        <td style={{ whiteSpace: 'normal' }}>{targetLabel(o)}</td>
                        <td>{periodLabel(o.startsAtUtc, o.endsAtUtc)}{o.showCountdown && <span className="ptable__note">compte à rebours</span>}</td>
                        <td><span className={`tag ${tone}`}>{label}</span></td>
                        <td>
                          <label className="switch" title={o.enabled ? 'Éteindre' : 'Allumer'}>
                            <input type="checkbox" checked={Boolean(o.enabled)} disabled={busy} onChange={() => toggle(o)}
                              aria-label={`${o.enabled ? 'Éteindre' : 'Allumer'} « ${o.name} »`} />
                            <span className="switch__track" aria-hidden="true" />
                          </label>
                        </td>
                        <td className="ptable__actions ptable__actions--icons">
                          <span className="acct-actions promo-admin__row-actions">
                            <button type="button" className="iconbtn" disabled={busy} onClick={() => open(o)}
                              title="Modifier" aria-label={`Modifier la promotion ${o.name}`}><Icon name="pencil" size={18} /></button>
                            <button type="button" className="iconbtn iconbtn--danger" disabled={busy} onClick={() => setRemoving(o)}
                              title="Supprimer" aria-label={`Supprimer la promotion ${o.name}`}><Icon name="trash" size={18} /></button>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div style={{ marginTop: '2rem' }}><PromoHistory refreshKey={data} /></div>
        </>
      )}

      <ConfirmDialog open={Boolean(removing)} title={`Supprimer « ${removing?.name ?? ''} » ?`} confirmLabel="Supprimer" busy={busy}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => { const o = removing; await run(() => deletePromoOffer(o.id), `« ${o.name} » supprimée.`); setRemoving(null); }}>
        <p>Les commandes déjà passées gardent leur prix. Pour l’arrêter sans la perdre, éteignez-la plutôt.</p>
      </ConfirmDialog>
    </section>
  );
};

export default PromotionsPage;
