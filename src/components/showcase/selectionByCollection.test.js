import { selectionByCollection } from './showcaseData';

// « La sélection Mimiarte » (accueil) : 4 places réparties entre les collections, œuvres les plus récentes d'abord.

let id = 0;
const day = (n) => new Date(Date.UTC(2026, 11, n)).toISOString();
const work = (collectionId, n, extra = {}) => {
  id += 1;
  return { id, slug: `c${collectionId}-j${n}`, title: `C${collectionId} jour ${n}`, collectionId, collectionSlug: `c${collectionId}`,
    publishedAt: day(n), isPublished: true, imagePath: `/media/artworks/${id}.webp`, ...extra };
};
const slugs = (items) => selectionByCollection(items).map((w) => w.slug);

test('aucune œuvre publiée (ou aucune collection) : sélection vide, la section ne s’affiche pas', () => {
  expect(selectionByCollection([])).toEqual([]);
  expect(selectionByCollection(undefined)).toEqual([]);
  expect(selectionByCollection([work(1, 3, { isPublished: false }), work(1, 4, { imagePath: null })])).toEqual([]);
});

test('une seule collection : ses 4 œuvres les plus récentes', () => {
  expect(slugs([1, 2, 3, 4, 5, 6].map((n) => work(1, n)))).toEqual(['c1-j6', 'c1-j5', 'c1-j4', 'c1-j3']);
});

test('deux collections : 2 + 2, les plus récentes de chacune, en alternance', () => {
  const items = [work(1, 1), work(1, 2), work(1, 3), work(2, 4), work(2, 5), work(2, 6)];
  expect(slugs(items)).toEqual(['c2-j6', 'c1-j3', 'c2-j5', 'c1-j2']);
});

test('trois collections : 2 + 1 + 1 (la 2e place revient à la collection la plus récente)', () => {
  const items = [work(1, 1), work(1, 2), work(2, 3), work(2, 4), work(3, 5), work(3, 6)];
  expect(slugs(items)).toEqual(['c3-j6', 'c2-j4', 'c1-j2', 'c3-j5']);
});

test('quatre collections ou plus : la dernière œuvre de chacune des 4 collections les plus récentes', () => {
  const items = [1, 2, 3, 4, 5].flatMap((c) => [work(c, c * 2 - 1), work(c, c * 2)]);
  expect(slugs(items)).toEqual(['c5-j10', 'c4-j8', 'c3-j6', 'c2-j4']);
});

test('une collection qui n’a qu’une œuvre laisse sa place aux autres', () => {
  const items = [work(1, 1), work(2, 2), work(2, 3), work(2, 4), work(2, 5)];
  expect(slugs(items)).toEqual(['c2-j5', 'c1-j1', 'c2-j4', 'c2-j3']);
  expect(selectionByCollection([work(1, 1), work(2, 2)])).toHaveLength(2);   // moins de 4 œuvres en tout : toutes
});
