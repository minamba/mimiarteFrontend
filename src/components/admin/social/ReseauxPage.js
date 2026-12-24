import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getSocialNetworks, getInstagramOverview, instagramThumbnailUrl, getBestTimes, listSocialPosts, createSocialPost,
  updateSocialPost, deleteSocialPost, setSocialPostStatus, socialPostAction, importSocialCsv,
  createBulkIdeas, getSocialLabels, createSocialLabel, deleteSocialLabel,
} from '../../../lib/api/socialApi';
import { getPlanningMirror } from '../../../lib/api/planningMirrorApi';
import { getCollections } from '../../../lib/api/collectionApi';
import { useLocation } from 'react-router-dom';
import NetworkIcon from './NetworkIcon';
import Icon from '../../Icons';
import { getArtworks } from '../../../lib/api/artworkApi';
import {
  NETWORKS, networkInfo, KINDS, kindsFor, kindLabel, STATUSES, STATUS_BUTTONS, statusLabel, statusColor, checkCaption,
  formatCount, formatWatch, formatRate, formatParis, formatParisLong, monthTitle, dayKey, addDays, monthGrid, weekDays,
  filterPosts, emptyForm, formFromPost, bodyFromForm, unsavedContent, sortMedia, mediaKind, ageSeconds, chartPoints,
  CSV_HEADER, apiError, MAX_CAPTION, MAX_HASHTAGS,
} from './socialFormat';
import { MIRROR_STATES, mirrorCards, filterCards, cardsByDay, syncedLabel } from './planningMirror';
import { MirrorDay, LegacyPosts } from './PlanningMirrorCards';

const todayKey = () => dayKey(new Date(Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())));
const Pill = ({ color, children }) => (
  <span style={{ background: color, color: '#fff', borderRadius: 10, padding: '1px 8px', fontSize: 12, whiteSpace: 'nowrap' }}>{children}</span>
);

// Admin · Réseaux : barre d'icônes (Facebook, Instagram, X, YouTube, TikTok, Planning), un sous-onglet par icône.
export default function ReseauxPage() {
  const [info, setInfo] = useState(null);
  // ?tab=planning : ouverture directe du planning (raccourci du menu flottant des admins).
  const { search } = useLocation();
  const [tab, setTab] = useState(() => (new URLSearchParams(search).get('tab') === 'planning' ? 'planning' : 'instagram'));
  useEffect(() => { if (new URLSearchParams(search).get('tab') === 'planning') setTab('planning'); }, [search]);
  const [error, setError] = useState(null);
  useEffect(() => { getSocialNetworks().then((r) => setInfo(r.data)).catch((e) => setError(apiError(e))); }, []);
  const networks = (info && info.networks) || NETWORKS.map((n) => ({ ...n, connected: false, canPublish: false, kinds: [] }));
  const current = networks.find((n) => n.key === tab);
  return (
    <section className="apage apage--wide soc">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Réseaux sociaux</h1>
          <p className="apage__sub">Statistiques des comptes et planning des publications.</p>
        </div>
      </header>
      {error && <p className="field__error" role="alert">{error}</p>}
      <div role="tablist" className="segmented soc__tabs">
        {networks.map((n) => (
          <button key={n.key} type="button" role="tab" aria-selected={tab === n.key} title={n.connected ? n.name : `${n.name} : compte à connecter`}
            onClick={() => setTab(n.key)} className={`segmented__btn ${tab === n.key ? 'is-active' : ''} ${n.connected ? '' : 'soc__tab--off'}`}>
            <NetworkIcon name={n.key} /> {n.name}
          </button>
        ))}
        <button type="button" role="tab" aria-selected={tab === 'planning'} onClick={() => setTab('planning')}
          className={`segmented__btn ${tab === 'planning' ? 'is-active' : ''}`}><NetworkIcon name="planning" /> Planning</button>
      </div>
      {info && info.publishMode !== 'reel' && (
        <p className="field__hint">Mode essai : aucune publication n’est envoyée aux réseaux tant que Min’s n’a pas décidé le mode réel.</p>
      )}
      {tab === 'planning'
        ? <SocialPlanning networks={networks} canValidate={!!(info && info.canValidate)} />
        : <NetworkTab net={current || { key: tab, name: tab }} />}
    </section>
  );
}

// ------------------------------------------------------------------ sous-onglet d'un réseau

export function NetworkTab({ net }) {
  if (net.key === 'instagram') return <InstagramStats />;
  return <NetworkLayout name={net.name} connected={false} hint={net.connectHint} />;
}

function NetworkLayout({ name, connected, hint, account, data, header }) {
  const [view, setView] = useState('chart');
  const [sort, setSort] = useState({ key: 'timestamp', dir: 'desc' });
  const followers = (data && data.followers) || [];
  const rows = sortMedia((data && data.media) || [], sort.key, sort.dir);
  const sortBy = (key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));
  const last = followers.length ? followers[followers.length - 1] : null;
  return (
    <div>
      {header}
      {!connected && (
        <div className="tform__card" data-testid="compte-a-connecter">
          <h2>{name === 'Instagram' ? 'Connexion Instagram à faire' : `${name} : compte à connecter`}</h2>
          <p>{hint || 'Ce réseau sera branché plus tard.'}</p>
          <p className="field__hint">Le planning accepte déjà des idées et du « Prévu » pour ce réseau, sans publication automatique.</p>
        </div>
      )}
      {/* Chiffres clés : même gabarit pour les quatre cartes (icône, libellé, chiffre). */}
      <ul className="soc__stats">
        <li className="soc__stat">
          <span className="soc__stat-icon soc__stat-icon--net"><NetworkIcon name={(name || '').toLowerCase()} size={22} /></span>
          <span className="soc__stat-label">Compte</span>
          <span className="soc__stat-value soc__stat-value--account">{account || '—'}</span>
        </li>
        <li className="soc__stat">
          <span className="soc__stat-icon"><Icon name="user" size={18} /></span>
          <span className="soc__stat-label">Abonnés <small>(dernier relevé)</small></span>
          <span className="soc__stat-value">{formatCount(last ? last.followers : data && data.profile ? data.profile.followers : null)}</span>
        </li>
        <li className="soc__stat">
          <span className="soc__stat-icon"><Icon name="plus" size={18} /></span>
          <span className="soc__stat-label">Gagnés <small>depuis le premier relevé{data && data.firstSnapshotDay ? ` (${data.firstSnapshotDay})` : ''}</small></span>
          <span className={`soc__stat-value ${data && data.gainedSinceFirst > 0 ? 'is-up' : ''}`}>
            {data && data.gainedSinceFirst > 0 ? '+' : ''}{formatCount(data ? data.gainedSinceFirst : null)}
          </span>
        </li>
        <li className="soc__stat">
          <span className="soc__stat-icon"><Icon name="grid" size={18} /></span>
          <span className="soc__stat-label">Publications suivies</span>
          <span className="soc__stat-value">{formatCount(data ? (data.media || []).length : null)}</span>
        </li>
      </ul>
      <div className="tform__card soc__card">
        <div className="soc__card-head">
          <h2 className="cdetail__title">Abonnés jour par jour</h2>
          <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setView(view === 'chart' ? 'table' : 'chart')}>
            {view === 'chart' ? 'Tableau' : 'Courbe'}
          </button>
        </div>
        {followers.length === 0 && <p className="field__hint">Pas encore de relevé : le serveur enregistre les abonnés chaque jour.</p>}
        {followers.length > 0 && view === 'chart' && (
          <svg viewBox="0 0 600 160" width="100%" height="160" role="img" aria-label="Courbe des abonnés">
            <polyline fill="none" stroke="#C13584" strokeWidth="2" points={chartPoints(followers)} />
          </svg>
        )}
        {followers.length > 0 && view === 'table' && (
          <table className="ptable"><thead><tr><th>Jour</th><th>Abonnés</th></tr></thead>
            <tbody>{followers.map((p) => <tr key={p.day}><td>{p.day}</td><td>{formatCount(p.followers)}</td></tr>)}</tbody></table>
        )}
      </div>
      <div className="tform__card soc__card">
        <h2 className="cdetail__title">Publications</h2>
        <div className="ptable__wrap">
        <table className="ptable soc__media" data-testid="table-publications">
          <thead><tr>
            <th>Miniature</th><th>Légende</th>
            {[['timestamp', 'Date'], ['kind', 'Type'], ['views', 'Vues'], ['reach', 'Portée'], ['likes', 'J’aime'], ['comments', 'Commentaires'],
              ['saves', 'Enregistrements'], ['shares', 'Partages'], ['avgWatchTimeMs', 'Durée moy.'], ['skipRate', 'Taux de passage']].map(([k, l]) => (
              <th key={k}>{k === 'kind' ? l : <button type="button" className="soc__sort" onClick={() => sortBy(k)}>{l}{sort.key === k ? (sort.dir === 'desc' ? ' ▼' : ' ▲') : ''}</button>}</th>
            ))}
            <th />
          </tr></thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={13}>Aucune publication.</td></tr>}
            {rows.map((m) => (
              <tr key={m.id}>
                <td>{(m.hasLocalThumbnail || m.thumbnailUrl) && (
                  <img src={m.hasLocalThumbnail ? instagramThumbnailUrl(m.id) : m.thumbnailUrl} alt="" width="48" height="48" className="soc__thumb" />)}</td>
                <td className="soc__caption">{m.permalink ? <a href={m.permalink} target="_blank" rel="noreferrer">{(m.caption || 'Sans légende').slice(0, 80)}</a> : (m.caption || '').slice(0, 80)}
                  {m.snapshotAtUtc && <div className="field__hint">Dernier relevé : {new Date(m.snapshotAtUtc).toLocaleString('fr-FR')}</div>}
                  {m.insightsError && <div className="field__error">{m.insightsError}</div>}</td>
                <td>{m.timestamp ? new Date(m.timestamp).toLocaleDateString('fr-FR') : '—'}</td>
                <td><Pill color="#555">{mediaKind(m)}</Pill></td>
                <td>{formatCount(m.views)}</td><td>{formatCount(m.reach)}</td><td>{formatCount(m.likes)}</td><td>{formatCount(m.comments)}</td>
                <td>{formatCount(m.saves)}</td><td>{formatCount(m.shares)}</td>
                <td>{mediaKind(m) === 'Reel' ? formatWatch(m.avgWatchTimeMs) : '—'}</td>
                <td>{mediaKind(m) === 'Reel' ? formatRate(m.skipRate) : '—'}</td>
                <td>{m.permalink && <a href={m.permalink} target="_blank" rel="noreferrer">Ouvrir ↗</a>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
}

export function InstagramStats() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [, tick] = useState(0);
  const load = useCallback((refresh) => {
    setLoading(true); setError(null);
    getInstagramOverview(28, refresh).then((r) => setData(r.data)).catch((e) => setError(apiError(e))).finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(false); }, [load]);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 5000); return () => clearInterval(t); }, []);
  if (loading && !data) return <p>Chargement…</p>;
  const age = data ? ageSeconds(data.fetchedAtUtc) : null;
  const header = (
    <div className="soc__live">
      {data && data.configured && !data.error && <span data-testid="en-direct">● En direct · il y a {age === null ? '—' : `${age} s`}</span>}
      <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => load(true)} disabled={loading}>Actualiser</button>
      {(error || (data && data.error)) && <span className="field__error" role="alert">{error || data.error}</span>}
    </div>
  );
  return (
    <NetworkLayout name="Instagram" connected={!!(data && data.configured)} header={header} data={data}
      account={data && data.profile && data.profile.username ? `@${data.profile.username}` : null}
      hint="Aucun compte Instagram n’est encore relié au site : dès que le jeton sera déposé sur le serveur, les statistiques apparaîtront ici." />
  );
}

// ------------------------------------------------------------------ planning

export function SocialPlanning({ networks = [], canValidate = false }) {
  const [view, setView] = useState('month');
  const [cursor, setCursor] = useState(todayKey());
  const [posts, setPosts] = useState([]);
  const [labels, setLabels] = useState([]);
  const [filters, setFilters] = useState({ network: 'all', status: 'all', label: 'all' });
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [editing, setEditing] = useState(null);      // { post } ou { day }
  const [panel, setPanel] = useState(null);          // 'bulk' | 'labels'
  const [mirror, setMirror] = useState(null);        // planning automatique (planning.json de l'équipe), lecture seule
  const [mirrorError, setMirrorError] = useState(null);
  const [showLegacy, setShowLegacy] = useState(false);
  const [added, setAdded] = useState(null);          // fiche tout juste créée : montrée aussitôt à part

  const days = useMemo(() => {
    if (view === 'week') return [weekDays(cursor).map((key) => ({ key, inMonth: true }))];
    const d = new Date(`${cursor}T00:00:00Z`);
    return monthGrid(d.getUTCFullYear(), d.getUTCMonth());
  }, [view, cursor]);
  const from = days[0][0].key; const to = addDays(days[days.length - 1][6].key, 1);

  const load = useCallback(() => {
    setError(null);
    // Fenêtre élargie d'un jour de chaque côté (heure de Paris ≠ UTC).
    listSocialPosts(`${addDays(from, -1)}T00:00:00Z`, `${addDays(to, 1)}T00:00:00Z`).then((r) => setPosts(r.data || [])).catch((e) => setError(apiError(e)));
    getSocialLabels().then((r) => setLabels(r.data || [])).catch(() => {});
  }, [from, to]);
  useEffect(() => { load(); }, [load]);

  // Planning automatique : relu à l'ouverture puis chaque minute (l'équipe le renvoie à chaque changement).
  const loadMirror = useCallback(() => {
    getPlanningMirror().then((r) => { setMirror(r.data); setMirrorError(null); }).catch((e) => setMirrorError(apiError(e)));
  }, []);
  useEffect(() => { loadMirror(); const t = setInterval(loadMirror, 60000); return () => clearInterval(t); }, [loadMirror]);
  const cardsDay = cardsByDay(filterCards(mirrorCards(mirror && mirror.items), filters));
  // La fiche tout juste créée reste en tête de la liste à part, même si les filtres ou les dates affichées l'excluent.
  const fresh = added && (posts.find((p) => p.id === added.id) || added);
  const legacy = fresh ? [fresh, ...filterPosts(posts, filters).filter((p) => p.id !== fresh.id)] : filterPosts(posts, filters);

  const step = (n) => setCursor((c) => (view === 'week' ? addDays(c, 7 * n)
    : (() => { const d = new Date(`${c}T00:00:00Z`); return dayKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1))); })()));
  const onImport = (file) => {
    if (!file) return;
    file.text().then((t) => importSocialCsv(t)).then((r) => {
      setNotice(`${r.data.created} publication(s) importée(s).${r.data.errors.length ? ` Refus : ${r.data.errors.join(' · ')}` : ''}`); load();
    }).catch((e) => setError(apiError(e)));
  };
  const d0 = new Date(`${cursor}T00:00:00Z`);
  const title = view === 'week' ? `Semaine du ${formatParis(`${days[0][0].key}T00:00`).slice(0, 10)}` : monthTitle(d0.getUTCFullYear(), d0.getUTCMonth());

  return (
    <div>
      <div className="plan__bar">
        <div className="plan__nav">
          <button type="button" className="plan__arrow" aria-label="Précédent" onClick={() => step(-1)}>‹</button>
          <button type="button" className="plan__arrow" aria-label="Suivant" onClick={() => step(1)}>›</button>
          <strong className="plan__title">{title}</strong>
          <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setCursor(todayKey())}>Aujourd’hui</button>
          <div className="segmented">
            <button type="button" className={`segmented__btn ${view === 'month' ? 'is-active' : ''}`} onClick={() => setView('month')}>Mois</button>
            <button type="button" className={`segmented__btn ${view === 'week' ? 'is-active' : ''}`} onClick={() => setView('week')}>Semaine</button>
          </div>
        </div>
        <div className="plan__actions">
        <button type="button" className="abtn abtn--primary abtn--sm" onClick={() => setEditing({ day: cursor })}>+ Ajouter</button>
        <label className="abtn abtn--ghost abtn--sm">Importer un CSV
          <input type="file" accept=".csv,text/csv" hidden data-testid="import-csv" onChange={(e) => onImport(e.target.files[0])} /></label>
        <a className="link-underline" download="planning-modele.csv" href={`data:text/csv;charset=utf-8,${encodeURIComponent(`${CSV_HEADER}\n`)}`}>Modèle CSV</a>
        <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setPanel('bulk')}>Générer les Reels d’une collection</button>
        <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => setPanel('labels')}>Étiquettes</button>
        </div>
      </div>
      <div className="plan__filters">
        <div className="field"><label htmlFor="f-net">Réseau</label>
          <select id="f-net" value={filters.network} onChange={(e) => setFilters({ ...filters, network: e.target.value })}>
            <option value="all">Tous les réseaux</option>
            {NETWORKS.map((n) => <option key={n.key} value={n.key}>{n.short} {n.name}</option>)}
          </select></div>
        <div className="field"><label htmlFor="f-status">État</label>
          <select id="f-status" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })}>
            <option value="all">Tous les états</option>
            {Object.keys(STATUSES).map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}
          </select></div>
        <div className="field"><label htmlFor="f-label">Étiquette</label>
          <select id="f-label" value={filters.label} onChange={(e) => setFilters({ ...filters, label: e.target.value })}>
            <option value="all">Toutes</option>
            {labels.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}
          </select></div>
      </div>
      {error && <p className="field__error" role="alert">{error}</p>}
      {notice && <p className="field__hint" role="status">{notice}</p>}
      <p className="field__hint" data-testid="planning-auto">
        {mirrorError ? <span className="field__error">Planning automatique illisible : {mirrorError}</span>
          : mirror && mirror.synced
            ? <>Planning automatique · {(mirror.items || []).length} publication(s), une card par réseau (IG, FB) · {syncedLabel(mirror.receivedAtUtc)} · lecture seule, mis à jour par l’équipe à chaque décision.</>
            : 'Planning automatique pas encore synchronisé.'}
      </p>
      <div className={`plan__cal ${view === 'week' ? 'plan__cal--week' : ''}`} data-testid="calendrier">
        {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((j, i) => <strong key={j} className={`plan__dow ${i > 4 ? 'is-weekend' : ''}`}>{j}</strong>)}
        {days.flat().map((d, i) => (
          <div key={d.key} data-day={d.key}
            className={`plan__day ${d.inMonth ? '' : 'is-out'} ${d.key === todayKey() ? 'is-today' : ''} ${i % 7 > 4 ? 'is-weekend' : ''}`}>
            <div className="plan__day-head">
              <span className="plan__num">{Number(d.key.slice(8, 10))}</span>
              <button type="button" className="plan__add" aria-label={`Ajouter le ${d.key}`} onClick={() => setEditing({ day: d.key })}>+</button>
            </div>
            <MirrorDay pubs={cardsDay[d.key] || []} />
          </div>
        ))}
      </div>
      <p className="plan__legend">{Object.keys(MIRROR_STATES).map((s) => (
        <span key={s}><i style={{ background: MIRROR_STATES[s].color }} />{MIRROR_STATES[s].label}</span>
      ))}</p>
      <p className="field__hint">Sous chaque card : son état et sa story. Survol : message exact et id du réseau.</p>
      <div className="plan__legacy">
        <label className="field__hint">
          <input type="checkbox" checked={showLegacy} onChange={(e) => setShowLegacy(e.target.checked)} />
          {' '}Afficher à part les fiches saisies dans l’admin ({legacy.length}), hors planning automatique et non validées
        </label>
        {showLegacy && <LegacyPosts posts={legacy} addedId={added && added.id} onOpen={(p) => setEditing({ post: p })} />}
      </div>
      {editing && <PostForm post={editing.post} day={editing.day} labels={labels} networks={networks} canValidate={canValidate}
        onClose={() => setEditing(null)} onSaved={(r) => {
          // Une fiche neuve n'entre pas dans le calendrier (planning automatique) : on ouvre la liste à part dessus.
          if (!editing.post && r && r.data && r.data.id) { setAdded(r.data); setShowLegacy(true); }
          else if (added && editing.post && editing.post.id === added.id) setAdded(null);
          setEditing(null); load();
        }} />}
      {panel === 'bulk' && <BulkIdeas labels={labels} start={cursor} onClose={() => setPanel(null)} onDone={(m) => { setPanel(null); setNotice(m); load(); }} />}
      {panel === 'labels' && <LabelsPanel labels={labels} onClose={() => setPanel(null)} onChanged={load} />}
    </div>
  );
}

// ------------------------------------------------------------------ fiche d'une publication

export function PostForm({ post, day, labels = [], networks = [], canValidate = false, onClose, onSaved }) {
  const [f, setF] = useState(post ? formFromPost(post) : emptyForm(day || todayKey()));
  const [error, setError] = useState(null);
  const [slots, setSlots] = useState(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const cap = checkCaption(f.caption, f.hashtags);
  const net = networks.find((n) => n.key === f.network);
  const kinds = kindsFor(f.network);
  const fail = (e) => setError(apiError(e));
  // Création : le serveur crée en « Idée » ou « Prévu » ; pour « Prêt », « Publié » ou « Annulé », la publication est
  // créée en « Prévu » puis passée aussitôt à l'état choisi, avec les mêmes contrôles que les boutons de la fiche
  // (« Prêt » réservé à qui peut valider ; demande de l'utilisateur, 23/12/2026).
  const save = () => {
    if (post) return updateSocialPost(post.id, bodyFromForm(f)).then(onSaved).catch(fail);
    const later = ['ValideParMins', 'Publie', 'Annule'].includes(f.status) ? f.status : null;
    return createSocialPost(bodyFromForm(later ? { ...f, status: 'AValider' } : f))
      .then((r) => {
        if (!later) return r;
        const created = r.data;
        return setSocialPostStatus(created.id, {
          status: later, permalink: f.permalink || null, mediaId: f.igMediaId || null,
          ...(later === 'ValideParMins' ? { contentHash: created.contentHash || null } : {}),
        }).catch((e) => {
          // La fiche reste ouverte sur l'erreur (la publication existe déjà en « Prévu » dans le planning).
          throw new Error(`Publication créée en « Prévu », mais pas passée à « ${statusLabel(later)} » : ${apiError(e)}`);
        });
      })
      .then(onSaved)
      .catch((e) => setError(e instanceof Error && !e.response ? e.message : apiError(e)));
  };
  // « Prêt » envoie l'empreinte du contenu affiché : le serveur refuse (ETAT_CHANGE) si le contenu a changé depuis.
  const status = (code) => {
    const approve = code === 'ValideParMins';
    if (approve && unsavedContent(f, post)) {
      setError('Enregistre d’abord tes modifications : « Prêt » valide la version enregistrée.');
      return undefined;
    }
    return setSocialPostStatus(post.id, { status: code, permalink: f.permalink || null, mediaId: f.igMediaId || null,
      ...(approve ? { contentHash: post.contentHash || null } : {}) }).then(onSaved).catch(fail);
  };
  const act = (a, body) => socialPostAction(post.id, a, body).then(onSaved).catch(fail);
  const buttons = STATUS_BUTTONS.concat(post && ['Programme', 'Echec', 'PublicationEnCours'].includes(post.status) ? [post.status] : []);
  return (
    <div className="tform__card" role="dialog" aria-label="Publication" style={{ position: 'fixed', inset: '5% 10%', overflow: 'auto', zIndex: 50, background: '#fff', boxShadow: '0 4px 30px #0004' }}>
      {post ? (
        <>
          <h2><Pill color={statusColor(post.status)}>{statusLabel(post.status)}</Pill> {post.title || 'Sans titre'}</h2>
          <p>{networkInfo(post.network).name} · {kindLabel(post.kind)} · {formatParisLong(post.scheduledAtParis)}{post.reference ? ` · ${post.reference}` : ''}
            {post.permalink && <> · <a href={post.permalink} target="_blank" rel="noreferrer">Voir la publication ↗</a></>}</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }} aria-label="États">
            {buttons.map((s) => (
              <button key={s} type="button" aria-pressed={post.status === s} disabled={post.status === s || ['Programme', 'Echec', 'PublicationEnCours'].includes(s)
                || (s === 'ValideParMins' && !canValidate)} onClick={() => status(s)}
                title={s === 'ValideParMins' && !canValidate ? 'Seul Min’s peut passer une publication à « Prêt ».' : undefined}
                style={{ border: post.status === s ? `3px solid ${statusColor(s)}` : '1px solid #ccc', borderRadius: 14, padding: '2px 10px' }}>{statusLabel(s)}</button>
            ))}
            {post.status === 'ValideParMins' && net && net.canPublish && <button type="button" className="abtn abtn--primary abtn--sm" onClick={() => act('schedule', { scheduledAtParis: `${f.date}T${f.time}:00` })}>Programmer à {f.time}</button>}
            {post.status === 'Programme' && <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => act('unschedule')}>Déprogrammer</button>}
            {post.status === 'Echec' && <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => act('retry')}>Relancer</button>}
          </div>
          {post.lastError && <p className="field__error">{post.lastError}</p>}
        </>
      ) : <h2>Nouvelle publication</h2>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
        <div className="field"><label htmlFor="p-title">Titre</label><input id="p-title" value={f.title} onChange={set('title')} /></div>
        <div className="field"><label htmlFor="p-date">Date</label><input id="p-date" type="date" value={f.date} onChange={set('date')} /></div>
        <div className="field"><label htmlFor="p-time">Heure</label><input id="p-time" type="time" value={f.time} onChange={set('time')} /></div>
        <div className="field"><label htmlFor="p-net">Réseau</label>
          <select id="p-net" value={f.network} onChange={(e) => setF({ ...f, network: e.target.value, kind: (kindsFor(e.target.value)[0] || {}).value })}>
            {NETWORKS.map((n) => <option key={n.key} value={n.key}>{n.name}</option>)}</select></div>
        <div className="field"><label htmlFor="p-kind">Format</label>
          <select id="p-kind" value={f.kind} onChange={set('kind')}>{kinds.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select></div>
        {!post && <div className="field"><label htmlFor="p-status">Statut</label>
          <select id="p-status" value={f.status} onChange={set('status')}>
            {['Brouillon', 'AValider', ...(canValidate ? ['ValideParMins'] : []), 'Publie', 'Annule'].map((c) => (
              <option key={c} value={c}>{statusLabel(c)}</option>
            ))}
          </select></div>}
        <div className="field"><label htmlFor="p-owner">Responsable</label><input id="p-owner" value={f.owner} onChange={set('owner')} placeholder="Slimane" /></div>
        <div className="field"><label htmlFor="p-ref">Repère</label><input id="p-ref" value={f.reference} onChange={set('reference')} placeholder="IG-07" /></div>
        <div className="field"><label htmlFor="p-art">Œuvre liée (n°)</label><input id="p-art" inputMode="numeric" value={f.artworkId} onChange={set('artworkId')} /></div>
        <div className="field"><label htmlFor="p-label">Étiquette</label>
          <select id="p-label" value={f.label} onChange={set('label')}><option value="">—</option>{labels.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}</select></div>
        {post && <div className="field"><label htmlFor="p-link">Lien une fois publié</label><input id="p-link" value={f.permalink} onChange={set('permalink')} /></div>}
        {post && <div className="field"><label htmlFor="p-igid">Id Instagram</label><input id="p-igid" value={f.igMediaId} onChange={set('igMediaId')} /></div>}
      </div>
      <div className="field"><label htmlFor="p-media">Lien du visuel (https, un par ligne)</label><textarea id="p-media" rows={2} value={f.mediaUrls} onChange={set('mediaUrls')} /></div>
      {f.mediaUrls && /^https:\/\/\S+\.(jpe?g|png|webp)$/i.test(f.mediaUrls.split('\n')[0]) && <img src={f.mediaUrls.split('\n')[0]} alt="Aperçu du média" style={{ maxHeight: 140 }} />}
      {f.mediaUrls && /^https:\/\/\S+\.(mp4|mov)$/i.test(f.mediaUrls.split('\n')[0]) && <video src={f.mediaUrls.split('\n')[0]} controls style={{ maxHeight: 180 }} aria-label="Aperçu de la vidéo" />}
      <div className="field"><label htmlFor="p-caption">Légende</label><textarea id="p-caption" rows={4} value={f.caption} onChange={set('caption')} /></div>
      <div className="field"><label htmlFor="p-tags">Hashtags</label><input id="p-tags" value={f.hashtags} onChange={set('hashtags')} /></div>
      <p className={cap.ok ? 'field__hint' : 'field__error'}>{cap.length} / {MAX_CAPTION} caractères · {cap.hashtags} / {MAX_HASHTAGS} hashtags</p>
      <div className="field"><label htmlFor="p-notes">Notes (Condition, Objectif…)</label><textarea id="p-notes" rows={3} value={f.notes} onChange={set('notes')} /></div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => getBestTimes().then((r) => setSlots(r.data)).catch(fail)}>Heure conseillée</button>
        {slots && slots.slots.map((s) => (
          <button key={s.parisTime} type="button" title={s.reason} className="abtn abtn--ghost abtn--sm"
            onClick={() => setF({ ...f, date: s.parisTime.slice(0, 10), time: s.parisTime.slice(11, 16) })}>{formatParisLong(s.parisTime)}</button>
        ))}
        {slots && slots.note && <span className="field__hint">{slots.note}</span>}
      </div>
      {net && !net.canPublish && <p className="field__hint">{net.name} n’est pas connecté : idées et « Prévu » seulement, pas de publication automatique.</p>}
      {error && <p className="field__error" role="alert">{error}</p>}
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button type="button" className="abtn abtn--primary abtn--sm" onClick={save} disabled={!cap.ok}>Enregistrer</button>
        {post && <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => deleteSocialPost(post.id).then(onSaved).catch(fail)}>Supprimer</button>}
        <button type="button" className="abtn abtn--ghost abtn--sm" onClick={onClose}>Fermer</button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ génération en masse, étiquettes

export function BulkIdeas({ labels = [], start, onClose, onDone }) {
  const [collections, setCollections] = useState([]);
  const [collectionId, setCollectionId] = useState('');
  const [artworks, setArtworks] = useState([]);
  const [excluded, setExcluded] = useState({});
  const [o, setO] = useState({ network: 'instagram', kind: 'Reel', date: start, time: '12:30', perDay: 1, label: '', owner: 'Slimane' });
  const [error, setError] = useState(null);
  useEffect(() => { getCollections().then((r) => setCollections(r.data || [])).catch((e) => setError(apiError(e))); }, []);
  useEffect(() => {
    if (!collectionId) { setArtworks([]); return; }
    getArtworks(Number(collectionId)).then((r) => { setArtworks(r.data || []); setExcluded({}); }).catch((e) => setError(apiError(e)));
  }, [collectionId]);
  const chosen = artworks.filter((a) => !excluded[a.id]);
  const go = () => createBulkIdeas({
    items: chosen.map((a) => ({ artworkId: a.id, title: a.title || a.name })), network: o.network, kind: o.kind,
    startParis: `${o.date}T${o.time}:00`, perDay: Number(o.perDay), label: o.label || null, owner: o.owner || null,
  }).then((r) => onDone(`${r.data.created} idée(s) créée(s).${r.data.errors.length ? ` Refus : ${r.data.errors.join(' · ')}` : ''}`)).catch((e) => setError(apiError(e)));
  return (
    <div className="tform__card" role="dialog" aria-label="Générer les Reels d’une collection" style={{ position: 'fixed', inset: '8% 15%', overflow: 'auto', zIndex: 50, background: '#fff', boxShadow: '0 4px 30px #0004' }}>
      <h2>Générer les Reels d’une collection</h2>
      <p className="field__hint">Crée une publication « Idée » par œuvre, œuvre liée. Les vidéos sont fabriquées par le serveur de l’équipe ; le site ne lance aucune génération payante.</p>
      <div className="field"><label htmlFor="b-col">Collection</label>
        <select id="b-col" value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
          <option value="">—</option>{collections.map((c) => <option key={c.id} value={c.id}>{c.name || c.title || c.slug}</option>)}</select></div>
      {artworks.length > 0 && <p>{chosen.length} / {artworks.length} œuvres (décoche pour exclure)</p>}
      <div style={{ maxHeight: 200, overflow: 'auto' }}>
        {artworks.map((a) => (
          <label key={a.id} style={{ display: 'block' }}><input type="checkbox" checked={!excluded[a.id]}
            onChange={() => setExcluded({ ...excluded, [a.id]: !excluded[a.id] })} /> {a.title || a.name || `Œuvre ${a.id}`}</label>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        <div className="field"><label htmlFor="b-net">Réseau</label><select id="b-net" value={o.network} onChange={(e) => setO({ ...o, network: e.target.value, kind: (kindsFor(e.target.value)[0] || {}).value })}>
          {NETWORKS.map((n) => <option key={n.key} value={n.key}>{n.name}</option>)}</select></div>
        <div className="field"><label htmlFor="b-kind">Format</label><select id="b-kind" value={o.kind} onChange={(e) => setO({ ...o, kind: e.target.value })}>
          {kindsFor(o.network).map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}</select></div>
        <div className="field"><label htmlFor="b-date">À partir du</label><input id="b-date" type="date" value={o.date} onChange={(e) => setO({ ...o, date: e.target.value })} /></div>
        <div className="field"><label htmlFor="b-time">Heure</label><input id="b-time" type="time" value={o.time} onChange={(e) => setO({ ...o, time: e.target.value })} /></div>
        <div className="field"><label htmlFor="b-per">Par jour</label><input id="b-per" type="number" min="1" max="10" value={o.perDay} onChange={(e) => setO({ ...o, perDay: e.target.value })} /></div>
        <div className="field"><label htmlFor="b-label">Étiquette</label><select id="b-label" value={o.label} onChange={(e) => setO({ ...o, label: e.target.value })}>
          <option value="">—</option>{labels.map((l) => <option key={l.id} value={l.name}>{l.name}</option>)}</select></div>
      </div>
      {error && <p className="field__error" role="alert">{error}</p>}
      <button type="button" className="abtn abtn--primary abtn--sm" disabled={chosen.length === 0} onClick={go}>Créer {chosen.length} idée(s)</button>
      <button type="button" className="abtn abtn--ghost abtn--sm" onClick={onClose}>Fermer</button>
    </div>
  );
}

export function LabelsPanel({ labels = [], onClose, onChanged }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#C0392B');
  const [error, setError] = useState(null);
  const fail = (e) => setError(apiError(e));
  return (
    <div className="tform__card" role="dialog" aria-label="Étiquettes" style={{ position: 'fixed', inset: '15% 25%', overflow: 'auto', zIndex: 50, background: '#fff', boxShadow: '0 4px 30px #0004' }}>
      <h2>Étiquettes</h2>
      <ul>{labels.map((l) => (
        <li key={l.id}><span style={{ background: l.color, display: 'inline-block', width: 12, height: 12 }} /> {l.name}{' '}
          <button type="button" className="link-underline" onClick={() => deleteSocialLabel(l.id).then(onChanged).catch(fail)}>Supprimer</button></li>
      ))}</ul>
      <div className="field"><label htmlFor="l-name">Nouvelle étiquette</label><input id="l-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Exclu, Coulisses, Œuvre du jour…" /></div>
      <div className="field"><label htmlFor="l-color">Couleur</label><input id="l-color" type="color" value={color} onChange={(e) => setColor(e.target.value)} /></div>
      {error && <p className="field__error" role="alert">{error}</p>}
      <button type="button" className="abtn abtn--primary abtn--sm" onClick={() => createSocialLabel({ name, color }).then(() => { setName(''); onChanged(); }).catch(fail)}>Ajouter</button>
      <button type="button" className="abtn abtn--ghost abtn--sm" onClick={onClose}>Fermer</button>
    </div>
  );
}

export { KINDS };
