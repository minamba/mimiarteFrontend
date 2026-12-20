import { useEffect } from 'react';

// Tableaux « ptable--cards » de l'admin : sur téléphone, chaque ligne devient une fiche et chaque cellule affiche le
// nom de sa colonne (data-label, lu par le CSS). Le nom vient de l'en-tête du tableau : rien à dupliquer dans les pages.
export const labelTable = (table) => {
  const heads = [...table.querySelectorAll('thead th')].map((th) => th.textContent.trim());
  table.querySelectorAll('tbody tr').forEach((tr) => {
    let col = 0;
    [...tr.children].forEach((td) => {
      const span = td.colSpan || 1;
      const label = span === 1 ? heads[col] ?? '' : '';
      if (td.getAttribute('data-label') !== label) td.setAttribute('data-label', label);
      col += span;
    });
  });
};

const useTableLabels = (ref) => {
  useEffect(() => {
    const root = ref.current;
    if (!root || typeof MutationObserver === 'undefined') return undefined;
    let frame = null;
    const run = () => {
      frame = null;
      root.querySelectorAll('table.ptable--cards').forEach(labelTable);
    };
    const schedule = () => { if (frame == null) frame = requestAnimationFrame(run); };
    run();
    const observer = new MutationObserver(schedule);
    observer.observe(root, { childList: true, subtree: true });
    return () => { observer.disconnect(); if (frame != null) cancelAnimationFrame(frame); };
  }, [ref]);
};

export default useTableLabels;
