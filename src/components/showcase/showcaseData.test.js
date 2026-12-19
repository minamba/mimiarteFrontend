import { bestSellerList, favoriteArtworks, groupByMonth, newArtworks, newHighlights } from './showcaseData';

const NOW = new Date('2026-12-16T12:00:00Z').getTime();
const daysAgo = (n) => new Date(NOW - n * 86400000).toISOString();
const art = (id, extra = {}) => ({ id, slug: `oeuvre-${id}`, title: `Œuvre ${id}`, imagePath: `/media/${id}.webp`, isPublished: true,
  collectionId: 1, collectionSlug: 'horizons', collectionName: 'Horizons', publishedAt: daysAgo(id), ...extra });

test('nouveautés : uniquement les 60 derniers jours, plus récentes d’abord, jamais complétées ; sans image exclue', () => {
  const items = [art(70), art(2), art(1), art(90), art(3, { imagePath: null })];
  expect(newArtworks(items, NOW).map((w) => w.id)).toEqual([1, 2]);   // 70 et 90 jours : hors période, pas de complément
  expect(newArtworks([art(61), art(90)], NOW)).toEqual([]);           // rien de récent : liste vide (la page invite aux collections)
  expect(newArtworks([art(5)], NOW)[0].publishedAt).toBe(daysAgo(5));  // date de première publication transmise
});

test('nouveautés : bandeau (coups de cœur d’abord, 3 au plus) et regroupement par mois', () => {
  const list = newArtworks([art(1), art(2), art(3, { isFeatured: true }), art(4), art(20), art(40)], NOW);
  expect(newHighlights(list).map((w) => w.id)).toEqual([3, 1, 2]);
  expect(newHighlights(list.slice(0, 1)).map((w) => w.id)).toEqual([1]);
  const groups = groupByMonth(list);
  expect(groups.map((g) => [g.key, g.works.map((w) => w.id)])).toEqual([['2026-12', [1, 2, 3, 4]], ['2026-11', [20, 40]]]);
});

test('best-sellers : ordre des ventes si classement, sinon coups de cœur, sinon les plus récentes', () => {
  const items = [art(1), art(2, { isFeatured: true }), art(3), art(4)];
  expect(bestSellerList(items, { ranked: true, artworkIds: [3, 1, 99] })).toEqual(
    expect.objectContaining({ mode: 'ventes', works: [expect.objectContaining({ id: 3 }), expect.objectContaining({ id: 1 })] }));

  const fallback = bestSellerList(items, { ranked: false, artworkIds: [] });
  expect(fallback.mode).toBe('coups-de-coeur');
  expect(fallback.works.map((w) => w.id)).toEqual([2]);

  expect(bestSellerList([art(1), art(2)], null).works.map((w) => w.id)).toEqual([1, 2]);
});

test('favoris : dernier ajouté en premier, œuvres retirées ignorées', () => {
  expect(favoriteArtworks([art(1), art(2)], ['oeuvre-1', 'oeuvre-9', 'oeuvre-2']).map((w) => w.id)).toEqual([2, 1]);
});
