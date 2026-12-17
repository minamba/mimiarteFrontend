import { bestSellerList, favoriteArtworks, newArtworks } from './showcaseData';

const NOW = new Date('2026-12-16T12:00:00Z').getTime();
const daysAgo = (n) => new Date(NOW - n * 86400000).toISOString();
const art = (id, extra = {}) => ({ id, slug: `oeuvre-${id}`, title: `Œuvre ${id}`, imagePath: `/media/${id}.webp`, isPublished: true,
  collectionId: 1, collectionSlug: 'horizons', collectionName: 'Horizons', publishedAt: daysAgo(id), ...extra });

test('nouveautés : 60 derniers jours, plus récentes d’abord ; complétées jusqu’à 8 si besoin ; sans image exclue', () => {
  const items = [art(70), art(2), art(1), art(90), art(3, { imagePath: null })];
  const list = newArtworks(items, NOW).map((w) => w.id);
  expect(list).toEqual([1, 2, 70, 90]);   // moins de 8 récentes : complétées par les suivantes

  const many = Array.from({ length: 10 }, (_, i) => art(i + 1)).concat(art(100));
  expect(newArtworks(many, NOW).map((w) => w.id)).not.toContain(100);   // 10 récentes : l'ancienne n'est pas ajoutée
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
