import { labelTable } from './useTableLabels';

// Tableaux de l'admin en fiches sur téléphone et tablette : chaque cellule reçoit le nom de sa colonne.
describe('labelTable', () => {
  test('copie le nom de la colonne sur chaque cellule, sans libellé pour une cellule sur plusieurs colonnes', () => {
    const table = document.createElement('table');
    table.innerHTML = `
      <thead><tr><th>Envoyé le</th><th>Destinataire</th><th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>
        <tr><td>20/12</td><td>a@b.c</td><td>x</td></tr>
        <tr><td colspan="3">détail</td></tr>
      </tbody>`;
    labelTable(table);
    const cells = [...table.querySelectorAll('td')].map((td) => td.getAttribute('data-label'));
    expect(cells).toEqual(['Envoyé le', 'Destinataire', 'Actions', '']);
  });
});
