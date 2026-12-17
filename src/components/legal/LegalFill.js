import { MISSING_LABELS, legalValue } from '../../lib/content/legal/legalInfo';

// Une information de l'entreprise (legalInfo.js) ; surlignée « à compléter » tant qu'elle manque.
const LegalFill = ({ k }) => {
  const value = legalValue(k);
  if (value) return <>{value}</>;
  return <mark className="legal__todo">[{MISSING_LABELS[k] ?? k} à compléter]</mark>;
};

export default LegalFill;
