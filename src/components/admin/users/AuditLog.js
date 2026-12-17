import { AUDIT_LABELS } from './permissions';
import { formatDateTime } from '../customers/format';

// Journal d'audit des comptes : qui a fait quoi, sur quel compte, quand.
// showTarget : affiche le compte visé (journal global) ; sinon journal d'un seul compte.
const AuditLog = ({ items, showTarget = false, empty = 'Aucune action enregistrée.' }) => {
  if (!items?.length) return <p className="muted">{empty}</p>;
  return (
    <ul className="audit">
      {items.map((a) => (
        <li key={a.id} className="audit__item">
          <span className={`audit__action audit__action--${a.action}`}>{AUDIT_LABELS[a.action] ?? a.action}</span>
          {showTarget && a.targetEmail && <span className="audit__target">{a.targetEmail}</span>}
          {a.details && <span className="audit__details">{a.details}</span>}
          <span className="audit__meta">
            {formatDateTime(a.at)} · par {a.actorEmail ?? 'le système'}
          </span>
        </li>
      ))}
    </ul>
  );
};

export default AuditLog;
