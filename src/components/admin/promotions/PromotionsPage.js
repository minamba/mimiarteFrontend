import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  createPromoOffer, createPromoVisual, deletePromoOffer, deletePromoVisual, getAdminPromotions, hidePromoVisual,
  previewPromoOffer, setPromoVisualVisibility, showPromoVisual, updatePromoOffer, updatePromoVisual,
} from '../../../lib/api/promotionApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { fetchArtworks } from '../../../lib/actions/artworkActions';
import { fetchCollections } from '../../../lib/actions/collectionActions';
import { mediaUrl } from '../../../lib/images/media';
import { resetPromotionsCache } from '../../../lib/hooks/usePromotions';
import '../../promotions/promotions.css';

// Admin · Promotions (droit « promotions », super-admin d'office). Fonctionnement repris des références de Min's
// (liste des bandeaux, un seul affiché à la fois ; réglages d'une offre), style MimiArte sobre.
// Les prix remisés et le prix barré légal (le plus bas des 30 jours) sont calculés par le serveur.

export const LANGS = [['fr', 'Français'], ['en', 'Anglais'], ['de', 'Allemand']];
export const SUPPORTS = [['papier', 'Tirage d’art encadré (papier)'], ['toile', 'Toile']];
export const TARGETS = [
  ['site', 'Tout le site'], ['collections', 'Une ou plusieurs collections'], ['artworks', 'Une ou plusieurs œuvres'],
  ['supports', 'Un support'], ['sizes', 'Des formats (codes, ex. 40x30)'],
];
const LIMITS = { imageKb: 600, videoMb: 4, minWidth: 600 };

// Dates : saisies en heure locale (datetime-local), envoyées en UTC.
export const toInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const toUtc = (local) => (local ? new Date(local).toISOString() : null);
const fmt = (iso) => (iso ? new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const euros = (v) => (v == null ? '—' : `${Number(v).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`);

// Contrôle avant envoi (le serveur refait tout) : poids et type.
export const checkFile = (file, video) => {
  if (!file) return null;
  const isVideo = /^video\/(mp4|webm)$/.test(file.type);
  const isImage = /^image\/(jpeg|png|webp)$/.test(file.type);
  if (video && !isVideo) return `${file.name} : vidéo MP4 ou WebM attendue.`;
  if (!video && !isImage) return `${file.name} : image JPEG, PNG ou WebP attendue.`;
  if (video && file.size > LIMITS.videoMb * 1024 * 1024) return `${file.name} : ${(file.size / 1048576).toFixed(1)} Mo, ${LIMITS.videoMb} Mo au plus.`;
  if (!video && file.size > LIMITS.imageKb * 1024) return `${file.name} : ${Math.round(file.size / 1024)} Ko, ${LIMITS.imageKb} Ko au plus.`;
  return null;
};

// Dimensions réelles du fichier (réservées sur l'accueil : pas de décalage de mise en page).
const dimensions = (file) => new Promise((resolve) => {
  if (!file) { resolve(null); return; }
  const url = URL.createObjectURL(file);
  const done = (w, h) => { URL.revokeObjectURL(url); resolve(w && h ? { width: w, height: h } : null); };
  if (file.type.startsWith('video/')) {
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => done(v.videoWidth, v.videoHeight);
    v.onerror = () => done();
    v.src = url;
  } else {
    const img = new Image();
    img.onload = () => done(img.naturalWidth, img.naturalHeight);
    img.onerror = () => done();
    img.src = url;
  }
});

const emptyVisual = { id: null, title: '', mediaKind: 'image', texts: { fr: { alt: '', link: '' } }, startsAt: '', endsAt: '' };
const emptyOffer = {
  id: null, name: '', mention: '', mentions: { en: '', de: '' }, kind: 'percent', value: '', target: 'site', targetKeys: [],
  startsAt: '', endsAt: '', enabled: false, showCountdown: false,
};

export const offerBody = (f) => ({
  // Mention traduite (EN, DE) : vide = le français s'affiche dans cette langue.
  name: f.name, mention: f.mention, mentions: { en: f.mentions?.en ?? '', de: f.mentions?.de ?? '' }, kind: f.kind, value: Number(String(f.value).replace(',', '.')) || 0, target: f.target,
  targetKeys: f.target === 'site' ? [] : f.targetKeys, startsAtUtc: toUtc(f.startsAt), endsAtUtc: toUtc(f.endsAt),
  enabled: f.enabled, showCountdown: f.showCountdown && Boolean(f.endsAt),
});

const PromotionsPage = () => {
  const dispatch = useDispatch();
  const collections = useSelector((s) => s.collection);
  const artworks = useSelector((s) => s.artwork);
  const [data, setData] = useState({ visuals: [], offers: [], events: [], limits: LIMITS });
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [visual, setVisual] = useState(null);   // formulaire ouvert
  const [files, setFiles] = useState({});
  const [offer, setOffer] = useState(null);
  const [preview, setPreview] = useState(null);

  const reload = useCallback(() => getAdminPromotions()
    .then(({ data: d }) => { setData(d); setError(null); })
    .catch((e) => setError(getErrorMessage(e))), []);

  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    if (!collections.loaded) dispatch(fetchCollections());
    if (!artworks.loaded) dispatch(fetchArtworks());
  }, [dispatch, collections.loaded, artworks.loaded]);

  const run = async (fn, ok) => {
    setBusy(true); setError(null); setNotice(null);
    try { await fn(); setNotice(ok); resetPromotionsCache(); await reload(); return true; } catch (e) { setError(getErrorMessage(e)); return false; } finally { setBusy(false); }
  };

  // ------------------------------------------------------------------ visuels

  const editVisual = (v) => {
    setFiles({});
    setVisual(v ? {
      id: v.id, title: v.title, mediaKind: v.mediaKind, texts: { fr: { alt: '', link: '' }, ...v.texts },
      startsAt: toInput(v.startsAtUtc), endsAt: toInput(v.endsAtUtc), current: v,
    } : { ...emptyVisual });
  };

  const saveVisual = async (e) => {
    e.preventDefault();
    const video = visual.mediaKind === 'video';
    const problems = [checkFile(files.desktop, video), checkFile(files.mobile, video), checkFile(files.poster, false), checkFile(files.mobilePoster, false)].filter(Boolean);
    if (problems.length) { setError(problems[0]); return; }
    const form = new FormData();
    form.append('title', visual.title);
    form.append('mediaKind', visual.mediaKind);
    const [d, m] = await Promise.all([dimensions(files.desktop), dimensions(files.mobile)]);
    if (files.desktop) { form.append('desktop', files.desktop); if (d) { form.append('width', d.width); form.append('height', d.height); } }
    if (files.mobile) { form.append('mobile', files.mobile); if (m) { form.append('mobileWidth', m.width); form.append('mobileHeight', m.height); } }
    if (files.poster) form.append('poster', files.poster);
    if (files.mobilePoster) form.append('mobilePoster', files.mobilePoster);
    if (files.removeMobile) form.append('removeMobile', 'true');
    form.append('textsJson', JSON.stringify(visual.texts));
    if (visual.startsAt) form.append('startsAtUtc', toUtc(visual.startsAt));
    if (visual.endsAt) form.append('endsAtUtc', toUtc(visual.endsAt));
    const done = await run(() => (visual.id ? updatePromoVisual(visual.id, form) : createPromoVisual(form)), 'Visuel enregistré.');
    if (done) setVisual(null);
  };

  const setText = (lang, field, value) => setVisual((v) => ({ ...v, texts: { ...v.texts, [lang]: { ...(v.texts[lang] || {}), [field]: value } } }));

  // ------------------------------------------------------------------ offres

  const editOffer = (o) => {
    setPreview(null);
    setOffer(o ? {
      id: o.id, name: o.name, mention: o.mention, mentions: { en: o.mentions?.en ?? '', de: o.mentions?.de ?? '' }, kind: o.kind, value: String(o.value), target: o.target, targetKeys: o.targetKeys,
      startsAt: toInput(o.startsAtUtc), endsAt: toInput(o.endsAtUtc), enabled: o.enabled, showCountdown: o.showCountdown,
    } : { ...emptyOffer });
  };

  const saveOffer = async (e) => {
    e.preventDefault();
    const body = offerBody(offer);
    const done = await run(() => (offer.id ? updatePromoOffer(offer.id, body) : createPromoOffer(body)), 'Offre enregistrée.');
    if (done) setOffer(null);
  };

  const runPreview = async () => {
    setError(null);
    try { setPreview((await previewPromoOffer(offerBody(offer))).data); } catch (e2) { setError(getErrorMessage(e2)); }
  };

  const toggleKey = (key) => setOffer((o) => ({ ...o, targetKeys: o.targetKeys.includes(key) ? o.targetKeys.filter((k) => k !== key) : [...o.targetKeys, key] }));

  const targetChoices = useMemo(() => {
    if (!offer) return [];
    if (offer.target === 'collections') return (collections.items || []).map((c) => [String(c.id), c.name || c.title || c.slug]);
    if (offer.target === 'artworks') return (artworks.items || []).map((a) => [String(a.id), `${a.title}${a.collectionName ? ` · ${a.collectionName}` : ''}`]);
    if (offer.target === 'supports') return SUPPORTS;
    return [];
  }, [offer, collections.items, artworks.items]);

  const targetLabel = (o) => {
    const t = TARGETS.find(([k]) => k === o.target)?.[1] ?? o.target;
    if (o.target === 'site') return t;
    const names = o.targetKeys.map((k) => {
      if (o.target === 'collections') return (collections.items || []).find((c) => String(c.id) === k)?.name ?? `#${k}`;
      if (o.target === 'artworks') return (artworks.items || []).find((a) => String(a.id) === k)?.title ?? `#${k}`;
      return SUPPORTS.find(([c]) => c === k)?.[1] ?? k;
    });
    return `${t} : ${names.slice(0, 4).join(', ')}${names.length > 4 ? ` +${names.length - 4}` : ''}`;
  };

  const shown = data.visuals.find((x) => x.visual.isShown);

  return (
    <section className="apage apage--wide promo-admin">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Promotions</h1>
          <p className="apage__sub">
            Visuel promo à la place de l’image du héros (image ou vidéo) et offres sur le site, des collections, des œuvres ou des supports.
            Un seul visuel est affiché à la fois ; une seule offre s’applique par article (la plus avantageuse).
          </p>
        </div>
        <a href="/" target="_blank" rel="noreferrer" className="abtn abtn--ghost">Voir l’accueil ↗</a>
      </header>

      {error && <div className="alert alert--error" role="alert">❌ {error}</div>}
      {notice && <div className="alert alert--success" role="status">{notice}</div>}

      {/* ============================================================ visuels */}
      <h2 className="asection">Visuels de l’accueil</h2>
      <p className="apage__sub">
        {shown ? <>Affiché en ce moment à la place du héros : <strong>{shown.visual.title}</strong>{!shown.displayedNow && ' (hors de ses dates ou invisible : le héros normal est visible)'}.</> : 'Aucun visuel affiché : le héros normal est visible.'}
        {' '}Image ≤ {data.limits?.imageKb ?? 600} Ko, vidéo ≤ {data.limits?.videoMb ?? 4} Mo (muette, en boucle), {data.limits?.minWidth ?? 600} px de large au moins (1920 conseillés).
      </p>
      <div className="promo-admin__bar">
        <button type="button" className="abtn" onClick={() => editVisual(null)} disabled={busy}>+ Nouveau visuel</button>
        {shown && <button type="button" className="abtn abtn--ghost" disabled={busy} onClick={() => run(hidePromoVisual, 'Visuel retiré : le héros normal est revenu.')}>Retirer (remettre le héros)</button>}
      </div>

      <table className="atable promo-admin__table">
        <thead><tr><th>Aperçu</th><th>Titre</th><th>Type</th><th>Dates</th><th>État</th><th>Actions</th></tr></thead>
        <tbody>
          {data.visuals.length === 0 && <tr><td colSpan={6}>Aucun visuel pour l’instant.</td></tr>}
          {data.visuals.map(({ visual: v, displayedNow }) => (
            <tr key={v.id}>
              <td>
                {v.mediaKind === 'video'
                  ? (v.posterUrl ? <img src={mediaUrl(v.posterUrl)} alt="" className="promo-admin__thumb" /> : '🎞')
                  : <img src={mediaUrl(v.desktopUrl)} alt="" className="promo-admin__thumb" />}
              </td>
              <td>{v.title}{v.mobileUrl ? <small> · version téléphone</small> : <small> · recadrage téléphone</small>}</td>
              <td>{v.mediaKind === 'video' ? 'Vidéo' : 'Image'}</td>
              <td>{fmt(v.startsAtUtc)} → {fmt(v.endsAtUtc)}</td>
              <td>
                {v.isShown ? (displayedNow ? <strong>Affiché</strong> : 'Choisi (hors dates)') : '—'}
                {!v.isVisible && <small> · invisible</small>}
              </td>
              <td className="promo-admin__actions">
                {!v.isShown && <button type="button" className="abtn abtn--small" disabled={busy} onClick={() => run(() => showPromoVisual(v.id), `« ${v.title} » affiché à la place du héros.`)}>Afficher à la place</button>}
                {v.isShown && <button type="button" className="abtn abtn--small abtn--ghost" disabled={busy} onClick={() => run(hidePromoVisual, 'Visuel retiré.')}>Retirer</button>}
                <button type="button" className="abtn abtn--small abtn--ghost" disabled={busy} onClick={() => run(() => setPromoVisualVisibility(v.id, !v.isVisible), v.isVisible ? 'Visuel rendu invisible.' : 'Visuel rendu visible.')}>{v.isVisible ? 'Rendre invisible' : 'Rendre visible'}</button>
                <button type="button" className="abtn abtn--small abtn--ghost" disabled={busy} onClick={() => editVisual(v)}>Modifier</button>
                <button type="button" className="abtn abtn--small abtn--danger" disabled={busy} onClick={() => window.confirm(`Supprimer « ${v.title} » ?`) && run(() => deletePromoVisual(v.id), 'Visuel supprimé.')}>Supprimer</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {visual && (
        <form className="acard promo-admin__form" onSubmit={saveVisual} aria-label="Visuel promo">
          <h3>{visual.id ? 'Modifier le visuel' : 'Nouveau visuel'}</h3>
          <label>Titre interne (non affiché)<input required maxLength={120} value={visual.title} onChange={(e) => setVisual({ ...visual, title: e.target.value })} /></label>
          <fieldset><legend>Type</legend>
            <label><input type="radio" name="kind" checked={visual.mediaKind === 'image'} onChange={() => setVisual({ ...visual, mediaKind: 'image' })} /> Image</label>
            <label><input type="radio" name="kind" checked={visual.mediaKind === 'video'} onChange={() => setVisual({ ...visual, mediaKind: 'video' })} /> Vidéo (muette, en boucle)</label>
          </fieldset>
          {visual.id && <p className="apage__sub">Laissez un fichier vide pour garder l’actuel.</p>}
          <label>{visual.mediaKind === 'video' ? 'Vidéo ordinateur (MP4 ou WebM)' : 'Image ordinateur (JPEG, PNG, WebP)'}
            <input type="file" accept={visual.mediaKind === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp'} onChange={(e) => setFiles({ ...files, desktop: e.target.files[0] })} /></label>
          <label>{visual.mediaKind === 'video' ? 'Vidéo téléphone (facultatif)' : 'Image téléphone (facultatif, sinon recadrage centré)'}
            <input type="file" accept={visual.mediaKind === 'video' ? 'video/mp4,video/webm' : 'image/jpeg,image/png,image/webp'} onChange={(e) => setFiles({ ...files, mobile: e.target.files[0] })} /></label>
          {visual.current?.mobileUrl && <label><input type="checkbox" checked={Boolean(files.removeMobile)} onChange={(e) => setFiles({ ...files, removeMobile: e.target.checked })} /> Retirer la version téléphone</label>}
          {visual.mediaKind === 'video' && (
            <>
              <label>Image d’affiche ordinateur (obligatoire)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFiles({ ...files, poster: e.target.files[0] })} /></label>
              <label>Image d’affiche téléphone (facultatif)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFiles({ ...files, mobilePoster: e.target.files[0] })} /></label>
            </>
          )}
          {LANGS.map(([lang, name]) => (
            <fieldset key={lang}><legend>{name}{lang !== 'fr' && ' (vide = français)'}</legend>
              <label>Texte alternatif{lang === 'fr' && ' (obligatoire)'}<input maxLength={200} required={lang === 'fr'} value={visual.texts[lang]?.alt ?? ''} onChange={(e) => setText(lang, 'alt', e.target.value)} /></label>
              <label>Lien de destination (chemin du site, ex. /collections/horizons)<input maxLength={300} value={visual.texts[lang]?.link ?? ''} onChange={(e) => setText(lang, 'link', e.target.value)} placeholder="/collections/…" /></label>
            </fieldset>
          ))}
          <label>Début (facultatif)<input type="datetime-local" value={visual.startsAt} onChange={(e) => setVisual({ ...visual, startsAt: e.target.value })} /></label>
          <label>Fin (facultatif : à la fin, retour automatique au héros)<input type="datetime-local" value={visual.endsAt} onChange={(e) => setVisual({ ...visual, endsAt: e.target.value })} /></label>
          <div className="promo-admin__bar">
            <button type="submit" className="abtn" disabled={busy}>Enregistrer</button>
            <button type="button" className="abtn abtn--ghost" onClick={() => setVisual(null)}>Annuler</button>
          </div>
        </form>
      )}

      {/* ============================================================ offres */}
      <h2 className="asection">Offres</h2>
      <p className="apage__sub">
        Prix barré = prix le plus bas pratiqué pendant les 30 jours avant l’offre (directive Omnibus, art. L112-1-1 du Code de la consommation).
        Tant que l’historique des prix ne couvre pas ces 30 jours, aucun prix barré n’est affiché : seulement la mention et le nouveau prix.
      </p>
      <div className="promo-admin__bar"><button type="button" className="abtn" onClick={() => editOffer(null)} disabled={busy}>+ Nouvelle offre</button></div>
      <table className="atable promo-admin__table">
        <thead><tr><th>Nom</th><th>Mention</th><th>Remise</th><th>Éléments concernés</th><th>Dates</th><th>État</th><th>Actions</th></tr></thead>
        <tbody>
          {data.offers.length === 0 && <tr><td colSpan={7}>Aucune offre pour l’instant.</td></tr>}
          {data.offers.map(({ offer: o, activeNow }) => (
            <tr key={o.id}>
              <td>{o.name}</td>
              <td><span className="promo-badge">{o.mention}</span></td>
              <td>{o.kind === 'percent' ? `−${o.value} %` : `−${euros(o.value)}`}</td>
              <td>{targetLabel(o)}</td>
              <td>{fmt(o.startsAtUtc)} → {fmt(o.endsAtUtc)}{o.showCountdown && <small> · compte à rebours</small>}</td>
              <td>{activeNow ? <strong>En cours</strong> : (o.enabled ? 'Allumée (hors dates)' : 'Éteinte')}</td>
              <td className="promo-admin__actions">
                <button type="button" className="abtn abtn--small abtn--ghost" disabled={busy}
                  onClick={() => run(() => updatePromoOffer(o.id, { ...offerBody({ ...o, value: o.value, startsAt: toInput(o.startsAtUtc), endsAt: toInput(o.endsAtUtc) }), enabled: !o.enabled }), o.enabled ? 'Offre éteinte.' : 'Offre allumée.')}>
                  {o.enabled ? 'Éteindre' : 'Allumer'}
                </button>
                <button type="button" className="abtn abtn--small abtn--ghost" disabled={busy} onClick={() => editOffer(o)}>Modifier</button>
                <button type="button" className="abtn abtn--small abtn--danger" disabled={busy} onClick={() => window.confirm(`Supprimer l’offre « ${o.name} » ?`) && run(() => deletePromoOffer(o.id), 'Offre supprimée.')}>Supprimer</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {offer && (
        <form className="acard promo-admin__form" onSubmit={saveOffer} aria-label="Offre">
          <h3>{offer.id ? 'Modifier l’offre' : 'Nouvelle offre'}</h3>
          <label className="promo-admin__switch"><input type="checkbox" checked={offer.enabled} onChange={(e) => setOffer({ ...offer, enabled: e.target.checked })} /> Offre allumée</label>
          <label>Nom (interne)<input required maxLength={120} value={offer.name} onChange={(e) => setOffer({ ...offer, name: e.target.value })} /></label>
          <label>Mention affichée (ex. « Offre d’hiver »)<input required maxLength={60} value={offer.mention} onChange={(e) => setOffer({ ...offer, mention: e.target.value })} /></label>
          {[['en', 'anglais'], ['de', 'allemand']].map(([l, name]) => (
            <label key={l}>Mention en {name} (vide = français)
              <input maxLength={60} lang={l} value={offer.mentions?.[l] ?? ''}
                onChange={(e) => setOffer({ ...offer, mentions: { ...offer.mentions, [l]: e.target.value } })} />
            </label>
          ))}
          <fieldset><legend>Remise</legend>
            <label><input type="radio" name="dkind" checked={offer.kind === 'percent'} onChange={() => setOffer({ ...offer, kind: 'percent' })} /> en %</label>
            <label><input type="radio" name="dkind" checked={offer.kind === 'amount'} onChange={() => setOffer({ ...offer, kind: 'amount' })} /> en €</label>
            <input aria-label="Valeur de la remise" inputMode="decimal" required value={offer.value} onChange={(e) => setOffer({ ...offer, value: e.target.value })} />
          </fieldset>
          <label>Éléments concernés
            <select value={offer.target} onChange={(e) => setOffer({ ...offer, target: e.target.value, targetKeys: [] })}>
              {TARGETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          {offer.target === 'sizes' && (
            <label>Codes des formats, séparés par des virgules
              <input value={offer.targetKeys.join(', ')} onChange={(e) => setOffer({ ...offer, targetKeys: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })} placeholder="40x30, 60x45" />
            </label>
          )}
          {targetChoices.length > 0 && (
            <div className="promo-admin__choices" role="group" aria-label="Choix des éléments">
              {targetChoices.map(([k, l]) => (
                <label key={k}><input type="checkbox" checked={offer.targetKeys.includes(k)} onChange={() => toggleKey(k)} /> {l}</label>
              ))}
            </div>
          )}
          <label>Début (facultatif)<input type="datetime-local" value={offer.startsAt} onChange={(e) => setOffer({ ...offer, startsAt: e.target.value })} /></label>
          <label>Fin (facultatif)<input type="datetime-local" value={offer.endsAt} onChange={(e) => setOffer({ ...offer, endsAt: e.target.value, showCountdown: e.target.value ? offer.showCountdown : false })} /></label>
          <label><input type="checkbox" disabled={!offer.endsAt} checked={offer.showCountdown} onChange={(e) => setOffer({ ...offer, showCountdown: e.target.checked })} /> Compte à rebours sur l’accueil et la fiche (jusqu’à la vraie date de fin)</label>
          <div className="promo-admin__bar">
            <button type="button" className="abtn abtn--ghost" onClick={runPreview}>Prévisualiser</button>
            <button type="submit" className="abtn" disabled={busy}>Enregistrer</button>
            <button type="button" className="abtn abtn--ghost" onClick={() => setOffer(null)}>Annuler</button>
          </div>
          {preview && (
            <div className="promo-admin__preview" aria-label="Prévisualisation">
              <p><strong>{preview.touched}</strong> œuvre(s) concernée(s){preview.touched > preview.sample.length && ` (${preview.sample.length} montrées)`}.</p>
              <table className="atable">
                <thead><tr><th>Œuvre</th><th>À partir de</th><th>Avec l’offre</th><th>Prix barré (30 j)</th></tr></thead>
                <tbody>
                  {preview.sample.map((r) => (
                    <tr key={r.id}><td>{r.title}{r.collectionName && <small> · {r.collectionName}</small>}</td><td>{euros(r.from)}</td><td>{euros(r.fromDiscounted)}</td><td>{r.reference == null ? 'aucun (historique < 30 j)' : euros(r.reference)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </form>
      )}

      {/* ============================================================ historique */}
      <h2 className="asection">Historique</h2>
      <table className="atable promo-admin__table">
        <thead><tr><th>Quand</th><th>Qui</th><th>Quoi</th><th>Détail</th></tr></thead>
        <tbody>
          {data.events.length === 0 && <tr><td colSpan={4}>Rien pour l’instant.</td></tr>}
          {data.events.map((ev, i) => (
            <tr key={`${ev.atUtc}-${i}`}><td>{fmt(ev.atUtc)}</td><td>{ev.by}</td><td>{ev.entity === 'offer' ? 'Offre' : 'Visuel'} · {ev.action}</td><td>{ev.details}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
};

export default PromotionsPage;
