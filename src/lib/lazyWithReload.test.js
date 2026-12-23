import { readFileSync } from 'fs';
import { join } from 'path';
import { Suspense } from 'react';
import { render, screen } from '@testing-library/react';
import { RELOAD_KEY, importWithReload, isChunkLoadError, lazyWithReload } from './lazyWithReload';

// Morceau disparu pendant une MEP (correction Omar, 23/12/2026) : un seul rechargement, jamais de boucle.

const memoryStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};
const chunkError = () => Object.assign(new Error('Loading chunk 152 failed.\n(error: https://exemple.test/static/js/152.abc.chunk.js)'), { name: 'ChunkLoadError' });
const pending = (p) => Promise.race([p.then(() => 'résolue', () => 'rejetée'), new Promise((r) => setTimeout(() => r('en attente'), 30))]);

test('reconnaît ChunkLoadError et « Loading CSS chunk … failed », pas les autres erreurs', () => {
  expect(isChunkLoadError(chunkError())).toBe(true);
  expect(isChunkLoadError(new Error('Loading CSS chunk 322 failed.\n(/static/css/322.css)'))).toBe(true);
  expect(isChunkLoadError(new TypeError('x is undefined'))).toBe(false);
  expect(isChunkLoadError(null)).toBe(false);
});

test('1er échec : la page est rechargée une fois, la promesse reste en attente (pas d’erreur affichée)', async () => {
  const storage = memoryStorage();
  const reload = jest.fn();
  const p = importWithReload(() => Promise.reject(chunkError()), { id: 'admin', storage, reload });
  expect(await pending(p)).toBe('en attente');
  expect(reload).toHaveBeenCalledTimes(1);
  expect(JSON.parse(storage.getItem(RELOAD_KEY))).toEqual(['admin']);
});

test('même morceau encore absent après le rechargement : pas de 2e rechargement, l’erreur remonte', async () => {
  const storage = memoryStorage();
  storage.setItem(RELOAD_KEY, JSON.stringify(['admin']));
  const reload = jest.fn();
  await expect(importWithReload(() => Promise.reject(chunkError()), { id: 'admin', storage, reload })).rejects.toThrow('Loading chunk 152 failed');
  expect(reload).not.toHaveBeenCalled();
});

test('morceau chargé après le rechargement : la garde est retirée (la MEP suivante pourra recharger une fois)', async () => {
  const storage = memoryStorage();
  storage.setItem(RELOAD_KEY, JSON.stringify(['admin', 'expo']));
  await expect(importWithReload(() => Promise.resolve({ default: 'ok' }), { id: 'admin', storage })).resolves.toEqual({ default: 'ok' });
  expect(JSON.parse(storage.getItem(RELOAD_KEY))).toEqual(['expo']);
  await importWithReload(() => Promise.resolve({}), { id: 'expo', storage });
  expect(storage.getItem(RELOAD_KEY)).toBeNull();
});

test('autre erreur qu’un morceau absent : aucune garde, aucun rechargement', async () => {
  const storage = memoryStorage();
  const reload = jest.fn();
  await expect(importWithReload(() => Promise.reject(new TypeError('boum')), { id: 'admin', storage, reload })).rejects.toThrow('boum');
  expect(reload).not.toHaveBeenCalled();
  expect(storage.getItem(RELOAD_KEY)).toBeNull();
});

test('sessionStorage inutilisable (navigation privée, quota) : pas de rechargement, donc pas de boucle possible', async () => {
  const reload = jest.fn();
  const broken = { getItem: () => '[]', setItem: () => { throw new Error('QuotaExceededError'); }, removeItem: () => {} };
  await expect(importWithReload(() => Promise.reject(chunkError()), { id: 'a', storage: broken, reload })).rejects.toThrow('Loading chunk');
  const unreadable = { getItem: () => '{pas du json', setItem: jest.fn(), removeItem: () => {} };
  await expect(importWithReload(() => Promise.reject(chunkError()), { id: 'a', storage: unreadable, reload })).rejects.toThrow('Loading chunk');
  await expect(importWithReload(() => Promise.reject(chunkError()), { id: 'a', storage: null, reload })).rejects.toThrow('Loading chunk');
  expect(reload).not.toHaveBeenCalled();
});

test('id par défaut = texte de la fonction d’import : deux imports différents ont deux gardes', async () => {
  const storage = memoryStorage();
  const reload = jest.fn();
  const a = () => Promise.reject(chunkError());
  const b = () => Promise.reject(Object.assign(chunkError(), { message: 'Loading chunk 9 failed.' }));
  importWithReload(a, { storage, reload });
  importWithReload(b, { storage, reload });
  await new Promise((r) => setTimeout(r, 0));
  expect(JSON.parse(storage.getItem(RELOAD_KEY))).toEqual([String(a), String(b)]);
});

test('composant paresseux : rendu normal quand le morceau se charge', async () => {
  const Page = lazyWithReload(() => Promise.resolve({ default: () => <p>Page admin</p> }), { storage: memoryStorage() });
  render(<Suspense fallback={<p>…</p>}><Page /></Suspense>);
  expect(await screen.findByText('Page admin')).toBeInTheDocument();
});

test('routes et salle 3D : tous les lazy passent par lazyWithReload (plus de React.lazy nu)', () => {
  for (const f of [join(__dirname, '..', 'views', 'components', 'index.js'), join(__dirname, '..', 'components', 'exhibition', 'Room3D.js')]) {
    const src = readFileSync(f, 'utf8');
    expect(src).toMatch(/^import lazy from '\.\.\/\.\.\/lib\/lazyWithReload';\r?$/m);
    expect(src).not.toMatch(/import \{[^}]*\blazy\b[^}]*\} from 'react'/);
    expect(src).not.toMatch(/React\.lazy\(/);
  }
});
