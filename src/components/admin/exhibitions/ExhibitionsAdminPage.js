import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getExhibitions } from '../../../lib/api/exhibitionApi';
import { getErrorMessage } from '../../../lib/api/errors';
import ExhibitionImport from './ExhibitionImport';
import {
  collectionLabel, effectiveExhibition, exhibitionTitle, formatDate, sceneLabel, statusLabel, statusTag,
} from './exhibitionFormat';

// Admin · Expositions 3D : les expositions, et l'exposition que reçoit chaque collection (ou pourquoi aucune).
const ExhibitionsAdminPage = () => {
  const [data, setData] = useState({ exhibitions: [], collections: [] });
  const [status, setStatus] = useState({ loading: true, error: null });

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

      {status.error && <div className="alert alert--error" role="alert">{status.error}</div>}

      <h2 className="asection">Expositions</h2>
      {exhibitions.length === 0 ? (
        <p className="asection__sub">Aucune exposition : importez un JSON ci-dessous.</p>
      ) : (
        <div className="ptable__wrap">
          <table className="ptable" aria-label="Expositions">
            <thead>
              <tr><th>Code</th><th>Titre</th><th>État</th><th>Collection</th><th>Par défaut</th><th>Scène</th><th>Mise à jour</th></tr>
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
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="asection">Collections</h2>
      <p className="asection__sub">Exposition que voit le public pour chaque collection, avec la raison donnée par le serveur.</p>
      {collections.length === 0 ? (
        <p className="asection__sub">Aucune collection.</p>
      ) : (
        <div className="ptable__wrap">
          <table className="ptable" aria-label="Collections">
            <thead>
              <tr><th>Collection</th><th>Œuvres publiées</th><th>Exposition</th><th>Raison</th><th aria-label="Actions" /></tr>
            </thead>
            <tbody>
              {collections.map((c) => (
                <tr key={c.collectionId}>
                  <td>{collectionLabel(c)}</td>
                  <td>{c.publishedArtworks}</td>
                  <td>{effectiveExhibition(c, exhibitions)}</td>
                  <td>{c.reason || '—'}</td>
                  <td><Link to={`/admin/expositions/collections/${c.collectionId}`}>Réglages</Link></td>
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
