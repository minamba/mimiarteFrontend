import {
  kindsFor, statusLabel, STATUS_BUTTONS, monthGrid, weekDays, mondayOf, filterPosts, postsByDay, movedTo, bodyFromForm,
  formFromPost, emptyForm, sortMedia, mediaKind, formatParisLong, formatWatch, ageSeconds, chartPoints, checkCaption,
  CSV_HEADER, unsavedContent,
} from './socialFormat';

test('formats proposés selon le réseau (Instagram : Post, Reel, Carrousel, Story)', () => {
  expect(kindsFor('instagram').map((k) => k.label)).toEqual(['Post', 'Reel', 'Carrousel', 'Story']);
  expect(kindsFor('x').map((k) => k.value)).toEqual(['Video', 'Tweet']);
  expect(kindsFor('youtube').map((k) => k.value)).toEqual(['Video', 'Short']);
});

test('libellés des états de Min\'s et boutons de la fiche', () => {
  expect(['Brouillon', 'AValider', 'ValideParMins', 'Programme', 'Publie', 'Annule', 'Echec'].map(statusLabel))
    .toEqual(['Idée', 'Prévu', 'Prêt', 'Programmé', 'Publié', 'Annulé', 'Échec']);
  expect(STATUS_BUTTONS.map(statusLabel)).toEqual(['Idée', 'Prévu', 'Prêt', 'Publié', 'Annulé']);
});

test('grille du mois du lundi au dimanche et semaine', () => {
  const g = monthGrid(2026, 11);                      // décembre 2026 : commence un mardi
  expect(g[0][0].key).toBe('2026-11-30');
  expect(g[0][1]).toEqual({ key: '2026-12-01', inMonth: true });
  expect(g[g.length - 1][6].key).toBe('2027-01-03');
  expect(g.every((w) => w.length === 7)).toBe(true);
  expect(mondayOf('2026-12-27')).toBe('2026-12-21');
  expect(weekDays('2026-12-24')).toHaveLength(7);
});

test('filtres et regroupement par jour, glisser-déposer garde l\'heure', () => {
  const posts = [
    { id: 1, network: 'instagram', status: 'Brouillon', label: 'Exclu', scheduledAtParis: '2026-12-24T18:00' },
    { id: 2, network: 'youtube', status: 'AValider', scheduledAtParis: '2026-12-24T09:00' },
  ];
  expect(filterPosts(posts, { network: 'instagram' }).map((p) => p.id)).toEqual([1]);
  expect(filterPosts(posts, { status: 'AValider' }).map((p) => p.id)).toEqual([2]);
  expect(filterPosts(posts, { label: 'Exclu' }).map((p) => p.id)).toEqual([1]);
  expect(postsByDay(posts)['2026-12-24'].map((p) => p.id)).toEqual([2, 1]);
  expect(movedTo('2026-12-24T18:00', '2026-12-27')).toBe('2026-12-27T18:00');
});

test('formulaire : aller-retour et statut limité à Idée / Prévu', () => {
  const f = { ...emptyForm('2026-12-24'), title: 'Reel', mediaUrls: 'https://a/b.mp4\n\n', artworkId: '12', status: 'ValideParMins' };
  const b = bodyFromForm(f);
  expect(b.scheduledAtParis).toBe('2026-12-24T12:00:00');
  expect(b.mediaUrls).toEqual(['https://a/b.mp4']);
  expect(b.artworkId).toBe(12);
  expect(b.status).toBe('Brouillon');
  const back = formFromPost({ ...b, network: 'instagram', kind: 'Reel', scheduledAtParis: '2026-12-24T12:30', status: 'AValider' });
  expect(back.time).toBe('12:30');
  expect(back.mediaUrls).toBe('https://a/b.mp4');
});

test('tableau des publications triable, type en clair, durées', () => {
  const rows = [{ id: 'a', views: 10, timestamp: '2026-12-01' }, { id: 'b', views: null, timestamp: '2026-12-03' }, { id: 'c', views: 50 }];
  expect(sortMedia(rows, 'views').map((r) => r.id)).toEqual(['c', 'a', 'b']);
  expect(sortMedia(rows, 'timestamp', 'asc').map((r) => r.id)).toEqual(['c', 'a', 'b']);
  expect(mediaKind({ productType: 'REELS' })).toBe('Reel');
  expect(mediaKind({ productType: 'STORY' })).toBe('Story');
  expect(mediaKind({ mediaType: 'CAROUSEL_ALBUM', productType: 'FEED' })).toBe('Carrousel');
  expect(formatParisLong('2026-12-12T12:30')).toBe('samedi 12 décembre 2026 à 12h30');
  expect(formatWatch(7400)).toBe('7,4 s');
  expect(formatWatch(null)).toBe('—');
  expect(ageSeconds('2026-12-22T17:00:00Z', Date.parse('2026-12-22T17:00:42Z'))).toBe(42);
  expect(chartPoints([{ followers: 10 }, { followers: 20 }], 100, 50)).toBe('0,45 100,5');
});

test('légende : limites Instagram et modèle CSV', () => {
  expect(checkCaption('a'.repeat(2201), '').ok).toBe(false);
  expect(checkCaption('ok', '#a #b').hashtags).toBe(2);
  expect(CSV_HEADER.split(';')).toHaveLength(11);
});

test('« Prêt » : seules les modifications non enregistrées du contenu validé bloquent', () => {
  const post = { id: 1, network: 'instagram', kind: 'Reel', title: 'T', status: 'AValider', scheduledAtParis: '2026-12-24T12:30',
    mediaUrls: ['https://mimiarte.com/media/r.mp4'], caption: 'Alluvions', hashtags: '#art', artworkId: 12 };
  const f = formFromPost(post);
  expect(unsavedContent(f, post)).toBe(false);
  expect(unsavedContent({ ...f, time: '18:00', title: 'Autre titre' }, post)).toBe(false); // hors empreinte
  expect(unsavedContent({ ...f, caption: 'Alluvions !' }, post)).toBe(true);
  expect(unsavedContent({ ...f, mediaUrls: 'https://mimiarte.com/media/autre.mp4' }, post)).toBe(true);
  expect(unsavedContent({ ...f, hashtags: '#art #ia' }, post)).toBe(true);
  expect(unsavedContent({ ...f, artworkId: '13' }, post)).toBe(true);
  expect(unsavedContent(f, null)).toBe(false);
});
