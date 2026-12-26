import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchArtworks } from '../../../lib/actions/artworkActions';
import { fetchCollections } from '../../../lib/actions/collectionActions';
import { getCustomer, searchCustomers } from '../../../lib/api/customerAdminApi';

// Choix des éléments visés par une promotion ou un code promo (Admin · Promotions, Admin · Codes promo).

const fold = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Collections et œuvres du catalogue (lues une fois, gardées dans le store).
export const useCatalog = () => {
  const dispatch = useDispatch();
  const collections = useSelector((s) => s.collection);
  const artworks = useSelector((s) => s.artwork);
  useEffect(() => {
    if (!collections.loaded && !collections.loading) dispatch(fetchCollections());
    if (!artworks.loaded && !artworks.loading) dispatch(fetchArtworks());
  }, [dispatch, collections.loaded, collections.loading, artworks.loaded, artworks.loading]);
  return useMemo(() => ({
    collections: (collections.items ?? []).map((c) => ({ key: String(c.id), label: c.name || c.title || c.slug })),
    artworks: (artworks.items ?? []).map((a) => ({
      key: String(a.id), label: a.title, hint: a.collectionName || a.collection?.name || '',
      group: a.collectionId != null ? String(a.collectionId) : '',
    })),
  }), [collections.items, artworks.items]);
};

// Collections présentes dans une liste de tableaux (filtre « Collection »), dans l'ordre alphabétique.
const groupsOf = (items) => {
  const seen = new Map();
  items.forEach((i) => { if (i.group && !seen.has(i.group)) seen.set(i.group, i.hint || `Collection n° ${i.group}`); });
  return [...seen].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label, 'fr'));
};

// Noms lisibles d'une cible (« Horizons, Estuaire +2 »).
export const targetNames = (catalog, target, keys, max = 3) => {
  const list = target === 'collections' ? catalog.collections : target === 'artworks' ? catalog.artworks : [];
  const names = (keys ?? []).map((k) => list.find((x) => x.key === String(k))?.label ?? `n° ${k}`);
  return `${names.slice(0, max).join(', ')}${names.length > max ? ` +${names.length - max}` : ''}`;
};

// Choix multiple dans une liste, avec recherche (indispensable pour les tableaux, nombreux).
export const MultiPicker = ({ items, value, onChange, label, searchable = false, placeholder }) => {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const chosen = new Set(value);
  const groups = useMemo(() => (searchable ? groupsOf(items) : []), [items, searchable]);
  const shown = useMemo(() => {
    const f = fold(q.trim());
    return items.filter((i) => (!group || i.group === group) && (!f || fold(`${i.label} ${i.hint ?? ''}`).includes(f)));
  }, [items, q, group]);
  const toggle = (key) => onChange(chosen.has(key) ? value.filter((k) => k !== key) : [...value, key]);
  const selected = items.filter((i) => chosen.has(i.key));
  return (
    <div className="field">
      <span>{label} <small>· {value.length} choisi{value.length > 1 ? 's' : ''}</small></span>
      {selected.length > 0 && (
        <ul className="promo-admin__chosen" aria-label="Éléments choisis">
          {selected.map((i) => (
            <li key={i.key} className="tag tag--gold">
              {i.label}
              <button type="button" onClick={() => toggle(i.key)} aria-label={`Retirer ${i.label}`}>×</button>
            </li>
          ))}
        </ul>
      )}
      {searchable && (
        <div className="promo-admin__filters">
          {groups.length > 0 && (
            <select value={group} onChange={(e) => setGroup(e.target.value)} aria-label="Filtrer par collection">
              <option value="">Toutes les collections</option>
              {groups.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
            </select>
          )}
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder ?? 'Rechercher…'}
            aria-label={`Rechercher : ${label}`} />
        </div>
      )}
      <div className="promo-admin__choices" role="group" aria-label={label}>
        {shown.length === 0 && <span className="muted">{items.length ? 'Aucun résultat.' : 'Chargement du catalogue…'}</span>}
        {shown.map((i) => (
          <label key={i.key}>
            <input type="checkbox" checked={chosen.has(i.key)} onChange={() => toggle(i.key)} />
            <span>{i.label}{i.hint && <small className="muted"> · {i.hint}</small>}</span>
          </label>
        ))}
      </div>
    </div>
  );
};

const customerLabel = (c) => {
  const name = [c.firstName, c.lastName].filter(Boolean).join(' ');
  return name ? `${name} · ${c.email}` : c.email ?? `Client n° ${c.id}`;
};

// Clients précis (portée « clients » d'un code) : recherche de clients de l'admin (Admin · Clients, /api/admin/users).
export const CustomerPicker = ({ value, onChange }) => {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [names, setNames] = useState({});   // id → libellé (codes déjà enregistrés : relus fiche par fiche)

  useEffect(() => {
    const missing = value.filter((id) => !names[id]).slice(0, 20);
    if (!missing.length) return undefined;
    let alive = true;
    Promise.all(missing.map((id) => getCustomer(id).then(({ data }) => [id, customerLabel({ id, ...(data?.customer ?? data) })]).catch(() => [id, `Client n° ${id}`])))
      .then((pairs) => { if (alive) setNames((n) => ({ ...n, ...Object.fromEntries(pairs) })); });
    return () => { alive = false; };
  }, [value, names]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setResults([]); return undefined; }
    let alive = true;
    const t = setTimeout(() => {
      setSearching(true);
      searchCustomers({ q: term, page: 1, pageSize: 8 })   // tous les comptes, équipe comprise (un admin peut se faire un code)
        .then(({ data }) => { if (alive) setResults(data?.items ?? []); })
        .catch(() => { if (alive) setResults([]); })
        .finally(() => { if (alive) setSearching(false); });
    }, 300);
    return () => { alive = false; clearTimeout(t); };
  }, [q]);

  const add = (c) => {
    const id = String(c.id);
    setNames((n) => ({ ...n, [id]: customerLabel(c) }));
    if (!value.includes(id)) onChange([...value, id]);
  };
  return (
    <div className="field">
      <span>Clients <small>· {value.length} choisi{value.length > 1 ? 's' : ''}</small></span>
      {value.length > 0 && (
        <ul className="promo-admin__chosen" aria-label="Clients choisis">
          {value.map((id) => (
            <li key={id} className="tag tag--gold">
              {names[id] ?? `Client n° ${id}`}
              <button type="button" onClick={() => onChange(value.filter((k) => k !== id))} aria-label={`Retirer ${names[id] ?? `le client n° ${id}`}`}>×</button>
            </li>
          ))}
        </ul>
      )}
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, e-mail, ville ou téléphone"
        aria-label="Rechercher un client" />
      {(results.length > 0 || searching) && (
        <div className="promo-admin__choices" role="group" aria-label="Clients trouvés">
          {searching && !results.length && <span className="muted">Recherche…</span>}
          {results.map((c) => (
            <label key={c.id}>
              <input type="checkbox" checked={value.includes(String(c.id))}
                onChange={(e) => (e.target.checked ? add(c) : onChange(value.filter((k) => k !== String(c.id))))} />
              <span>{customerLabel(c)}</span>
            </label>
          ))}
        </div>
      )}
      <small>Le code ne fonctionnera que pour ces clients, connectés à leur compte.</small>
    </div>
  );
};
