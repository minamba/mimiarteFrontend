import fs from 'fs';
import path from 'path';

// B022 : le joint du cadre flottant est de la couleur du cadre (relevé sur les photos Printumo), plus un noir codé en dur.
const css = fs.readFileSync(path.resolve(__dirname, '../../App.css'), 'utf8')
  .replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selector: m[1].trim(), body: m[2] }));
const bodyOf = (selector) => {
  const found = rules.filter((r) => r.selector === selector);
  expect(found.map((r) => r.selector)).toEqual([selector]);   // la règle existe, une seule fois
  return found[0].body;
};
const GAP = { black: '#121212', wood: '#634a32', white: '#e9e5dd', darkwood: '#2c1b10' };

test('fiche : le joint prend la teinte du cadre, ombre intérieure légère', () => {
  const body = bodyOf('.pdp__frame.is-floating::before');
  expect(body).toMatch(/background:\s*var\(--fl-gap, #121212\)/);
  const alpha = Number(body.match(/inset [^;]*rgba\(0, 0, 0, ([\d.]+)\)/)[1]);
  expect(alpha).toBeLessThanOrEqual(0.35);
});

test.each(Object.entries(GAP))('fiche : cadre %s, joint %s', (tone, color) => {
  expect(bodyOf(`.pdp__frame.is-floating.pdp__frame--${tone}`)).toContain(`--fl-gap: ${color};`);
});

test('pièces : l’anneau du joint prend la teinte du cadre (noir par défaut)', () => {
  expect(bodyOf('.situ__art--photo.situ__art--float'))
    .toMatch(/0 0 0 calc\(var\(--cm\) \* var\(--fj\) \* 1cqw\) var\(--fl-gap, #121212\)/);
});

test.each(Object.entries(GAP).filter(([tone]) => tone !== 'black'))('pièces : cadre %s, joint %s', (tone, color) => {
  expect(bodyOf(`.situ__art--float.situ__art--frame-${tone}`)).toContain(`--fl-gap: ${color};`);
});

// R092 : joint du cadre blanc clair, donc aussi des ombres légères dessus.
const WHITE = '.pdp__frame.is-floating.pdp__frame--white';
const lastAlpha = (body) => Number(body.match(/box-shadow:[^;]*rgba\(0, 0, 0, ([\d.]+)\)\s*;/)[1]);

test('fiche, cadre blanc : ombre intérieure du joint très légère', () => {
  expect(bodyOf('.pdp__frame.is-floating::before')).toContain('inset 1px 2px 4px var(--fl-gap-ombre, rgba(0, 0, 0, 0.35))');
  expect(Number(bodyOf(WHITE).match(/--fl-gap-ombre: rgba\(0, 0, 0, ([\d.]+)\)/)[1])).toBeLessThanOrEqual(0.15);
});

test.each([`${WHITE} .pdp__art`, '.situ__art--float.situ__art--frame-white .situ__canvas'])('cadre blanc : ombre de la toile légère (%s)', (selector) => {
  expect(lastAlpha(bodyOf(selector))).toBeLessThanOrEqual(0.3);
});

test.each([WHITE, '.situ__art--float.situ__art--frame-white'])('R092 : joint blanc clair (%s)', (selector) => {
  const hex = bodyOf(selector).match(/--fl-gap: #([0-9a-f]{6});/i)[1];
  const mean = [0, 2, 4].reduce((sum, i) => sum + parseInt(hex.slice(i, i + 2), 16), 0) / 3;
  expect(mean).toBeGreaterThanOrEqual(200);
});

test('aucun noir codé en dur dans les règles du cadre flottant', () => {
  const floating = rules.filter((r) => /is-floating|situ__art--float/.test(r.selector));
  expect(floating.length).toBeGreaterThanOrEqual(11);
  floating.forEach((r) => expect(`${r.selector} {${r.body}}`).not.toMatch(/#0d0b09/i));
});
