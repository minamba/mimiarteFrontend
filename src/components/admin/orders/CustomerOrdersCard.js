import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { searchOrders } from '../../../lib/api/orderAdminApi';
import { getErrorMessage } from '../../../lib/api/errors';
import { StatusTag, formatDate, formatMoney } from './format';

// Carte « Commandes » de la fiche client (admin) : ses dernières commandes, y compris celles passées
// sans compte avec son adresse e-mail confirmée.
const CustomerOrdersCard = ({ customerId }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    searchOrders({ client: customerId, pageSize: 10 })
      .then(({ data: d }) => { if (alive) setData(d); })
      .catch((e) => { if (alive) setError(getErrorMessage(e)); });
    return () => { alive = false; };
  }, [customerId]);

  if (error) return <p className="alert alert--error">{error}</p>;
  if (!data) return <p className="muted">Chargement des commandes…</p>;
  if (!data.items.length) return <p className="muted">Aucune commande pour l’instant.</p>;

  const total = data.items.filter((o) => !['annulee', 'remboursee'].includes(o.status)).reduce((s, o) => s + o.total, 0);
  return (
    <>
      <ul className="corders">
        {data.items.map((o) => (
          <li key={o.id}>
            <Link to={`/admin/orders/${o.id}`} className="corders__number">{o.number}</Link>
            <span className="muted">{formatDate(o.createdAt)}</span>
            <span>{o.title}{o.itemCount > 1 ? ` + ${o.itemCount - 1}` : ''}</span>
            <StatusTag status={o.status} label={o.statusLabel} />
            <strong>{formatMoney(o.total)}</strong>
          </li>
        ))}
      </ul>
      <p className="corders__foot">
        <span>{data.found} commande{data.found > 1 ? 's' : ''}{data.found <= data.items.length ? ` · ${formatMoney(total)} au total` : ''}</span>
        <Link to={`/admin/orders?client=${customerId}`}>Voir toutes ses commandes →</Link>
      </p>
    </>
  );
};

export default CustomerOrdersCard;
