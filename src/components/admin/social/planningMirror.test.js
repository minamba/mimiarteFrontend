import { mirrorCards, filterCards, cardsByDay, safeLink, storyMention, cardTitle, mirrorStateLabel, syncedLabel, MIRROR_STATES } from './planningMirror';

const items = [
  { id: 'b', scheduledAtParis: '2026-12-27T11:00', kind: 'Carousel', title: 'Deux silences', channels: [
    { network: 'facebook', state: 'Programme', story: { state: 'Programme' } },
    { network: 'instagram', state: 'Programme', story: { state: 'Programme' } }] },
  { id: 'a', scheduledAtParis: '2026-12-27T09:00', kind: 'Reel', title: 'Le Figuier', reference: 'HBL-004', channels: [
    { network: 'instagram', state: 'Publie', mediaId: '18354', link: 'https://www.instagram.com/reel/DhTPx1DywXC/', story: { state: 'Publie' } },
    { network: 'facebook', state: 'NonPrevu', story: { state: 'NonPrevu' } }] },
];

test('une card par réseau, IG avant FB, groupées par publication et triées par heure', () => {
  const g = cardsByDay(mirrorCards(items));
  expect(g['2026-12-27'].map((p) => p.itemId)).toEqual(['a', 'b']);
  expect(g['2026-12-27'][1].cards.map((c) => c.short)).toEqual(['IG', 'FB']);
  expect(mirrorCards(items)).toHaveLength(4);
});

test('filtres réseau et état sur chaque card', () => {
  const c = mirrorCards(items);
  expect(filterCards(c, { network: 'facebook' }).map((x) => x.state)).toEqual(['Programme', 'NonPrevu']);
  expect(filterCards(c, { status: 'Publie' }).map((x) => x.key)).toEqual(['a-instagram']);
  expect(filterCards(c, { status: 'Brouillon' })).toEqual([]);
});

test('liens : https Instagram ou Facebook seulement', () => {
  expect(safeLink('https://www.facebook.com/1/posts/2')).toBe('https://www.facebook.com/1/posts/2');
  // eslint-disable-next-line no-script-url
  ['javascript:alert(1)', 'http://www.instagram.com/p/x', 'https://evil.example/x', 'https://www.instagram.com.evil.example/',
    'https://u@www.facebook.com/', 'https://www.facebook.com:8443/', undefined].forEach((l) => expect(safeLink(l)).toBeNull());
});

test('story et libellés', () => {
  expect(storyMention({ state: 'SansStory' })).toBe('sans story');
  expect(storyMention({ state: 'NonPrevu' })).toBe('');
  expect(mirrorStateLabel('NonPrevu')).toBe('Non prévu');
  expect(cardTitle({ network: 'facebook', state: 'Echec', detail: 'code 100', story: { state: 'Echec', detail: 'non envoyée' } }))
    .toBe('Facebook · Échec\ncode 100\nstory en échec\nstory : non envoyée');
  expect(syncedLabel('2026-12-24T17:42:00Z')).toBe('synchronisé le 24/12 à 18h42');
  expect(syncedLabel(null)).toBe('jamais synchronisé');
});

test('chaque état a sa couleur (la légende en découle)', () => {
  const colors = Object.values(MIRROR_STATES).map((s) => s.color.toLowerCase());
  expect(new Set(colors).size).toBe(colors.length);
});
