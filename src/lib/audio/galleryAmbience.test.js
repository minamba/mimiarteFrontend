import GalleryAmbience from './galleryAmbience';

// Son d'ambiance de la collection (Admin › Son d'ambiance, 20/12/2026) : un fichier joué en boucle à la place de
// l'ambiance générée ; sans son attribué, l'ambiance par défaut (Web Audio) reste inchangée.

let created;
class FakeAudio {
  constructor() { this.volume = 1; this.loop = false; this.paused = true; this.dataset = {}; created.push(this); }
  play() { this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
}

beforeEach(() => {
  jest.useFakeTimers();
  created = [];
  window.Audio = FakeAudio;
});
afterEach(() => jest.useRealTimers());

test('son de la collection : joué en boucle, volume monté puis baissé en douceur, arrêt = pause', async () => {
  const amb = new GalleryAmbience();
  amb.setCustomSound('https://api.test/media/ambiances/abc.mp3');
  await amb.start();
  expect(created).toHaveLength(1);
  const a = created[0];
  expect(a.src).toBe('https://api.test/media/ambiances/abc.mp3');
  expect(a.loop).toBe(true);
  expect(a.paused).toBe(false);
  expect(a.volume).toBe(0);
  jest.advanceTimersByTime(3000);
  expect(a.volume).toBeCloseTo(0.55);
  expect(amb.ctx).toBeNull();   // aucune ambiance générée en même temps

  amb.stop();
  jest.advanceTimersByTime(1000);
  expect(a.volume).toBe(0);
  expect(a.paused).toBe(true);
});

test('changer de collection pendant la lecture : le nouveau son remplace l’ancien', async () => {
  const amb = new GalleryAmbience();
  amb.setCustomSound('/a.mp3');
  await amb.start();
  amb.setCustomSound('/b.ogg');
  expect(created[0].paused).toBe(true);
  expect(created[1].src).toBe('/b.ogg');
  expect(created[1].paused).toBe(false);
  amb.setCustomSound('/b.ogg');   // même son : rien ne change
  expect(created).toHaveLength(2);
});

test('sans son attribué : l’ambiance par défaut (pas de fichier)', async () => {
  const amb = new GalleryAmbience();
  amb.setCustomSound(null);
  await amb.start();   // jsdom n'a pas Web Audio : l'ambiance générée ne démarre simplement pas
  expect(created).toHaveLength(0);
});
