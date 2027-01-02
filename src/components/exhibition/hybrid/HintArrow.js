import './AlluvionsRoom.css';

// Flèche dorée courbe « cliquable » (styles .print-hint dans AlluvionsRoom.css) : la même dans toutes les salles.
export default function HintArrow({ style }) {
  return (
    <span className="print-hint" aria-hidden="true" style={style}>
      <svg viewBox="0 0 60 60" className="print-hint__arrow">
        <path className="print-hint__line print-hint__line--under" d="M56 6 C 34 2, 12 16, 8 46" />
        <path className="print-hint__head print-hint__head--under" d="M2 37 L8 48 L16 39" />
        <path className="print-hint__line" d="M56 6 C 34 2, 12 16, 8 46" />
        <path className="print-hint__head" d="M2 37 L8 48 L16 39" />
      </svg>
    </span>
  );
}
