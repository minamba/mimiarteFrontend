import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { getExhibitions, setCollectionExhibition } from '../../../lib/api/exhibitionApi';
import { getErrorMessage } from '../../../lib/api/errors';
import ExhibitionImport from './ExhibitionImport';
import {
  collectionLabel, effectiveExhibition, exhibitionOption, exhibitionTitle, exploreTarget, formatDate, sceneLabel, statusLabel, statusTag,
} from './exhibitionFormat';

// Admin · Expositions 3D : les expositions, et l'exposition que reçoit chaque collection (ou pourquoi aucune).
// Chaque collection peut recevoir N'IMPORTE QUELLE exposition (un même espace peut servir plusieurs collections) ;
// « Automatique » = règle du serveur (dédiée publiée, sinon par défaut).
const ExhibitionsAdminPage = () => {
  // Message laissé par la fiche après une suppression (« Exposition … supprimée. »).
  const deleted = useLocation().state?.success ?? null;
  const [data, setData] = useState({ exhibitions: [], collections: [] });
  const [status, setStatus] = useState({ loading: true, error: null });
  const [saving, setSaving] = useState(null);   // collection dont le choix part au serveur

  const choose = async (collectionId, value) => {
    setSaving(collectionId);
    setStatus((s) => ({ ...s, error: null }));
    try {
      const { data: row } = await setCollectionExhibition(collectionId, value === '' ? null : Number(value));
      setData((d) => ({ ...d, collections: d.collections.map((c) => (c.collectionId === collectionId ? row : c)) }));
    } catch (e) {
      setStatus((s) => ({ ...s, error: getErrorMessage(e) }));
    } finally {
      setSaving(null);
    }
  };

  const load = useCallback(() => getExhibitions()
    .then(({ data: d }) => {
      setData({ exhibitions: d?.exhibitions ?? [], collections: d?.collections ?? [] });
      setStatus({ loading: false, error: null });
    })
    .catch((e) => setStatus({ loading: false, error: getErrorMessage(e) })), []);
  useEffect(() => { load(); }, [load]);

  if (status.loading) return <p className="state apage">Chargement des expositions…</p>;

  const { exhibitions, collections } = data;
  const byId = Object.fromEntries(collections.map((c) => [c.collectionId, c]));

  return (
    <section className="apage">
      <header className="apage__head">
        <div>
          <h1 className="apage__title">Expositions 3D</h1>
          <p className="apage__sub">
            Une collection d’au moins 2 œuvres publiées reçoit son exposition dédiée publiée, sinon l’exposition par défaut
            si elle est publiée. Un brouillon n’est jamais visible du public.
          </p>
        </div>
      </header>

      {deleted && <div className="alert alert--success" role="status">{deleted}</div>}
      {status.error && <div className="alert alert--error" role="alert">{status.error}</div>}

      <h2 className="asection">Expositions</h2>
      {exhibitions.length === 0 ? (
        <p className="asection__sub">Aucune exposition : importez un JSON ci-dessous.</p>
      ) : (
        <div className="ptable__wrap">
          <table className="ptable ptable--cards" aria-label="Expositions">
            <thead>
              <tr><th>Code</th><th>Titre</th><th>État</th><th>Collection</th><th>Par défaut</th><th>Scène</th><th>Mise à jour</th><th aria-label="Actions" /></tr>
            </thead>
            <tbody>
              {exhibitions.map((e) => (
                <tr key={e.id}>
                  <td><Link to={`/admin/expositions/${e.id}`}>{e.code}</Link></td>
                  <td>{exhibitionTitle(e)}</td>
                  <td><span className={`tag ${statusTag(e.status)}`}>{statusLabel(e.status)}</span></td>
                  <td>{e.collectionId ? collectionLabel(byId[e.collectionId] ?? { collectionId: e.collectionId }) : '—'}</td>
                  <td>{e.isDefault ? 'oui' : 'non'}</td>
                  <td>{sceneLabel(e.sceneKind)}</td>
                  <td>{formatDate(e.updatedAt)}</td>
                  <td>
                    <a href={`/apercu-exposition/${e.id}`} target="_blank" rel="noreferrer"
                      title="Visiter l’exposition avec des œuvres de démonstration, même en brouillon (nouvel onglet)">Aperçu ↗</a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="asection">Collections</h2>
      <p className="asection__sub">
        Choisissez l’exposition de chaque collection (un même espace peut servir plusieurs collections), ou « Automatique ».
        Une exposition non publiée n’est jamais montrée au public : la règle automatique s’applique en attendant.
      </p>
      {collections.length === 0 ? (
        <p className="asection__sub">Aucune collection.</p>
      ) : (
        <div className="ptable__wrap">
          <table className="ptable ptable--cards" aria-label="Collections">
            <thead>
              <tr><th>Collection</th><th>Œuvres publiées</th><th>Exposition</th><th>Raison</th><th aria-label="Actions" /></tr>
            </thead>
            <tbody>
              {collections.map((c) => (
                <tr key={c.collectionId}>
                  <td>{collectionLabel(c)}</td>
                  <td>{c.publishedArtworks}</td>
                  <td>
                    <select className="ptable__input ptable__select"aria-label={`Exposition de « ${collectionLabel(c)} »`}
                      value={c.chosenExhibitionId ?? ''} disabled={saving === c.collectionId}
                      onChange={(ev) => choose(c.collectionId, ev.target.value)}>
                      <option value="">Automatique</option>
                      {exhibitions.map((e) => <option key={e.id} value={e.id}>{exhibitionOption(e)}</option>)}
                    </select>
                    <small className="ptable__note" data-testid="effective">{effectiveExhibition(c, exhibitions)}</small>
                  </td>
                  <td>{c.reason || '—'}</td>
                  <td>
                    <div className="ptable__actions ptable__actions--links">
                      <Link to={`/admin/expositions/collections/${c.collectionId}`}>Réglages</Link>
                      {(() => {
                        const target = exploreTarget(c, exhibitions);
                        return target ? (
                          <a href={target.href} target="_blank" rel="noreferrer" title={target.title}>Explorer ↗</a>
                        ) : (
                          <span className="is-disabled" title="Aucune exposition à visiter : importez-en une">Explorer</span>
                        );
                      })()}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="asection">Import</h2>
      <ExhibitionImport onImported={load} />
    </section>
  );
};

export default ExhibitionsAdminPage;
