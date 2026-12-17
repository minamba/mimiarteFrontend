import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { getReviewCounts } from '../../../lib/api/reviewApi';

// Compteur « à modérer » du menu (avis en attente + avis signalés), relu à chaque changement de page.
const ReviewsMenuBadge = () => {
  const { pathname } = useLocation();
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    getReviewCounts()
      .then(({ data }) => { if (alive) setCount(data?.toModerate ?? 0); })
      .catch(() => { if (alive) setCount(0); });
    return () => { alive = false; };
  }, [pathname]);
  if (!count) return null;
  return <span className="admin__nav-badge" aria-label={`${count} à modérer`}>{count}</span>;
};

export default ReviewsMenuBadge;
